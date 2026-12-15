from django.contrib.auth import get_user_model
from rest_framework import serializers
from .models import EmployeeProfile, JobPosting, PayrollRecord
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

    class Meta:
        model = JobPosting
        fields = (
            'id', 'workspace', 'title', 'department', 'job_type', 'description', 'requirements',
            'skills', 'location', 'salary_min', 'salary_max', 'apply_url',
            'posted_by', 'posted_by_name', 'posted_at', 'deadline', 'is_active',
        )
        read_only_fields = ('posted_by', 'posted_at')

    def get_posted_by_name(self, obj):
        return obj.posted_by.full_name if obj.posted_by else None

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
