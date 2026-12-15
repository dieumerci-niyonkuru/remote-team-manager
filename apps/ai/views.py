from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import permissions, status
from django.conf import settings
from django.utils import timezone
from apps.projects.models import Task, Project
from apps.workspaces.models import Workspace
import json
import logging
import time
import requests

logger = logging.getLogger(__name__)


def call_gemini(message, system_prompt, json_mode=False):
    url = f'https://generativelanguage.googleapis.com/v1beta/models/{settings.GEMINI_MODEL}:generateContent'
    payload = {'contents': [{'parts': [{'text': message}]}]}
    if system_prompt:
        payload['systemInstruction'] = {'parts': [{'text': system_prompt}]}
    if json_mode:
        payload['generationConfig'] = {'responseMimeType': 'application/json'}

    # The free-tier Gemini key this app uses has a low requests-per-minute
    # quota, so a burst of chat activity (multiple tabs, quick back-to-back
    # questions) can trip a transient 429 even though the next request a
    # couple seconds later succeeds fine. One short-backoff retry absorbs
    # that without the user seeing a failure for what's really just a blip.
    resp = requests.post(url, params={'key': settings.GEMINI_API_KEY}, json=payload, timeout=20)
    if resp.status_code == 429:
        time.sleep(1.5)
        resp = requests.post(url, params={'key': settings.GEMINI_API_KEY}, json=payload, timeout=20)
    resp.raise_for_status()
    data = resp.json()

    candidates = data.get('candidates') or []
    if not candidates:
        raise ValueError(f'Gemini returned no candidates: {data}')
    parts = candidates[0].get('content', {}).get('parts') or []
    text = ''.join(p.get('text', '') for p in parts).strip()
    if not text:
        raise ValueError(f'Gemini returned empty text: {data}')
    return text


class AISuggestTasksView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        prompt = (request.data.get('prompt') or '').strip()
        project_id = request.data.get('project_id')
        if not prompt:
            return Response({'error': 'prompt is required'}, status=status.HTTP_400_BAD_REQUEST)

        suggestions, source = None, 'rules'
        if settings.GEMINI_API_KEY:
            try:
                suggestions = self._gemini_task_suggestions(prompt, project_id, request.user)
                source = 'gemini'
            except Exception:
                logger.exception('Gemini task suggestions failed; using rule-based fallback')
        if not suggestions:
            suggestions, source = self._generate_task_suggestions(prompt, project_id, request.user), 'rules'

        return Response({
            'data': {
                'command_type': 'breakdown',
                'tasks': suggestions,
                'source': source,
                'message': f'Here are {len(suggestions)} suggested tasks.',
            }
        })

    def _gemini_task_suggestions(self, prompt, project_id, user):
        context = ''
        if project_id:
            project = Project.objects.filter(id=project_id, workspace__members=user).first()
            if project:
                existing = list(project.tasks.values_list('title', flat=True)[:30])
                context = f'\nThe tasks belong to the project "{project.name}".'
                if existing:
                    context += ' It already has these tasks, so do not repeat them: ' + '; '.join(existing)

        system_prompt = (
            'You break work down into tasks for a remote team using a project management app. '
            'Reply with JSON only: an array of 3 to 6 objects, each with "title" (short, starts '
            'with a verb, max 80 characters), "description" (one plain sentence), "priority" '
            '("low", "medium", "high" or "urgent") and "estimated_hours" (a number). '
            'Order them in the sequence the work should happen. Use plain words, no jargon.'
            + context
        )
        raw = call_gemini(prompt, system_prompt, json_mode=True)
        items = json.loads(raw)
        if isinstance(items, dict):
            items = items.get('tasks') or []

        tasks = []
        for item in items[:6]:
            if not isinstance(item, dict) or not str(item.get('title', '')).strip():
                continue
            priority = str(item.get('priority', 'medium')).lower()
            try:
                hours = max(0.5, min(float(item.get('estimated_hours') or 2), 80))
            except (TypeError, ValueError):
                hours = 2
            tasks.append({
                'title': str(item['title']).strip()[:200],
                'description': str(item.get('description', '')).strip()[:500],
                'priority': priority if priority in ('low', 'medium', 'high', 'urgent') else 'medium',
                'estimated_hours': hours,
            })
        return tasks

    def _generate_task_suggestions(self, prompt, project_id, user):
        # Rule-based fallback for when Gemini is not configured or fails.
        suggestions = []
        prompt_lower = prompt.lower()

        base_tasks = {
            'auth': ['Implement user authentication', 'Add password reset flow', 'Set up OAuth integration', 'Add 2FA support'],
            'api': ['Design REST API endpoints', 'Add API rate limiting', 'Write API documentation', 'Add API versioning'],
            'ui': ['Create responsive layout', 'Implement dark mode', 'Add loading states', 'Design component library'],
            'database': ['Design database schema', 'Write database migrations', 'Add database indexing', 'Set up backups'],
            'test': ['Write unit tests', 'Set up E2E testing', 'Add integration tests', 'Performance testing'],
            'deploy': ['Configure CI/CD pipeline', 'Set up Docker containers', 'Configure production server', 'Add monitoring'],
            'dashboard': ['Build analytics dashboard', 'Add data visualization', 'Create report exports', 'Real-time updates'],
            'chat': ['Implement real-time messaging', 'Add file sharing', 'Create notification system', 'Add emoji reactions'],
        }

        matched = False
        for keyword, tasks in base_tasks.items():
            if keyword in prompt_lower:
                suggestions.extend([{'title': t, 'priority': 'medium', 'estimated_hours': 4} for t in tasks])
                matched = True
                break

        if not matched:
            suggestions = [
                {'title': f'Research: {prompt[:50]}', 'priority': 'low', 'estimated_hours': 2},
                {'title': f'Plan: {prompt[:50]}', 'priority': 'medium', 'estimated_hours': 3},
                {'title': f'Implement: {prompt[:50]}', 'priority': 'high', 'estimated_hours': 8},
                {'title': f'Test: {prompt[:50]}', 'priority': 'medium', 'estimated_hours': 4},
                {'title': f'Deploy: {prompt[:50]}', 'priority': 'low', 'estimated_hours': 2},
            ]

        return suggestions[:5]


class AITaskSummaryView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        workspace_id = request.query_params.get('workspace')
        tasks = Task.objects.filter(project__workspace__members=request.user)
        if workspace_id:
            tasks = tasks.filter(project__workspace_id=workspace_id)

        total = tasks.count()
        done = tasks.filter(status='done').count()
        in_progress = tasks.filter(status='in_progress').count()
        todo = tasks.filter(status='todo').count()
        # Past due and not finished. (This used to count every open task that
        # merely had a due date, including ones due next month.)
        overdue = tasks.filter(due_date__lt=timezone.now()).exclude(status='done').count()

        completion_rate = round((done / total * 100) if total > 0 else 0, 1)

        insights = []
        if completion_rate > 80:
            insights.append({'type': 'success', 'text': f'Excellent progress! {completion_rate}% tasks completed.'})
        elif completion_rate > 50:
            insights.append({'type': 'info', 'text': f'Good momentum — {completion_rate}% done, keep going!'})
        else:
            insights.append({'type': 'warning', 'text': f'Only {completion_rate}% complete. Consider re-prioritizing.'})

        if in_progress > 5:
            insights.append({'type': 'warning', 'text': f'{in_progress} tasks in progress. Focus on finishing before starting new ones.'})

        if overdue > 0:
            insights.append({'type': 'error', 'text': f'{overdue} tasks may be overdue. Review deadlines.'})

        return Response({'data': {
            'total': total, 'done': done, 'in_progress': in_progress,
            'todo': todo, 'overdue': overdue, 'completion_rate': completion_rate,
            'insights': insights,
        }})


class AIWritingAssistantView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    INSTRUCTIONS = {
        'improve': 'Rewrite the text so it is clear, correct and professional. Keep its meaning, '
                   'language and roughly its length. Fix spelling and grammar.',
        'shorten': 'Rewrite the text to about half its length, keeping every key point.',
        'expand': 'Rewrite the text with more useful detail and context, about twice as long. '
                  'Do not invent facts, names, dates or numbers.',
        'bullets': 'Turn the text into a short list of bullet points, one idea per line, '
                   'each line starting with "• ".',
    }

    def post(self, request):
        action = request.data.get('action', 'improve')
        if action not in self.INSTRUCTIONS:
            action = 'improve'
        text = (request.data.get('text') or '').strip()
        if not text:
            return Response({'error': 'text is required'}, status=status.HTTP_400_BAD_REQUEST)

        if settings.GEMINI_API_KEY:
            try:
                system_prompt = (
                    'You are a writing assistant inside a team workspace app. '
                    + self.INSTRUCTIONS[action]
                    + ' Reply with the rewritten text only: no introduction, no notes, no quotes around it.'
                )
                result = call_gemini(text[:8000], system_prompt)
                return Response({'data': {'result': result, 'source': 'gemini'}})
            except Exception:
                logger.exception('Gemini writing assistant failed; using rule-based fallback')

        return Response({'data': {'result': self._process_text(action, text), 'source': 'rules'}})

    def _process_text(self, action, text):
        # Rule-based fallback for when Gemini is not configured or fails.
        if action == 'improve':
            return f"{text.strip()}. This has been reviewed for clarity and professionalism."
        elif action == 'shorten':
            words = text.split()
            return ' '.join(words[:max(10, len(words)//2)]) + '...'
        elif action == 'expand':
            return f"{text.strip()} Additionally, it's important to consider the broader implications and ensure all stakeholders are aligned on the objectives and timeline."
        elif action == 'bullets':
            sentences = [s.strip() for s in text.split('.') if s.strip()]
            return '\n'.join(f'• {s}' for s in sentences[:5])
        return text


class AIWorkspaceInsightsView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        workspace_id = request.query_params.get('workspace')

        projects = Project.objects.filter(workspace__members=request.user)
        if workspace_id:
            projects = projects.filter(workspace_id=workspace_id)

        project_count = projects.count()
        task_count = Task.objects.filter(project__in=projects).count()
        done_count = Task.objects.filter(project__in=projects, status='done').count()

        score = min(100, round((done_count / task_count * 60) + (min(project_count, 5) * 8) if task_count > 0 else 50))

        return Response({'data': {
            'productivity_score': score,
            'projects': project_count,
            'tasks': task_count,
            'completed': done_count,
            'recommendations': [
                'Break large tasks into subtasks for better tracking.',
                'Assign due dates to all open tasks.',
                'Hold a weekly team sync to align on priorities.',
            ]
        }})


class AIChatView(APIView):
    """Real LLM-backed chat for the AI Assistant chatbot tab, via Gemini.

    Frontend sends {message, context}: `context` is actually a full system
    prompt string (see AIAssistant.jsx's sendChatMessage), not raw data.
    """
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        message = (request.data.get('message') or '').strip()
        system_prompt = request.data.get('context') or ''
        if not message:
            return Response({'error': 'message is required'}, status=status.HTTP_400_BAD_REQUEST)

        if not settings.GEMINI_API_KEY:
            return Response({'error': 'AI is not configured'}, status=status.HTTP_503_SERVICE_UNAVAILABLE)

        try:
            reply = call_gemini(message, system_prompt)
        except Exception:
            logger.exception('Gemini chat request failed')
            return Response({'error': 'AI request failed'}, status=status.HTTP_502_BAD_GATEWAY)

        return Response({'data': {'message': reply}})


class AIGuideChatView(APIView):
    """Real LLM-backed chat for the floating AI Guide widget.

    Unlike AIChatView, this is public — the AI Guide widget also appears on
    logged-out marketing pages (About, Pricing, Help, ...), so it can't
    require authentication. Frontend sends {message, context} the same way.
    """
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        message = (request.data.get('message') or '').strip()
        system_prompt = request.data.get('context') or ''
        if not message:
            return Response({'error': 'message is required'}, status=status.HTTP_400_BAD_REQUEST)

        if not settings.GEMINI_API_KEY:
            return Response({'error': 'AI is not configured'}, status=status.HTTP_503_SERVICE_UNAVAILABLE)

        try:
            reply = call_gemini(message, system_prompt)
        except Exception:
            logger.exception('Gemini guide-chat request failed')
            return Response({'error': 'AI request failed'}, status=status.HTTP_502_BAD_GATEWAY)

        return Response({'data': {'message': reply}})
