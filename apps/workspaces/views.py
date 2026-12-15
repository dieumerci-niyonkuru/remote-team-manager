from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django.utils.timezone import now
from django.db import models as django_models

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
        return Response({
            'data': serializer.data,
            'message': 'Workspace created successfully.'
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
        workspace = serializer.save(created_by=self.request.user)
        WorkspaceMember.objects.create(workspace=workspace, user=self.request.user, role='owner')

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
        workspace = self.get_object()
        # Check that requester is owner or manager
        try:
            requester_membership = workspace.workspacemember_set.get(user=request.user)
            if requester_membership.role not in ('owner', 'manager'):
                return Response({'error': 'Only workspace owners or managers can invite members.'}, status=status.HTTP_403_FORBIDDEN)
        except WorkspaceMember.DoesNotExist:
            return Response({'error': 'Permission denied.'}, status=status.HTTP_403_FORBIDDEN)

        email = request.data.get('email', '').strip()
        # Normalize role — map UI-friendly values to valid WorkspaceMember roles
        raw_role = request.data.get('role', 'viewer')
        role_map = {'member': 'developer', 'admin': 'manager', 'owner': 'owner',
                    'manager': 'manager', 'developer': 'developer', 'viewer': 'viewer'}
        role = role_map.get(raw_role, 'viewer')

        # Only an owner may mint an invite that grants the owner role itself —
        # otherwise a manager could hand out owner-level access.
        if role == 'owner' and requester_membership.role != 'owner':
            return Response({'error': 'Only a workspace owner can invite someone as owner.'}, status=status.HTTP_403_FORBIDDEN)

        token = uuid.uuid4().hex
        expire_days = 7
        expires_at = now() + timedelta(days=expire_days)
        invite = Invite.objects.create(
            workspace=workspace,
            email=email,
            invited_by=request.user,
            role=role,
            token=token,
            expires_at=expires_at
        )
        origin = request.headers.get('Origin') or request.build_absolute_uri('/').rstrip('/')
        join_url = f'{origin}/join/{token}'

        if email:
            from apps.notifications.tasks import send_invite_email
            send_invite_email(invite.id, join_url)

        return Response({
            'data': {'accept_url': join_url, 'join_url': join_url, 'token': token},
            'message': f'Invite created for {email or "shareable link"}'
        })

    @action(detail=False, methods=['post'])
    def accept_invite(self, request):
        token = request.data.get('token')
        try:
            invite = Invite.objects.get(token=token, expires_at__gt=now(), accepted=False)
            workspace = invite.workspace
            already_member = workspace.members.filter(id=request.user.id).exists()
            workspace.members.add(request.user, through_defaults={'role': invite.role})
            invite.accepted = True
            invite.save()
            if not already_member:
                from apps.notifications.models import notify_member_joined
                notify_member_joined(invite, request.user)
            try:
                from apps.automation.engine import fire_trigger
                fire_trigger(
                    'member_joined', workspace, actor=request.user,
                    description=f'{request.user.get_full_name() or request.user.username} joined {workspace.name}.',
                )
            except Exception:
                pass
            return Response({'data': {'workspace_id': workspace.id}, 'message': f'Joined workspace {workspace.name}'})
        except Invite.DoesNotExist:
            return Response({'error': 'Invalid or expired invite'}, status=status.HTTP_400_BAD_REQUEST)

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


# ─── Global Search ──────────────────────────────────────────────────────────

from rest_framework.views import APIView

class GlobalSearchView(APIView):
    """Global search across everything request.user can already reach.

    Scope is deliberately workspace-agnostic (the frontend's search box sends
    only `q`, no workspace id) — every category is instead filtered down by
    membership the same way each resource's own ViewSet.get_queryset()
    already does, so this never surfaces more than the user could get to by
    browsing directly.
    """
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        q = request.query_params.get('q', '').strip()
        empty = {'tasks': [], 'projects': [], 'team': [], 'files': [], 'messages': []}
        if not q:
            return Response({'data': empty})

        from apps.chat.models import Message
        from apps.communications.models import FileAttachment
        from apps.projects.models import Task, Project
        from apps.accounts.models import User
        from apps.projects.serializers import TaskSerializer, ProjectSerializer

        user = request.user
        user_workspaces = user.workspaces.all()

        # Relevance: a title/name match outranks a hit buried in a description,
        # and an exact-prefix title match outranks a mid-string one — without
        # that, results came back in arbitrary (effectively insertion) order,
        # so a one-off description mention could rank above the task you
        # actually typed the name of.
        def _relevance(field):
            return django_models.Case(
                django_models.When(**{f'{field}__istartswith': q}, then=django_models.Value(0)),
                django_models.When(**{f'{field}__icontains': q}, then=django_models.Value(1)),
                default=django_models.Value(2),
                output_field=django_models.IntegerField(),
            )

        tasks = Task.objects.filter(
            project__workspace__in=user_workspaces
        ).filter(
            django_models.Q(title__icontains=q) | django_models.Q(description__icontains=q)
        ).select_related('project').annotate(
            _relevance=_relevance('title')
        ).order_by('_relevance', 'title')[:10]

        projects = Project.objects.filter(
            workspace__in=user_workspaces
        ).filter(
            django_models.Q(name__icontains=q) | django_models.Q(description__icontains=q)
        ).annotate(
            _relevance=_relevance('name')
        ).order_by('_relevance', 'name')[:10]

        # Only people who share at least one workspace with the requester —
        # never a site-wide user directory.
        team = User.objects.filter(
            workspacemember__workspace__in=user_workspaces
        ).exclude(id=user.id).filter(
            django_models.Q(username__icontains=q) | django_models.Q(first_name__icontains=q) |
            django_models.Q(last_name__icontains=q) | django_models.Q(email__icontains=q)
        ).distinct().annotate(
            _relevance=_relevance('username')
        ).order_by('_relevance', 'username')[:10]

        # Matches FileAttachmentViewSet.get_queryset's current scope (the
        # requester's own uploads) — search never shows more than the Files
        # page itself would.
        files = FileAttachment.objects.filter(
            uploaded_by=user, filename__icontains=q,
        ).order_by('-uploaded_at')[:10]

        messages = Message.objects.filter(
            room__participants=user, is_deleted=False, content__icontains=q,
        ).select_related('sender').order_by('-created_at')[:10]

        return Response({
            'data': {
                'tasks': TaskSerializer(tasks, many=True, context={'request': request}).data,
                'projects': ProjectSerializer(projects, many=True, context={'request': request}).data,
                'team': [
                    {
                        'id': m.id, 'name': m.get_full_name() or m.username,
                        'first_name': m.first_name, 'username': m.username,
                        'email': m.email, 'description': m.email,
                    }
                    for m in team
                ],
                'files': [
                    {
                        'id': f.id, 'name': f.filename, 'title': f.filename,
                        'filename': f.filename,
                        'description': f'{f.file_size:,} bytes' if f.file_size else '',
                    }
                    for f in files
                ],
                'messages': [
                    {
                        'id': msg.id, 'name': msg.content[:80], 'title': msg.content[:80],
                        'description': f'{msg.sender.get_full_name() or msg.sender.username} · room #{msg.room_id}',
                    }
                    for msg in messages
                ],
            }
        })
