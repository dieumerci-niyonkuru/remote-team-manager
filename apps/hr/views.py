from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework import viewsets, permissions
from rest_framework.exceptions import PermissionDenied
from apps.workspaces.models import Workspace, WorkspaceMember
from .models import EmployeeProfile, JobPosting, PayrollRecord
from .serializers import (
    EmployeeProfileSerializer, JobPostingSerializer, PayrollRecordSerializer, hr_admin_workspace_ids,
)


def _require_owner_or_manager(user, workspace,
                              message='Only workspace owners or managers can manage job postings.'):
    """HR records (job listings, employee records, pay) are managed by
    workspace owners and managers ("Admins" in the app), not by every member."""
    try:
        membership = WorkspaceMember.objects.get(workspace=workspace, user=user)
    except WorkspaceMember.DoesNotExist:
        raise PermissionDenied('Not a member of this workspace.')
    if membership.role not in ('owner', 'manager'):
        raise PermissionDenied(message)


EMPLOYEE_ADMIN_ONLY = 'Only workspace owners or admins can add or change employee records.'
PAYROLL_ADMIN_ONLY = 'Only workspace owners or admins can manage payroll.'


class EmployeeProfileViewSet(viewsets.ModelViewSet):
    """Every member sees the staff directory of their workspace; only owners
    and admins add or change records. Salary and address are hidden from
    everyone except admins and the employee (see the serializer)."""
    serializer_class = EmployeeProfileSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        qs = EmployeeProfile.objects.filter(workspace__members=self.request.user).select_related('user')
        workspace_id = self.request.query_params.get('workspace')
        if workspace_id:
            qs = qs.filter(workspace_id=workspace_id)
        return qs.distinct()

    def perform_create(self, serializer):
        workspace = get_object_or_404(Workspace, id=self.request.data.get('workspace'), members=self.request.user)
        _require_owner_or_manager(self.request.user, workspace, EMPLOYEE_ADMIN_ONLY)
        serializer.save()

    def perform_update(self, serializer):
        _require_owner_or_manager(self.request.user, serializer.instance.workspace, EMPLOYEE_ADMIN_ONLY)
        serializer.save()

    def perform_destroy(self, instance):
        _require_owner_or_manager(self.request.user, instance.workspace, EMPLOYEE_ADMIN_ONLY)
        instance.delete()

class JobPostingViewSet(viewsets.ModelViewSet):
    serializer_class = JobPostingSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        qs = JobPosting.objects.filter(workspace__members=self.request.user)
        workspace_id = self.request.query_params.get('workspace')
        if workspace_id:
            qs = qs.filter(workspace_id=workspace_id)
        return qs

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
        # Admins see their workspaces' pay records; everyone else only their own.
        user = self.request.user
        return PayrollRecord.objects.filter(
            Q(employee__workspace_id__in=hr_admin_workspace_ids(user)) | Q(employee__user=user),
            employee__workspace__members=user,
        ).distinct()

    def perform_create(self, serializer):
        employee = get_object_or_404(
            EmployeeProfile, id=self.request.data.get('employee'), workspace__members=self.request.user)
        _require_owner_or_manager(self.request.user, employee.workspace, PAYROLL_ADMIN_ONLY)
        serializer.save()

    def perform_update(self, serializer):
        _require_owner_or_manager(self.request.user, serializer.instance.employee.workspace, PAYROLL_ADMIN_ONLY)
        serializer.save()

    def perform_destroy(self, instance):
        _require_owner_or_manager(self.request.user, instance.employee.workspace, PAYROLL_ADMIN_ONLY)
        instance.delete()
