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

class WorkspaceViewSet(viewsets.ModelViewSet):
    serializer_class = WorkspaceSerializer

    def get_permissions(self):
        if self.action == 'destroy':
            return [permissions.IsAuthenticated(), HasWorkspaceRole(['owner'])]
        if self.action in ['update', 'partial_update']:
            return [permissions.IsAuthenticated(), HasWorkspaceRole(['owner', 'manager'])]
        if getattr(self, 'action', None) in ['members', 'add_member', 'invite', 'remove_member'] and self.request.method in ['POST', 'DELETE', 'PATCH']:
            # Only workspace owners may add, invite, remove, or change the role of members.
            return [permissions.IsAuthenticated(), HasWorkspaceRole(['owner'])]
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
        email = request.data.get('email')
        role = request.data.get('role', 'viewer')
        try:
            from apps.accounts.models import User
            user = User.objects.get(email=email)
            member, created = WorkspaceMember.objects.get_or_create(workspace=workspace, user=user, defaults={'role': role})
            if not created:
                return Response({'error': 'User is already a member.'}, status=status.HTTP_400_BAD_REQUEST)
            return Response({'data': {'email': email, 'role': role}, 'message': 'Member added successfully.'}, status=status.HTTP_201_CREATED)
        except User.DoesNotExist:
            return Response({'error': 'User not found. Please invite them instead.'}, status=status.HTTP_400_BAD_REQUEST)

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
        workspace = self.get_object()
        # Check that the requesting user is a workspace owner (by membership role, not global role)
        try:
            requester_membership = workspace.workspacemember_set.get(user=request.user)
        except WorkspaceMember.DoesNotExist:
            return Response({'detail': 'Permission denied'}, status=status.HTTP_403_FORBIDDEN)
        if requester_membership.role not in ('owner', 'admin', 'super_admin', 'workspace_owner'):
            return Response({'detail': 'Permission denied'}, status=status.HTTP_403_FORBIDDEN)

        try:
            member = workspace.workspacemember_set.get(user_id=user_id)
        except WorkspaceMember.DoesNotExist:
            return Response({'error': 'Member not found.'}, status=status.HTTP_404_NOT_FOUND)

        if request.method == 'PATCH':
            if member.role == 'owner':
                return Response({'error': "Cannot change the owner's role."}, status=status.HTTP_400_BAD_REQUEST)
            # Normalize UI-friendly role names to valid WorkspaceMember roles (same mapping as invite()).
            role_map = {'member': 'developer', 'admin': 'manager', 'owner': 'owner',
                        'manager': 'manager', 'developer': 'developer', 'viewer': 'viewer'}
            member.role = role_map.get(request.data.get('role'), 'viewer')
            member.save()
            return Response({
                'data': WorkspaceMemberSerializer(member).data,
                'message': 'Member role updated successfully.'
            })

        # DELETE
        if member.role == 'owner':
            return Response({'error': 'Cannot remove owner.'}, status=status.HTTP_400_BAD_REQUEST)
        member.delete()
        return Response({'message': 'Member removed successfully.'}, status=status.HTTP_200_OK)
