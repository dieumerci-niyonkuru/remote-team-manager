import logging

from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.response import Response
from apps.workspaces.models import Workspace, WorkspaceMember
from .models import EmployeeProfile, JobPosting, LeaveRequest, PayrollRecord
from .serializers import (
    EmployeeProfileSerializer, JobPostingSerializer, LeaveRequestSerializer, PayrollRecordSerializer,
    hr_admin_workspace_ids,
)

logger = logging.getLogger(__name__)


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


# ── Time off ───────────────────────────────────────────────────────────────
#
# Everyone in a workspace sees who is away. Members ask for time off for
# themselves; owners and admins approve or decline, and can also record time
# off for someone else (already approved, e.g. a sick day phoned in). Guests
# can see who is away but can't ask. Admins are told about new requests and
# people are told about decisions, through notifications that open /leaves.

TIME_OFF_GUEST_MESSAGE = 'Guests can see who is away but cannot ask for time off.'
TIME_OFF_ADMIN_ONLY = 'Only workspace owners or admins can approve or decline time off.'


def _member_role(user, workspace_id):
    role = WorkspaceMember.objects.filter(workspace_id=workspace_id, user=user) \
        .values_list('role', flat=True).first()
    if role is None:
        raise NotFound()
    return role


def _when(leave):
    if leave.start_date == leave.end_date:
        day = f'{leave.start_date:%a} {leave.start_date:%b} {leave.start_date.day}'
        return f'{day} (half day)' if leave.half_day else day
    return f'{leave.start_date:%b} {leave.start_date.day} – {leave.end_date:%b} {leave.end_date.day}'


def _leave_label(leave):
    return dict(LeaveRequest.TYPE_CHOICES).get(leave.leave_type, 'Time off').lower()


def _leave_link(leave):
    return f'/leaves?request={leave.id}&ws={leave.workspace_id}'


def _notify(recipient, actor, verb, leave, priority='normal'):
    if recipient is None or (actor is not None and recipient.id == actor.id):
        return
    try:
        from apps.notifications.models import create_and_push_notification
        create_and_push_notification(
            recipient=recipient, actor=actor, verb=verb, description=_when(leave),
            category='time_off', priority=priority, deep_link=_leave_link(leave),
        )
    except Exception:
        logger.exception('Could not send time off notification')


def _team_event(leave, event, title, text):
    from apps.integrations.delivery import notify_workspace
    notify_workspace(leave.workspace_id, event, title, f'{text} · {_when(leave)}', link=_leave_link(leave),
                     data={'request_id': leave.id, 'type': leave.leave_type, 'days': leave.days,
                           'start_date': str(leave.start_date), 'end_date': str(leave.end_date)})


def _broadcast_time_off(workspace_id, request_id, action_name):
    try:
        from asgiref.sync import async_to_sync
        from channels.layers import get_channel_layer
        async_to_sync(get_channel_layer().group_send)(
            f'time_off_{workspace_id}',
            {'type': 'time_off_update', 'action': action_name, 'request_id': request_id},
        )
    except Exception:
        logger.exception('Could not broadcast time off change')


class LeaveRequestViewSet(viewsets.ModelViewSet):
    serializer_class = LeaveRequestSerializer
    permission_classes = [permissions.IsAuthenticated]
    http_method_names = ['get', 'post', 'patch', 'delete', 'head', 'options']
    queryset = LeaveRequest.objects.none()

    def get_queryset(self):
        qs = LeaveRequest.objects.filter(workspace__members=self.request.user) \
            .select_related('requester', 'reviewed_by')
        params = self.request.query_params
        if params.get('workspace'):
            qs = qs.filter(workspace_id=params['workspace'])
        if params.get('status'):
            qs = qs.filter(status=params['status'])
        if params.get('mine') in ('1', 'true'):
            qs = qs.filter(requester=self.request.user)
        return qs.distinct()

    def _payload(self, leave):
        return self.get_serializer(LeaveRequest.objects.select_related('requester', 'reviewed_by').get(pk=leave.pk)).data

    def list(self, request, *args, **kwargs):
        return Response({'data': self.get_serializer(self.get_queryset(), many=True).data})

    def retrieve(self, request, *args, **kwargs):
        return Response({'data': self.get_serializer(self.get_object()).data})

    def create(self, request, *args, **kwargs):
        workspace_id = request.data.get('workspace')
        if not workspace_id:
            return Response({'workspace': ['Choose a workspace.']}, status=status.HTTP_400_BAD_REQUEST)
        role = _member_role(request.user, workspace_id)
        if role == 'viewer':
            raise PermissionDenied(TIME_OFF_GUEST_MESSAGE)

        requester_id = request.data.get('requester')
        for_someone_else = bool(requester_id) and str(requester_id) != str(request.user.id)
        if for_someone_else and role not in ('owner', 'manager'):
            raise PermissionDenied('Only workspace owners or admins can add time off for someone else.')

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if for_someone_else:
            # Recorded by an admin, so it is already approved.
            leave = serializer.save(status='approved', reviewed_by=request.user, reviewed_at=timezone.now())
            _notify(leave.requester, request.user, f'added {_leave_label(leave)} for you', leave)
            _team_event(leave, 'time_off_decided', f'{leave.requester.full_name} is away',
                        f'{request.user.full_name} added {_leave_label(leave)} for {leave.requester.full_name}')
        else:
            leave = serializer.save(requester=request.user)
            admins = WorkspaceMember.objects.filter(
                workspace_id=leave.workspace_id, role__in=('owner', 'manager'),
            ).exclude(user=request.user).select_related('user')
            for member in admins:
                _notify(member.user, request.user, f'asked for {_leave_label(leave)}', leave)
            _team_event(leave, 'time_off_requested', f'{request.user.full_name} asked for time off',
                        f'{_leave_label(leave).capitalize()}, waiting for approval')
        _broadcast_time_off(leave.workspace_id, leave.id, 'created')
        message = 'Time off added.' if for_someone_else else 'Request sent. Your admins have been told.'
        return Response({'data': self._payload(leave), 'message': message}, status=status.HTTP_201_CREATED)

    def partial_update(self, request, *args, **kwargs):
        leave = self.get_object()
        if leave.requester_id != request.user.id:
            raise PermissionDenied('Only the person who asked can change this request.')
        if leave.status != 'pending':
            raise ValidationError({'detail': 'Only requests that are still waiting can be changed. Cancel it and ask again instead.'})
        serializer = self.get_serializer(leave, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        leave = serializer.save()
        _broadcast_time_off(leave.workspace_id, leave.id, 'updated')
        return Response({'data': self._payload(leave)})

    def update(self, request, *args, **kwargs):
        return self.partial_update(request, *args, **kwargs)

    def _review(self, request, new_status):
        leave = self.get_object()
        role = _member_role(request.user, leave.workspace_id)
        if role not in ('owner', 'manager'):
            raise PermissionDenied(TIME_OFF_ADMIN_ONLY)
        if leave.requester_id == request.user.id and role != 'owner':
            raise PermissionDenied('Someone else has to approve your own time off.')
        if leave.status != 'pending':
            raise ValidationError({'detail': f'This request is already {leave.get_status_display().lower()}.'})
        leave.status = new_status
        leave.reviewed_by = request.user
        leave.reviewed_at = timezone.now()
        leave.review_note = (request.data.get('note') or '').strip()[:300]
        leave.save(update_fields=['status', 'reviewed_by', 'reviewed_at', 'review_note', 'updated_at'])
        verb = 'approved' if new_status == 'approved' else 'declined'
        _notify(leave.requester, request.user, f'{verb} your {_leave_label(leave)}', leave,
                priority='normal' if new_status == 'approved' else 'high')
        _team_event(leave, 'time_off_decided', f'Time off {verb}',
                    f'{request.user.full_name} {verb} {leave.requester.full_name}’s {_leave_label(leave)}')
        _broadcast_time_off(leave.workspace_id, leave.id, new_status)
        return Response({'data': self._payload(leave), 'message': f'Request {verb}.'})

    @action(detail=True, methods=['post'])
    def approve(self, request, pk=None):
        return self._review(request, 'approved')

    @action(detail=True, methods=['post'])
    def decline(self, request, pk=None):
        return self._review(request, 'declined')

    @action(detail=True, methods=['post'])
    def cancel(self, request, pk=None):
        leave = self.get_object()
        role = _member_role(request.user, leave.workspace_id)
        if leave.requester_id != request.user.id and role not in ('owner', 'manager'):
            raise PermissionDenied('Only the person who asked, or a workspace admin, can cancel this.')
        if leave.status not in ('pending', 'approved'):
            raise ValidationError({'detail': f'This request is already {leave.get_status_display().lower()}.'})
        was_approved = leave.status == 'approved'
        leave.status = 'cancelled'
        leave.save(update_fields=['status', 'updated_at'])
        if leave.requester_id != request.user.id:
            _notify(leave.requester, request.user, f'cancelled your {_leave_label(leave)}', leave)
        elif was_approved:
            _notify(leave.reviewed_by, request.user, f'cancelled their {_leave_label(leave)}', leave)
        _broadcast_time_off(leave.workspace_id, leave.id, 'cancelled')
        return Response({'data': self._payload(leave), 'message': 'Time off cancelled.'})

    def destroy(self, request, *args, **kwargs):
        leave = self.get_object()
        role = _member_role(request.user, leave.workspace_id)
        is_admin = role in ('owner', 'manager')
        if not is_admin:
            if leave.requester_id != request.user.id:
                raise PermissionDenied('Only the person who asked, or a workspace admin, can delete this.')
            if leave.status == 'approved':
                raise ValidationError({'detail': 'Approved time off is kept on record. Cancel it instead.'})
        workspace_id, leave_id = leave.workspace_id, leave.id
        leave.delete()
        _broadcast_time_off(workspace_id, leave_id, 'deleted')
        return Response({'message': 'Request deleted.'}, status=status.HTTP_200_OK)
