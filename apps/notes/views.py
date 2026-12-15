"""Notepad API — /api/notes/.

Notes are private to the person who wrote them. Sharing a note lets everyone
in the workspace read it (and copy it to their own notes); only the owner
can change it. Deleted notes go to a trash first and are removed for good
after 30 days. Guests can keep private notes but can't share them.
"""
from datetime import timedelta

from django.db.models import Q
from django.utils import timezone
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.response import Response

from apps.workspaces.models import WorkspaceMember
from .models import Note
from .serializers import NoteSerializer

TRASH_DAYS = 30
MAX_LIST = 500
GUEST_SHARE = 'Guests can keep private notes but can’t share them with the workspace.'
OWNER_ONLY = 'Only the person who wrote this note can change it. Make a copy to edit your own.'


def _membership(workspace_id, user):
    try:
        wid = int(workspace_id)
    except (TypeError, ValueError):
        raise ValidationError({'workspace': 'Choose a workspace.'})
    membership = WorkspaceMember.objects.filter(workspace_id=wid, user=user).first()
    if not membership:
        raise NotFound('Workspace not found.')
    return membership


class NoteViewSet(viewsets.ModelViewSet):
    serializer_class = NoteSerializer
    permission_classes = [permissions.IsAuthenticated]
    http_method_names = ['get', 'post', 'patch', 'delete']

    def get_queryset(self):
        user = self.request.user
        member_of = WorkspaceMember.objects.filter(user=user).values('workspace_id')
        return (Note.objects.filter(workspace_id__in=member_of)
                .filter(Q(owner=user) | Q(is_shared=True, trashed_at__isnull=True))
                .select_related('owner'))

    def _mine(self, note):
        if note.owner_id != self.request.user.id:
            raise PermissionDenied(OWNER_ONLY)
        return note

    def _check_share(self, note_workspace_id, sharing):
        if sharing and _membership(note_workspace_id, self.request.user).role == 'viewer':
            raise PermissionDenied(GUEST_SHARE)

    def list(self, request):
        membership = _membership(request.query_params.get('workspace'), request.user)
        wid = membership.workspace_id
        scope = request.query_params.get('scope') or 'mine'
        qs = self.get_queryset().filter(workspace_id=wid)
        if scope == 'trash':
            Note.objects.filter(owner=request.user, workspace_id=wid,
                                trashed_at__lt=timezone.now() - timedelta(days=TRASH_DAYS)).delete()
            qs = qs.filter(owner=request.user, trashed_at__isnull=False).order_by('-trashed_at')
        elif scope == 'shared':
            qs = qs.filter(is_shared=True, trashed_at__isnull=True).exclude(owner=request.user).order_by('-updated_at')
        else:
            qs = qs.filter(owner=request.user, trashed_at__isnull=True)
        q = (request.query_params.get('q') or '').strip()
        if q:
            qs = qs.filter(Q(title__icontains=q) | Q(content__icontains=q))
        notes = list(qs[:MAX_LIST])
        tag = (request.query_params.get('tag') or '').strip().lower()
        if tag:  # tags are a JSON list; filtered here so it works on every database
            notes = [n for n in notes if tag in [t.lower() for t in (n.tags or [])]]
        return Response({'data': self.get_serializer(notes, many=True).data})

    def retrieve(self, request, pk=None):
        return Response({'data': self.get_serializer(self.get_object()).data})

    def create(self, request):
        membership = _membership(request.data.get('workspace'), request.user)
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if serializer.validated_data.get('is_shared') and membership.role == 'viewer':
            raise PermissionDenied(GUEST_SHARE)
        note = serializer.save(owner=request.user)
        return Response({'data': self.get_serializer(note).data}, status=status.HTTP_201_CREATED)

    def partial_update(self, request, pk=None):
        note = self._mine(self.get_object())
        if note.trashed_at:
            raise ValidationError({'detail': 'Restore this note from the trash to change it.'})
        was_shared = note.is_shared
        serializer = self.get_serializer(note, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        if serializer.validated_data.get('is_shared') and not was_shared:
            self._check_share(note.workspace_id, True)
        note = serializer.save()
        message = None
        if note.is_shared != was_shared:
            message = ('Shared: everyone in the workspace can read it now.' if note.is_shared
                       else 'Private again: only you can see it.')
        body = {'data': self.get_serializer(note).data}
        if message:
            body['message'] = message
        return Response(body)

    def destroy(self, request, pk=None):
        note = self._mine(self.get_object())
        note.delete()
        return Response({'data': None, 'message': 'Deleted for good.'})

    @action(detail=True, methods=['post'])
    def trash(self, request, pk=None):
        note = self._mine(self.get_object())
        note.trashed_at = timezone.now()
        note.save(update_fields=['trashed_at'])
        return Response({'data': self.get_serializer(note).data,
                         'message': f'Moved to trash. It’s deleted for good after {TRASH_DAYS} days.'})

    @action(detail=True, methods=['post'])
    def restore(self, request, pk=None):
        note = self._mine(self.get_object())
        note.trashed_at = None
        note.save(update_fields=['trashed_at'])
        return Response({'data': self.get_serializer(note).data, 'message': 'Restored.'})

    @action(detail=True, methods=['post'])
    def duplicate(self, request, pk=None):
        source = self.get_object()
        _membership(source.workspace_id, request.user)
        title = source.title or 'Untitled note'
        copy = Note.objects.create(
            workspace_id=source.workspace_id, owner=request.user, title=f'{title} (copy)'[:200],
            content=source.content, tags=list(source.tags or []),
        )
        return Response({'data': self.get_serializer(copy).data, 'message': 'Copied to your notes.'},
                        status=status.HTTP_201_CREATED)

    @action(detail=False, methods=['post'])
    def empty_trash(self, request):
        membership = _membership(request.data.get('workspace') or request.query_params.get('workspace'), request.user)
        count, _ = Note.objects.filter(owner=request.user, workspace_id=membership.workspace_id,
                                       trashed_at__isnull=False).delete()
        return Response({'data': {'deleted': count}, 'message': 'Trash emptied.' if count else 'The trash was already empty.'})
