from django.shortcuts import get_object_or_404
from rest_framework import viewsets, permissions
from apps.workspaces.models import Workspace
from .models import EmployeeProfile, JobPosting, PayrollRecord
from .serializers import EmployeeProfileSerializer, JobPostingSerializer, PayrollRecordSerializer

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
        if workspace_id:
            get_object_or_404(Workspace, id=workspace_id, members=self.request.user)
        serializer.save(posted_by=self.request.user)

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
