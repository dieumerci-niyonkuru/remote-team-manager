from django.shortcuts import get_object_or_404
from rest_framework import viewsets, permissions
from rest_framework.exceptions import PermissionDenied
from apps.workspaces.models import Workspace, WorkspaceMember
from .models import EmployeeProfile, JobPosting, PayrollRecord
from .serializers import EmployeeProfileSerializer, JobPostingSerializer, PayrollRecordSerializer


def _require_owner_or_manager(user, workspace):
    """Posting/editing/closing a job listing is an HR-admin action, not
    something every workspace member (e.g. a 'developer' or 'viewer' role)
    should be able to do."""
    try:
        membership = WorkspaceMember.objects.get(workspace=workspace, user=user)
    except WorkspaceMember.DoesNotExist:
        raise PermissionDenied('Not a member of this workspace.')
    if membership.role not in ('owner', 'manager'):
        raise PermissionDenied('Only workspace owners or managers can manage job postings.')

class EmployeeProfileViewSet(viewsets.ModelViewSet):
    serializer_class = EmployeeProfileSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return EmployeeProfile.objects.filter(workspace__members=self.request.user)

    def perform_create(self, serializer):
        # Verify the user is a member of the target workspace before creating.
        workspace_id = self.request.data.get('workspace')
        if workspace_id:
            get_object_or_404(Workspace, id=workspace_id, members=self.request.user)
        serializer.save()

class JobPostingViewSet(viewsets.ModelViewSet):
    serializer_class = JobPostingSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return JobPosting.objects.filter(workspace__members=self.request.user)

    def perform_create(self, serializer):
        workspace_id = self.request.data.get('workspace')
        workspace = get_object_or_404(Workspace, id=workspace_id, members=self.request.user) if workspace_id else None
        if workspace:
            _require_owner_or_manager(self.request.user, workspace)
        serializer.save(posted_by=self.request.user)

    def perform_update(self, serializer):
        _require_owner_or_manager(self.request.user, serializer.instance.workspace)
        serializer.save()

    def perform_destroy(self, instance):
        _require_owner_or_manager(self.request.user, instance.workspace)
        instance.delete()

class PayrollRecordViewSet(viewsets.ModelViewSet):
    serializer_class = PayrollRecordSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return PayrollRecord.objects.filter(employee__workspace__members=self.request.user)

    def perform_create(self, serializer):
        # Verify the user belongs to the workspace of the employee this record is for.
        employee_id = self.request.data.get('employee')
        if employee_id:
            get_object_or_404(EmployeeProfile, id=employee_id, workspace__members=self.request.user)
        serializer.save()
