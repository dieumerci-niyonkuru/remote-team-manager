from django.shortcuts import get_object_or_404
from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.exceptions import PermissionDenied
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

    def get_queryset(self):
        # Optional: filter by workspace if content_type relates to workspace/project/task
        workspace_id = self.request.query_params.get('workspace')
        if workspace_id:
            # For simplicity, we assume all files are linked to objects that belong to a workspace.
            # We'll return all files uploaded by the user if no workspace filter.
            return FileAttachment.objects.filter(uploaded_by=self.request.user)
        return FileAttachment.objects.filter(uploaded_by=self.request.user)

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
            serializer.save(
                uploaded_by=self.request.user,
                filename=file_obj.name,
                file_size=file_obj.size
            )
        else:
            serializer.save(uploaded_by=self.request.user)
