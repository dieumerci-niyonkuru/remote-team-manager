from django.shortcuts import get_object_or_404
from rest_framework import viewsets, permissions
from apps.workspaces.models import Workspace
from .models import CalendarEvent
from .serializers import CalendarEventSerializer


class CalendarEventViewSet(viewsets.ModelViewSet):
    serializer_class = CalendarEventSerializer
    permission_classes = [permissions.IsAuthenticated]
    queryset = CalendarEvent.objects.none()  # placeholder, overridden by get_queryset

    def get_queryset(self):
        qs = CalendarEvent.objects.filter(workspace__members=self.request.user)
        workspace_id = self.request.query_params.get('workspace')
        if workspace_id:
            qs = qs.filter(workspace_id=workspace_id)
        return qs

    def perform_create(self, serializer):
        # Verify the user is a member of the target workspace before creating.
        # Returns 404 (not 403) to avoid leaking workspace existence.
        workspace_id = self.request.data.get('workspace')
        if workspace_id:
            get_object_or_404(Workspace, id=workspace_id, members=self.request.user)
        serializer.save(created_by=self.request.user)
