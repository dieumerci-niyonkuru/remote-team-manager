from rest_framework import serializers
from .models import Workspace, WorkspaceMember, ActivityFeed
from apps.accounts.serializers import UserSerializer

class WorkspaceMemberSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)
    # Online = a presence heartbeat in the last few minutes (see
    # apps.presence.models.Presence.is_online). Without this the Team page
    # and dashboard always showed everyone as offline.
    is_online = serializers.SerializerMethodField()
    # Active, away or offline, their status line, working hours and whether
    # their notifications are paused (apps.presence.models.public_presence).
    presence = serializers.SerializerMethodField()

    class Meta:
        model = WorkspaceMember
        fields = ('id', 'user', 'role', 'joined_at', 'is_online', 'presence', 'job_title', 'department', 'reports_to')

    def get_is_online(self, obj):
        try:
            return obj.user.presence.is_online()
        except Exception:  # no Presence row yet: never sent a heartbeat
            return False

    def get_presence(self, obj):
        from apps.presence.models import public_presence
        return public_presence(obj.user)

class ActivityFeedSerializer(serializers.ModelSerializer):
    actor_name = serializers.SerializerMethodField()
    class Meta:
        model = ActivityFeed
        fields = ('id', 'actor', 'actor_name', 'action', 'object_type', 'object_id', 'object_name', 'timestamp')

    def get_actor_name(self, obj):
        if obj.actor:
            return obj.actor.get_full_name() or obj.actor.username
        return 'Unknown'

TEAM_SIZES = ('1', '2-10', '11-50', '51-200', '200+')
MAX_LOGO = 5 * 1024 * 1024


class WorkspaceSerializer(serializers.ModelSerializer):
    members = WorkspaceMemberSerializer(source='workspacemember_set', many=True, read_only=True)
    member_count = serializers.SerializerMethodField()
    project_count = serializers.SerializerMethodField()
    task_count = serializers.SerializerMethodField()
    role = serializers.SerializerMethodField()
    logo = serializers.ImageField(write_only=True, required=False, allow_null=True)
    logo_url = serializers.SerializerMethodField()
    remove_logo = serializers.BooleanField(write_only=True, required=False)
    purposes = serializers.ListField(child=serializers.CharField(max_length=20), required=False, max_length=10)

    class Meta:
        model = Workspace
        fields = ('id', 'name', 'description', 'logo', 'logo_url', 'remove_logo', 'kind', 'team_size', 'industry',
                  'purposes', 'template', 'created_by', 'created_at', 'updated_at',
                  'members', 'member_count', 'project_count', 'task_count', 'role')
        read_only_fields = ('created_by',)
        extra_kwargs = {'name': {'error_messages': {'blank': 'Give the workspace a name.', 'required': 'Give the workspace a name.'}}}

    def get_logo_url(self, obj):
        if not obj.logo:
            return None
        request = self.context.get('request')
        return request.build_absolute_uri(obj.logo.url) if request else obj.logo.url

    def validate_name(self, value):
        value = (value or '').strip()
        if not value:
            raise serializers.ValidationError('Give the workspace a name.')
        return value

    def validate_logo(self, value):
        if value and value.size > MAX_LOGO:
            raise serializers.ValidationError('That picture is over 5 MB. Choose a smaller one.')
        return value

    def validate_team_size(self, value):
        if value and value not in TEAM_SIZES:
            raise serializers.ValidationError('Pick one of the team sizes.')
        return value

    def validate_purposes(self, value):
        from .templates import PURPOSES
        cleaned = []
        for p in value:
            if p not in PURPOSES:
                raise serializers.ValidationError(f'“{p}” isn’t one of the choices.')
            if p not in cleaned:
                cleaned.append(p)
        return cleaned

    def validate_template(self, value):
        from .templates import BY_ID
        if value and value not in BY_ID:
            raise serializers.ValidationError('That template doesn’t exist.')
        if self.instance is not None:
            return self.instance.template  # the starting point can't change later
        return value

    def update(self, instance, validated_data):
        remove = validated_data.pop('remove_logo', False)
        new_logo = validated_data.pop('logo', None)
        if (remove or new_logo) and instance.logo:
            instance.logo.delete(save=False)
        if new_logo:
            instance.logo = new_logo
        elif remove:
            instance.logo = None
        return super().update(instance, validated_data)

    def create(self, validated_data):
        validated_data.pop('remove_logo', None)
        return super().create(validated_data)

    def get_member_count(self, obj):
        return obj.workspacemember_set.count()

    def get_project_count(self, obj):
        try:
            return obj.projects.count()
        except Exception:
            return 0

    def get_task_count(self, obj):
        """Total tasks across every project in the workspace."""
        try:
            from apps.projects.models import Task
            return Task.objects.filter(project__workspace=obj).count()
        except Exception:
            return 0

    def get_role(self, obj):
        """The requesting user's role in this workspace, for permission-aware UI."""
        request = self.context.get('request')
        user = getattr(request, 'user', None)
        if not user or not user.is_authenticated:
            return None
        membership = obj.workspacemember_set.filter(user=user).first()
        return membership.role if membership else None
