from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django.utils.timezone import now

from .models import WorkspaceMember
from .serializers import WorkspaceSerializer, WorkspaceMemberSerializer, ActivityFeedSerializer
from .permissions import IsWorkspaceMember, HasWorkspaceRole
from apps.notifications.models import Invite
from django.conf import settings
import uuid
from datetime import timedelta

# Role names people see (Admin, Member, Guest) and the stored ones.
ROLE_NAMES = {'admin': 'manager', 'member': 'developer', 'guest': 'viewer', 'limited_member': 'viewer',
              'manager': 'manager', 'developer': 'developer', 'viewer': 'viewer'}
CHOOSE_ROLE = 'Choose a role: Admin, Member or Guest.'


def _bad(message, code=status.HTTP_400_BAD_REQUEST):
    return Response({'error': message, 'detail': message}, status=code)


def _manager_loop(workspace, member, manager_id):
    """True when making member report to manager_id would make a loop:
    the new manager already reports to member, directly or through others."""
    chain = dict(WorkspaceMember.objects.filter(workspace=workspace).values_list('user_id', 'reports_to_id'))
    seen, at = set(), manager_id
    while at and at not in seen:
        if at == member.user_id:
            return True
        seen.add(at)
        at = chain.get(at)
    return False


class WorkspaceViewSet(viewsets.ModelViewSet):
    serializer_class = WorkspaceSerializer

    def get_permissions(self):
        if self.action == 'destroy':
            return [permissions.IsAuthenticated(), HasWorkspaceRole(['owner'])]
        if self.action in ['update', 'partial_update']:
            return [permissions.IsAuthenticated(), HasWorkspaceRole(['owner', 'manager'])]
        if getattr(self, 'action', None) in ['members', 'add_member', 'invite'] and self.request.method in ['POST', 'DELETE', 'PATCH']:
            # Only workspace owners may add or invite people directly.
            return [permissions.IsAuthenticated(), HasWorkspaceRole(['owner'])]
        # remove_member (PATCH / DELETE one person) checks roles itself: owners and
        # admins arrange people, and anyone can set their own job title.
        return [permissions.IsAuthenticated()]

    def get_queryset(self):
        return self.request.user.workspaces.all()

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        data = dict(serializer.data)
        data['setup'] = getattr(self, '_setup', None)
        return Response({
            'data': data,
            'message': f'{serializer.instance.name} is ready.'
        }, status=status.HTTP_201_CREATED)

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())
        serializer = self.get_serializer(queryset, many=True)
        return Response({
            'data': serializer.data,
            'message': 'Workspaces retrieved successfully.'
        })

    def retrieve(self, request, *args, **kwargs):
        instance = self.get_object()
        serializer = self.get_serializer(instance)
        return Response({
            'data': serializer.data,
            'message': 'Workspace retrieved successfully.'
        })

    def perform_create(self, serializer):
        from .templates import seed
        workspace = serializer.save(created_by=self.request.user)
        WorkspaceMember.objects.create(workspace=workspace, user=self.request.user, role='owner')
        # Starter projects, tasks and channels from the chosen template.
        self._setup = seed(workspace, self.request.user, workspace.template or 'blank')

    @action(detail=False, methods=['get'])
    def templates(self, request):
        """The starting points for a new workspace, and which fit the answers
        given so far (?kind=school&purposes=school,chat)."""
        from .templates import CATEGORIES, PURPOSES, TEMPLATES, recommend, summary
        kind = request.query_params.get('kind', '')
        purposes = [p for p in (request.query_params.get('purposes') or '').split(',') if p]
        return Response({'data': {
            'templates': [summary(t) for t in TEMPLATES],
            'categories': list(CATEGORIES), 'purposes': list(PURPOSES),
            'recommended': recommend(kind, purposes),
        }})

    @action(detail=False, methods=['post'])
    def suggest(self, request):
        """Suggest a template, a name and a description from the answers to
        the new-workspace questions. Uses Gemini when it's set up; otherwise
        the closest template by the answers, and says so."""
        from .templates import BY_ID, TEMPLATES, recommend
        import json as _json
        import logging
        import re as _re
        d = request.data
        kind = str(d.get('kind') or '')[:20]
        purposes = [str(p)[:20] for p in (d.get('purposes') or [])][:10] if isinstance(d.get('purposes'), list) else []
        answers = {
            'who it is for': kind, 'team size': str(d.get('team_size') or '')[:20],
            'industry': str(d.get('industry') or '')[:80], 'uses': ', '.join(purposes),
            'school': str(d.get('school') or '')[:100], 'student or teacher': str(d.get('school_role') or '')[:20],
            'in their words': str(d.get('about') or '').strip()[:300],
        }
        best = (recommend(kind, purposes) or ['team-hub'])[0]
        fallback = {
            'ai': False, 'template': best, 'name': '', 'description': BY_ID[best]['description'],
            'reason': 'It’s the closest match to your answers.',
        }
        if not settings.GEMINI_API_KEY:
            fallback['notice'] = 'AI suggestions aren’t set up on this server, so this is the closest match to your answers.'
            return Response({'data': fallback})
        catalog = '\n'.join(
            f"{t['id']} | {t['name']} | {t['description']} | for: {', '.join(t['kinds'])} | good for: {', '.join(t['purposes'])}"
            for t in TEMPLATES)
        given = '\n'.join(f'{k}: {v}' for k, v in answers.items() if v)
        system = (
            'You help someone set up a new workspace in RemoTeam, a work app for teams, schools and freelancers. '
            'Pick the best starting template from the list and suggest a workspace name and a one-sentence description. '
            'Reply with JSON only: {"template": id, "name": string, "description": string, "reason": string}. '
            'template must be one of the ids in the list. name: at most 40 characters; use the school or organisation '
            'name if they gave one, otherwise a plain descriptive name such as "Marketing team". Never invent a company name. '
            'description: one sentence, at most 140 characters. reason: one short sentence saying why this template fits. Plain text, no markdown.'
        )
        try:
            from apps.ai.views import call_gemini
            raw = call_gemini(f'Templates:\n{catalog}\n\nTheir answers:\n{given or "none"}', system, json_mode=True)
            out = _json.loads(raw[raw.find('{'):raw.rfind('}') + 1])
            clean = lambda s, n: _re.sub(r'[*_`#]+', '', str(s or '')).strip()[:n]  # noqa: E731
            template = out.get('template') if out.get('template') in BY_ID else best
            return Response({'data': {
                'ai': True, 'template': template,
                'name': clean(out.get('name'), 60), 'description': clean(out.get('description'), 200) or BY_ID[template]['description'],
                'reason': clean(out.get('reason'), 200),
            }})
        except Exception:
            logging.getLogger(__name__).exception('AI workspace suggestion failed')
            fallback['notice'] = 'The AI couldn’t answer just now, so this is the closest match to your answers.'
            return Response({'data': fallback})

    @action(detail=True, methods=['get'])
    def activity(self, request, pk=None):
        workspace = self.get_object()
        activities = workspace.activity.all()
        serializer = ActivityFeedSerializer(activities, many=True)
        return Response({'data': serializer.data})

    @action(detail=True, methods=['get', 'post'])
    def members(self, request, pk=None):
        workspace = self.get_object()
        if request.method == 'GET':
            members = workspace.workspacemember_set.select_related('user', 'user__presence')
            serializer = WorkspaceMemberSerializer(members, many=True)
            return Response({'data': serializer.data})
        
        # Logic for POST (adding/inviting member)
        email = str(request.data.get('email') or '').strip()
        role = ROLE_NAMES.get(str(request.data.get('role') or 'viewer').strip().lower())
        if not role:
            return _bad(CHOOSE_ROLE)
        from apps.accounts.models import User
        user = User.objects.filter(email__iexact=email).first() if email else None
        if user is None:
            return _bad('No one has a RemoTeam account with that email. Send them an invitation instead.')
        member, created = WorkspaceMember.objects.get_or_create(workspace=workspace, user=user, defaults={'role': role})
        if not created:
            return _bad('They are already in this workspace.')
        return Response({'data': {'email': email, 'role': role}, 'message': 'Member added successfully.'}, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['post'])
    def add_member(self, request, pk=None):
        # Permission: workspace owner or manager only (checked via workspace membership)
        workspace = self.get_object()
        try:
            requester_membership = workspace.workspacemember_set.get(user=request.user)
            if requester_membership.role not in ('owner', 'manager'):
                return Response({'error': 'Only workspace owners or managers can add members.'}, status=status.HTTP_403_FORBIDDEN)
        except WorkspaceMember.DoesNotExist:
            return Response({'error': 'Permission denied.'}, status=status.HTTP_403_FORBIDDEN)
        return self.members(request, pk)

    @action(detail=True, methods=['post'])
    def invite(self, request, pk=None):
        """Invite by email, or make a shareable link when no email is given.
        Same rules as /api/invites/generate_link/ (apps.notifications.invites)."""
        from apps.notifications import invites as inv
        workspace = self.get_object()
        try:
            invite, url = inv.create_invite(
                request, workspace, role=request.data.get('role') or 'developer',
                email=request.data.get('email') or '', expires_days=request.data.get('expires_days', 7),
                max_uses=request.data.get('max_uses'), note=request.data.get('note') or '',
            )
        except inv.InviteError as err:
            return Response({'detail': err.message, 'error': err.message}, status=err.status)
        sent_to = invite.email or 'a shareable link'
        note = '' if (not invite.email or inv.email_ready()) else ' Email isn’t set up on this server, so send them the link yourself.'
        return Response({
            'data': {'accept_url': url, 'join_url': url, 'id': invite.id, 'email_ready': inv.email_ready()},
            'message': f'Invitation created for {sent_to}.{note}',
        })

    @action(detail=False, methods=['post'])
    def accept_invite(self, request):
        """Older way to join with a token; same checks as invites/join_by_token."""
        from apps.notifications import invites as inv
        token = str(request.data.get('token') or '').strip()
        invite = Invite.objects.select_related('workspace', 'invited_by').filter(token=token).first() if token else None
        if invite is None:
            return Response({'error': 'Invalid or expired invite'}, status=status.HTTP_400_BAD_REQUEST)
        try:
            inv.join(invite, request.user)
        except inv.InviteError as err:
            return Response({'detail': err.message, 'error': err.message}, status=err.status)
        return Response({'data': {'workspace_id': invite.workspace_id}, 'message': f'Joined workspace {invite.workspace.name}'})

    @action(detail=True, methods=['delete', 'patch'], url_path='members/(?P<user_id>[^/.]+)')
    def remove_member(self, request, pk=None, user_id=None):
        """PATCH: someone's place on the Team Structure page (job title,
        department, who they report to) and, for owners, their role.
        DELETE: remove them from the workspace.

        Owners and admins arrange everyone; anyone can set their own job
        title. Only owners change roles. Owners remove anyone but an owner;
        admins remove members and guests."""
        workspace = self.get_object()  # 404 unless you belong to it
        mine = workspace.workspacemember_set.filter(user=request.user).first()
        if mine is None:
            return _bad('Permission denied.', status.HTTP_403_FORBIDDEN)
        arranger = mine.role in ('owner', 'manager')
        member = workspace.workspacemember_set.select_related('user').filter(user_id=user_id).first() \
            if str(user_id).isdigit() else None
        if member is None:
            return _bad('Member not found.', status.HTTP_404_NOT_FOUND)
        is_me = member.user_id == request.user.id

        if request.method == 'PATCH':
            data = request.data
            changes = {}
            if 'job_title' in data:
                title = ' '.join(str(data.get('job_title') or '').split())
                if len(title) > 120:
                    return _bad('Keep the job title under 120 characters.')
                changes['job_title'] = title
            if 'department' in data:
                dept = ' '.join(str(data.get('department') or '').split())
                if len(dept) > 80:
                    return _bad('Keep the department name under 80 characters.')
                changes['department'] = dept
            if 'reports_to' in data:
                raw = data.get('reports_to')
                if raw in (None, '', 0, '0'):
                    changes['reports_to_id'] = None
                else:
                    try:
                        boss = int(raw)
                    except (TypeError, ValueError):
                        return _bad('Choose who they report to from the list.')
                    if boss == member.user_id:
                        return _bad('Someone can’t report to themselves.')
                    if not workspace.workspacemember_set.filter(user_id=boss).exists():
                        return _bad('They can only report to someone in this workspace.')
                    if _manager_loop(workspace, member, boss):
                        return _bad('That would make a loop: that person already reports to them, directly or through others.')
                    changes['reports_to_id'] = boss
            role = None
            if 'role' in data:
                role = ROLE_NAMES.get(str(data.get('role') or '').strip().lower())
                if member.role == 'owner':
                    if role != 'owner' and str(data.get('role') or '').strip().lower() != 'owner':
                        return _bad("Cannot change the owner's role.")
                    role = None  # unchanged
                elif not role:
                    return _bad(CHOOSE_ROLE)
                elif role == member.role:
                    role = None
            if not changes and role is None and not any(k in data for k in ('job_title', 'department', 'reports_to', 'role')):
                return _bad('Nothing to change.')

            # Who may change what.
            if not arranger:
                if not is_me:
                    return _bad('Only owners and admins can change other people’s places.', status.HTTP_403_FORBIDDEN)
                touched = {k for k, v in changes.items() if k != 'job_title' and getattr(member, k) != v}
                if touched or role is not None:
                    return _bad('You can set your own job title. Owners and admins arrange the rest.', status.HTTP_403_FORBIDDEN)
            if role is not None:
                if mine.role != 'owner':
                    return _bad('Only an owner can change someone’s role.', status.HTTP_403_FORBIDDEN)
                if is_me:
                    return _bad('You can’t change your own role.')
                changes['role'] = role

            for field, value in changes.items():
                setattr(member, field, value)
            if changes:
                member.save(update_fields=[f for f in changes])
            return Response({
                'data': WorkspaceMemberSerializer(member).data,
                'message': 'Saved.',
            })

        # DELETE
        if member.role == 'owner':
            return _bad('Cannot remove owner.')
        if is_me:
            return _bad('To leave this workspace, ask an owner to remove you.')
        if mine.role == 'manager' and member.role == 'manager':
            return _bad('Only an owner can remove an admin.', status.HTTP_403_FORBIDDEN)
        if not arranger:
            return _bad('Only owners and admins can remove people.', status.HTTP_403_FORBIDDEN)
        # The people who reported to them now report to their manager.
        up = member.reports_to_id if member.reports_to_id and workspace.workspacemember_set.filter(user_id=member.reports_to_id).exists() else None
        workspace.workspacemember_set.filter(reports_to_id=member.user_id).update(reports_to_id=up)
        member.delete()
        return Response({'message': 'Member removed successfully.'}, status=status.HTTP_200_OK)
