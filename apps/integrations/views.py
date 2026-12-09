from django.shortcuts import get_object_or_404
from rest_framework import viewsets, permissions
from apps.workspaces.models import Workspace
from .models import Integration
from .serializers import IntegrationSerializer

class IntegrationViewSet(viewsets.ModelViewSet):
    serializer_class = IntegrationSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Integration.objects.filter(workspace__members=self.request.user)

    def perform_create(self, serializer):
        # Verify the user is a member of the target workspace before creating.
        workspace_id = self.request.data.get('workspace')
        if workspace_id:
            get_object_or_404(Workspace, id=workspace_id, members=self.request.user)
        serializer.save()
