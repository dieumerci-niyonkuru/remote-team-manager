from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import permissions, status
from rest_framework.exceptions import Throttled
from rest_framework.throttling import SimpleRateThrottle, UserRateThrottle
from django.conf import settings
from django.utils import timezone
from apps.projects.models import Task, Project
from apps.workspaces.models import Workspace
from . import assistant
import json
import logging
import time
import requests

logger = logging.getLogger(__name__)


def call_gemini(message, system_prompt, json_mode=False, files=None, history=None):
    """Ask Gemini. `files` = [(mime type, bytes)] sent with the message, for
    reading scanned documents and photos. `history` = earlier turns, as
    [{'role': 'user' | 'model', 'parts': [{'text': ...}]}]."""
    import base64
    url = f'https://generativelanguage.googleapis.com/v1beta/models/{settings.GEMINI_MODEL}:generateContent'
    parts = [{'inline_data': {'mime_type': mime, 'data': base64.b64encode(data).decode()}} for mime, data in (files or [])]
    payload = {'contents': list(history or []) + [{'role': 'user', 'parts': parts + [{'text': message}]}]}
    timeout = 60 if files else 20
    if system_prompt:
        payload['systemInstruction'] = {'parts': [{'text': system_prompt}]}
    if json_mode:
        payload['generationConfig'] = {'responseMimeType': 'application/json'}

    # The free-tier Gemini key this app uses has a low requests-per-minute
    # quota, so a burst of chat activity (multiple tabs, quick back-to-back
    # questions) can trip a transient 429 even though the next request a
    # couple seconds later succeeds fine. One short-backoff retry absorbs
    # that without the user seeing a failure for what's really just a blip.
    #
    # The key goes in a header, not the URL: a failed request's error
    # message includes the URL, and that ends up in the logs.
    headers = {'x-goog-api-key': settings.GEMINI_API_KEY}
    resp = requests.post(url, headers=headers, json=payload, timeout=timeout)
    if resp.status_code in (429, 503):
        time.sleep(1.5)
        resp = requests.post(url, headers=headers, json=payload, timeout=timeout)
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
    """Rewrites a piece of text (used by the AI Assistant and the Notepad).

    Only list-style actions have a fallback when the AI isn't available,
    because splitting sentences into lines is honest without a model.
    Everything else says the AI is unavailable instead of inventing text."""
    permission_classes = [permissions.IsAuthenticated]

    INSTRUCTIONS = {
        'improve': 'Rewrite the text so it is clear, correct and professional. Keep its meaning, '
                   'language and roughly its length. Fix spelling and grammar.',
        'shorten': 'Rewrite the text to about half its length, keeping every key point.',
        'expand': 'Rewrite the text with more useful detail and context, about twice as long. '
                  'Do not invent facts, names, dates or numbers.',
        'bullets': 'Turn the text into a short list of bullet points, one idea per line, '
                   'each line starting with "• ".',
        'summarize': 'Summarize the text in two to four short sentences. Keep names, dates and numbers exact.',
        'checklist': 'Turn the text into a to-do checklist: one concrete action per line, each line '
                     'starting with "- [ ] ". Only include actions the text asks for or implies.',
        'title': 'Suggest a short, specific title for the text, at most eight words. '
                 'Reply with the title only, without quotes or a full stop.',
    }
    WITHOUT_AI = {'bullets', 'checklist', 'title'}
    NOT_SET_UP = ('The AI writing assistant isn\'t set up on this server yet, '
                  'so it can only make lists and titles for now.')
    UNAVAILABLE = 'The AI writing assistant couldn\'t answer just now. Try again in a minute.'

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
                logger.exception('Gemini writing assistant failed')
                if action not in self.WITHOUT_AI:
                    return Response({'detail': self.UNAVAILABLE}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        elif action not in self.WITHOUT_AI:
            return Response({'detail': self.NOT_SET_UP}, status=status.HTTP_503_SERVICE_UNAVAILABLE)

        return Response({'data': {'result': self._process_text(action, text), 'source': 'rules'}})

    @staticmethod
    def _sentences(text):
        import re
        parts = re.split(r'(?<=[.!?])\s+|\n+', text)
        return [p.strip().lstrip('-*•').strip().rstrip('.').strip() for p in parts if p.strip().strip('-*•').strip()]

    def _process_text(self, action, text):
        # Mechanical fallbacks only: they reshape the text, never add to it.
        items = self._sentences(text)
        if action == 'bullets':
            return '\n'.join(f'• {s}' for s in items[:12])
        if action == 'checklist':
            return '\n'.join(f'- [ ] {s}' for s in items[:20])
        if action == 'title':
            first = (items[0] if items else text).split()
            return ' '.join(first[:8]).rstrip(',;:')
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


class AIChatThrottle(UserRateThrottle):
    scope = 'ai_chat'
    rate = '20/min'


class AIGuideThrottle(SimpleRateThrottle):
    """The public guide: a few questions a minute from each address..."""
    scope = 'ai_guide'
    rate = '8/min'

    def get_cache_key(self, request, view):
        return self.cache_format % {'scope': self.scope, 'ident': self.get_ident(request)}


class AIGuideHourlyThrottle(SimpleRateThrottle):
    """...and a ceiling for everyone together, so the AI key's quota can't be
    used up from outside. Past it, the guide answers from its own notes."""
    scope = 'ai_guide_all'
    rate = '300/hour'

    def get_cache_key(self, request, view):
        return self.cache_format % {'scope': self.scope, 'ident': 'everyone'}


def _too_fast(wait):
    seconds = max(1, int(wait or 1))
    raise Throttled(detail=f'That\u2019s a lot of questions in a short time. Try again in {seconds} seconds.')


class AIChatView(APIView):
    """RemoTeam AI: the "Ask AI" panel in the top bar and the AI Assistant page.

    The browser sends {message, history, page, workspace}. The instructions,
    the rules and the workspace facts are put together here on the server
    (apps/ai/assistant.py); anything else the browser sends is ignored.
    """
    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = [AIChatThrottle]

    def throttled(self, request, wait):
        _too_fast(wait)

    def post(self, request):
        message = str(request.data.get('message') or '').strip()
        if not message:
            return Response({'error': 'Type a question first.'}, status=status.HTTP_400_BAD_REQUEST)
        if len(message) > assistant.MAX_QUESTION:
            return Response({'error': f'Keep questions under {assistant.MAX_QUESTION:,} characters.'}, status=status.HTTP_400_BAD_REQUEST)

        if not settings.GEMINI_API_KEY:
            return Response({'error': 'AI is not configured'}, status=status.HTTP_503_SERVICE_UNAVAILABLE)

        workspace = assistant.member_workspace(request.user, request.data.get('workspace'))
        prompt = assistant.system_prompt(request.user, workspace, str(request.data.get('page') or '')[:200])
        history = assistant.clean_history(request.data.get('history'))
        try:
            reply = call_gemini(message, prompt, history=history)
        except Exception:
            logger.exception('Gemini chat request failed')
            return Response({'error': 'AI request failed'}, status=status.HTTP_502_BAD_GATEWAY)

        return Response({'data': {'message': reply}})


class AIGuideChatView(APIView):
    """The guide on the public website (About, Pricing, Help, ...), so it
    can't require signing in. It only knows what RemoTeam does: its
    instructions are fixed here, and it never sees account data.
    """
    permission_classes = [permissions.AllowAny]
    throttle_classes = [AIGuideThrottle, AIGuideHourlyThrottle]

    def throttled(self, request, wait):
        _too_fast(wait)

    def post(self, request):
        message = str(request.data.get('message') or '').strip()
        if not message:
            return Response({'error': 'Type a question first.'}, status=status.HTTP_400_BAD_REQUEST)
        if len(message) > 1000:
            return Response({'error': 'Keep questions under 1,000 characters.'}, status=status.HTTP_400_BAD_REQUEST)

        if not settings.GEMINI_API_KEY:
            return Response({'error': 'AI is not configured'}, status=status.HTTP_503_SERVICE_UNAVAILABLE)

        history = assistant.clean_history(request.data.get('history'))[-6:]
        while history and history[0]['role'] != 'user':
            history.pop(0)
        try:
            reply = call_gemini(message, assistant.GUIDE_PROMPT, history=history)
        except Exception:
            logger.exception('Gemini guide-chat request failed')
            return Response({'error': 'AI request failed'}, status=status.HTTP_502_BAD_GATEWAY)

        return Response({'data': {'message': reply}})
