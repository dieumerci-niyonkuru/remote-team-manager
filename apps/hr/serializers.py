from django.contrib.auth import get_user_model
from rest_framework import serializers
from .models import EmployeeProfile, JobPosting, PayrollRecord
from apps.accounts.serializers import UserSerializer

User = get_user_model()

class EmployeeProfileSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)
    # Creating a profile links an existing account (e.g. a workspace member);
    # it does not create a new user. Writes go through user_id, reads through user.
    user_id = serializers.PrimaryKeyRelatedField(queryset=User.objects.all(), source='user', write_only=True)
    class Meta:
        model = EmployeeProfile
        fields = ('id', 'user', 'user_id', 'workspace', 'employee_id', 'department', 'position', 'salary', 'hire_date', 'phone', 'address')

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
