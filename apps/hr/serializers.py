from django.contrib.auth import get_user_model
from rest_framework import serializers
from .models import EmployeeProfile, JobPosting, LeaveRequest, PayrollRecord
from apps.accounts.serializers import UserSerializer
from apps.workspaces.models import WorkspaceMember

User = get_user_model()

HR_ADMIN_ROLES = ('owner', 'manager')
# Pay and home address are private: only workspace owners/admins and the
# employee themselves see them. Everyone else gets null.
PRIVATE_FIELDS = ('salary', 'address')


def hr_admin_workspace_ids(user, context=None):
    """Workspaces where `user` is an owner or admin, cached per request."""
    if context is not None and '_hr_admin_ws' in context:
        return context['_hr_admin_ws']
    ids = set(WorkspaceMember.objects.filter(user=user, role__in=HR_ADMIN_ROLES)
              .values_list('workspace_id', flat=True))
    if context is not None:
        context['_hr_admin_ws'] = ids
    return ids


class EmployeeProfileSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)
    # Creating a profile links an existing account (e.g. a workspace member);
    # it does not create a new user. Writes go through user_id, reads through user.
    user_id = serializers.PrimaryKeyRelatedField(queryset=User.objects.all(), source='user', write_only=True)
    class Meta:
        model = EmployeeProfile
        fields = ('id', 'user', 'user_id', 'workspace', 'employee_id', 'department', 'position', 'salary', 'hire_date', 'phone', 'address')

    def validate(self, attrs):
        if self.instance is not None:
            # A record stays with its person and its workspace.
            attrs.pop('workspace', None)
            attrs.pop('user', None)
        elif attrs.get('workspace') and attrs.get('user'):
            if not WorkspaceMember.objects.filter(workspace=attrs['workspace'], user=attrs['user']).exists():
                raise serializers.ValidationError({'user_id': 'Pick someone who is in this workspace.'})
        return attrs

    def to_representation(self, obj):
        data = super().to_representation(obj)
        request = self.context.get('request')
        viewer = getattr(request, 'user', None)
        allowed = bool(viewer and viewer.is_authenticated) and (
            obj.user_id == viewer.id or obj.workspace_id in hr_admin_workspace_ids(viewer, self.context)
        )
        if not allowed:
            for field in PRIVATE_FIELDS:
                data[field] = None
        return data

class JobPostingSerializer(serializers.ModelSerializer):
    posted_by_name = serializers.SerializerMethodField()
    screening = serializers.SerializerMethodField()

    class Meta:
        model = JobPosting
        fields = (
            'id', 'workspace', 'title', 'department', 'job_type', 'description', 'requirements',
            'skills', 'location', 'salary_min', 'salary_max', 'apply_url',
            'posted_by', 'posted_by_name', 'posted_at', 'deadline', 'is_active', 'screening',
        )
        read_only_fields = ('posted_by', 'posted_at')

    def get_posted_by_name(self, obj):
        return obj.posted_by.full_name if obj.posted_by else None

    def get_screening(self, obj):
        """When the Apply button opens a vacancy's application page on RemoTeam,
        the vacancy it belongs to in AI Candidate Screening."""
        from apps.recruitment.posting import vacancy_for_posting
        v = vacancy_for_posting(obj)
        return {'vacancy': v.id} if v else None

def _avatar_url(user, context):
    if not user or not getattr(user, 'avatar', None):
        return None
    request = context.get('request')
    return request.build_absolute_uri(user.avatar.url) if request else user.avatar.url


# Who is away (and what kind of leave) is shared with the team; the reason and
# the reviewer's note stay between the person, and the workspace admins.
LEAVE_PRIVATE_FIELDS = ('reason', 'review_note')
MAX_LEAVE_DAYS = 366


class LeaveRequestSerializer(serializers.ModelSerializer):
    requester = serializers.PrimaryKeyRelatedField(queryset=User.objects.all(), required=False)
    requester_name = serializers.SerializerMethodField()
    requester_avatar_url = serializers.SerializerMethodField()
    reviewed_by_name = serializers.SerializerMethodField()
    days = serializers.FloatField(read_only=True)

    class Meta:
        model = LeaveRequest
        fields = (
            'id', 'workspace', 'requester', 'requester_name', 'requester_avatar_url',
            'leave_type', 'start_date', 'end_date', 'half_day', 'days', 'reason',
            'status', 'reviewed_by', 'reviewed_by_name', 'reviewed_at', 'review_note',
            'created_at', 'updated_at',
        )
        read_only_fields = ('status', 'reviewed_by', 'reviewed_at', 'review_note', 'created_at', 'updated_at')

    def get_requester_name(self, obj):
        return obj.requester.full_name if obj.requester else None

    def get_requester_avatar_url(self, obj):
        return _avatar_url(obj.requester, self.context)

    def get_reviewed_by_name(self, obj):
        return obj.reviewed_by.full_name if obj.reviewed_by else None

    def validate(self, attrs):
        instance = self.instance
        if instance is not None:
            # A request stays with its person and its workspace.
            attrs.pop('workspace', None)
            attrs.pop('requester', None)
        viewer = getattr(self.context.get('request'), 'user', None)
        if instance is None and not attrs.get('requester') and viewer and viewer.is_authenticated:
            attrs['requester'] = viewer  # asking for yourself
        workspace = attrs.get('workspace') or (instance.workspace if instance else None)
        requester = attrs.get('requester') or (instance.requester if instance else None)
        start = attrs.get('start_date', instance.start_date if instance else None)
        end = attrs.get('end_date', instance.end_date if instance else None)
        half_day = attrs.get('half_day', instance.half_day if instance else False)

        if start and end is None:
            attrs['end_date'] = end = start
        if start and end:
            if end < start:
                raise serializers.ValidationError({'end_date': "The last day can't be before the first day."})
            if (end - start).days + 1 > MAX_LEAVE_DAYS:
                raise serializers.ValidationError({'end_date': 'Time off can be at most a year at a time.'})
            if half_day and end != start:
                raise serializers.ValidationError({'half_day': 'A half day has to start and end on the same day.'})

        if workspace and requester and instance is None:
            if not WorkspaceMember.objects.filter(workspace=workspace, user=requester).exists():
                raise serializers.ValidationError({'requester': 'Pick someone who is in this workspace.'})

        if workspace and requester and start and end:
            clash = LeaveRequest.objects.filter(
                workspace=workspace, requester=requester, status__in=('pending', 'approved'),
                start_date__lte=end, end_date__gte=start,
            )
            if instance is not None:
                clash = clash.exclude(pk=instance.pk)
            clash = clash.order_by('start_date').first()
            if clash:
                who = 'You already have' if viewer and viewer.id == requester.id else f'{requester.full_name} already has'
                raise serializers.ValidationError({
                    'start_date': f'{who} time off from {_short(clash.start_date)} to {_short(clash.end_date)}.'
                })
        return attrs

    def to_representation(self, obj):
        data = super().to_representation(obj)
        viewer = getattr(self.context.get('request'), 'user', None)
        allowed = bool(viewer and viewer.is_authenticated) and (
            obj.requester_id == viewer.id or obj.workspace_id in hr_admin_workspace_ids(viewer, self.context)
        )
        if not allowed:
            for field in LEAVE_PRIVATE_FIELDS:
                data[field] = None
        return data


def _short(day):
    """'Dec 5' on every platform (strftime's %-d is not portable)."""
    return f'{day:%b} {day.day}'


class PayrollRecordSerializer(serializers.ModelSerializer):
    # net_salary was writable with no link to gross_salary/deductions — a client
    # could save any net_salary regardless of the other two. Always derive it
    # server-side so the three figures can't drift apart.
    net_salary = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)

    class Meta:
        model = PayrollRecord
        fields = ('id', 'employee', 'month', 'gross_salary', 'deductions', 'net_salary', 'paid', 'paid_date')

    def create(self, validated_data):
        validated_data['net_salary'] = validated_data['gross_salary'] - validated_data.get('deductions', 0)
        return super().create(validated_data)

    def update(self, instance, validated_data):
        gross = validated_data.get('gross_salary', instance.gross_salary)
        deductions = validated_data.get('deductions', instance.deductions)
        validated_data['net_salary'] = gross - deductions
        return super().update(instance, validated_data)
