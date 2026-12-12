from django.shortcuts import get_object_or_404
from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.exceptions import PermissionDenied, ValidationError
from .serializers import FriendRequestSerializer, FileAttachmentSerializer
from .models import FriendRequest, FileAttachment
from apps.workspaces.models import Workspace
from django.db.models import Q

class FriendRequestViewSet(viewsets.ModelViewSet):
    serializer_class = FriendRequestSerializer
    permission_classes = [permissions.IsAuthenticated]
    queryset = FriendRequest.objects.none()

    def get_queryset(self):
        return FriendRequest.objects.filter(Q(from_user=self.request.user) | Q(to_user=self.request.user))

    def perform_create(self, serializer):
        serializer.save(from_user=self.request.user)

    @action(detail=True, methods=['post'])
    def accept(self, request, pk=None):
        friend_request = self.get_object()
        if friend_request.to_user_id != request.user.id:
            return Response({'error': 'Only the recipient can accept this request.'}, status=status.HTTP_403_FORBIDDEN)
        friend_request.status = 'accepted'
        friend_request.save()
        return Response({'status': 'accepted'})

class FileAttachmentViewSet(viewsets.ModelViewSet):
    serializer_class = FileAttachmentSerializer
    permission_classes = [permissions.IsAuthenticated]
    queryset = FileAttachment.objects.none()
    # Matches settings.FILE_UPLOAD_MAX_MEMORY_SIZE, which only controls
    # memory-vs-disk buffering and was never actually an enforced ceiling —
    # nothing rejected an oversized upload before this.
    MAX_FILE_SIZE = 10 * 1024 * 1024

    def get_queryset(self):
        workspace_id = self.request.query_params.get('workspace')
        user = self.request.user
        if not workspace_id:
            return FileAttachment.objects.filter(uploaded_by=user)

        # Files.jsx lists by workspace so teammates can see each other's
        # uploads, not just their own — require actual membership first.
        get_object_or_404(Workspace, id=workspace_id, members=user)

        from apps.chat.models import ChatRoom
        from apps.projects.models import Project, Task

        # FileAttachment has no workspace FK of its own (content_type/object_id
        # is a generic pointer) — resolve which rows belong to this workspace
        # per content_type, matching the values perform_create actually
        # accepts: 'workspace' (Files.jsx), 'chat_message' (Chat.jsx), and the
        # 'task'/'project' values the model's own docstring documents.
        matching_ids = set(
            FileAttachment.objects.filter(
                content_type='workspace', object_id=workspace_id,
            ).values_list('id', flat=True)
        )
        matching_ids.update(
            FileAttachment.objects.filter(
                content_type='chat_message',
                object_id__in=ChatRoom.objects.filter(workspace_id=workspace_id).values_list('id', flat=True),
            ).values_list('id', flat=True)
        )
        matching_ids.update(
            FileAttachment.objects.filter(
                content_type='task',
                object_id__in=Task.objects.filter(project__workspace_id=workspace_id).values_list('id', flat=True),
            ).values_list('id', flat=True)
        )
        matching_ids.update(
            FileAttachment.objects.filter(
                content_type='project',
                object_id__in=Project.objects.filter(workspace_id=workspace_id).values_list('id', flat=True),
            ).values_list('id', flat=True)
        )
        return FileAttachment.objects.filter(id__in=matching_ids).order_by('-uploaded_at')

    def perform_create(self, serializer):
        # Verify the user belongs to the workspace the attachment is for, however
        # the caller identified it — either directly (content_type='workspace',
        # object_id=<workspace id>, used by Files.jsx) or via a separate
        # `workspace` field alongside some other content_type (used by Chat.jsx).
        content_type = self.request.data.get('content_type')
        object_id = self.request.data.get('object_id')
        workspace_id = self.request.data.get('workspace')
        if content_type == 'workspace' and object_id:
            get_object_or_404(Workspace, id=object_id, members=self.request.user)
        elif workspace_id:
            get_object_or_404(Workspace, id=workspace_id, members=self.request.user)
        else:
            raise PermissionDenied('Could not verify workspace membership for this upload.')

        file_obj = self.request.FILES.get('file')
        if file_obj:
            if file_obj.size > self.MAX_FILE_SIZE:
                raise ValidationError(
                    f'File exceeds the {self.MAX_FILE_SIZE // (1024 * 1024)}MB limit.'
                )
            serializer.save(
                uploaded_by=self.request.user,
                filename=file_obj.name,
                file_size=file_obj.size
            )
        else:
            serializer.save(uploaded_by=self.request.user)
