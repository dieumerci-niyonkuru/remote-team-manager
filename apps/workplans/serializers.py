from rest_framework import serializers

from apps.workspaces.models import WorkspaceMember
from config.serializer_mixins import ConcurrencySafeUpdateMixin

from .models import WorkPlan, WorkPlanItem


def _person_name(user):
    if not user:
        return None
    return getattr(user, 'full_name', '') or user.email.split('@')[0]


def _check_assignee(assignee, workspace_id):
    if assignee and not WorkspaceMember.objects.filter(workspace_id=workspace_id, user=assignee).exists():
        raise serializers.ValidationError({'assignee': 'Pick someone who is in this workspace.'})


class WorkPlanItemSerializer(ConcurrencySafeUpdateMixin, serializers.ModelSerializer):
    assignee_name = serializers.SerializerMethodField()
    # Required when adding an item on its own; filled in by the parent when
    # items are sent along with a new plan.
    plan = serializers.PrimaryKeyRelatedField(queryset=WorkPlan.objects.all(), required=False)

    class Meta:
        model = WorkPlanItem
        fields = ('id', 'plan', 'title', 'kind', 'size', 'status', 'assignee', 'assignee_name',
                  'position', 'created_at', 'updated_at')
        read_only_fields = ('position', 'created_at', 'updated_at')

    def get_assignee_name(self, obj):
        return _person_name(obj.assignee)

    def validate_title(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError('Say what needs doing.')
        return value

    def validate(self, attrs):
        if self.instance is not None:
            attrs.pop('plan', None)  # items can't move between plans
            if 'assignee' in attrs:
                _check_assignee(attrs['assignee'], self.instance.plan.workspace_id)
        elif attrs.get('plan') is not None:
            _check_assignee(attrs.get('assignee'), attrs['plan'].workspace_id)
        return attrs


class WorkPlanSerializer(ConcurrencySafeUpdateMixin, serializers.ModelSerializer):
    items = WorkPlanItemSerializer(many=True, required=False)
    created_by_name = serializers.SerializerMethodField()

    class Meta:
        model = WorkPlan
        fields = ('id', 'workspace', 'name', 'goal', 'duration_days', 'status', 'start_date', 'end_date',
                  'created_by', 'created_by_name', 'created_at', 'updated_at', 'items')
        read_only_fields = ('created_by', 'created_at', 'updated_at')

    def get_created_by_name(self, obj):
        return _person_name(obj.created_by)

    def validate_name(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError('Give the plan a name.')
        return value

    def validate(self, attrs):
        if self.instance is None:
            for item in attrs.get('items') or []:
                _check_assignee(item.get('assignee'), attrs['workspace'].id)
        else:
            attrs.pop('workspace', None)  # plans stay in their workspace
        return attrs

    def create(self, validated_data):
        # Items can come with a new plan (used when moving plans that were
        # saved in a browser before plans were shared).
        items = validated_data.pop('items', [])
        plan = WorkPlan.objects.create(**validated_data)
        creator = validated_data.get('created_by')
        WorkPlanItem.objects.bulk_create([
            WorkPlanItem(plan=plan, position=i, created_by=creator,
                         **{k: v for k, v in item.items() if k != 'plan'})
            for i, item in enumerate(items)
        ])
        return plan

    def update(self, instance, validated_data):
        validated_data.pop('items', None)  # items are changed through their own endpoint
        return super().update(instance, validated_data)
