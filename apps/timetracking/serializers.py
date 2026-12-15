from datetime import timedelta

from django.utils import timezone
from rest_framework import serializers

from .models import TimeLog, TimeSettings

MAX_ENTRY_SECONDS = 24 * 3600
MAX_CATEGORIES = 20


class TimeLogSerializer(serializers.ModelSerializer):
    """Time logged straight on a task (/api/tasks/<id>/timelogs/)."""
    class Meta:
        model = TimeLog
        fields = '__all__'
        # The task decides the project and workspace.
        read_only_fields = ('task', 'user', 'workspace', 'project', 'is_running', 'long_alert_sent', 'source')


def avatar_url(user, context):
    if not user or not getattr(user, 'avatar', None):
        return None
    request = context.get('request')
    return request.build_absolute_uri(user.avatar.url) if request else user.avatar.url


class TimeEntrySerializer(serializers.ModelSerializer):
    user_name = serializers.SerializerMethodField()
    user_avatar_url = serializers.SerializerMethodField()
    project_name = serializers.SerializerMethodField()
    task_title = serializers.SerializerMethodField()
    seconds = serializers.SerializerMethodField()

    class Meta:
        model = TimeLog
        fields = (
            'id', 'workspace', 'user', 'user_name', 'user_avatar_url',
            'project', 'project_name', 'task', 'task_title',
            'description', 'category', 'billable', 'source',
            'start_time', 'end_time', 'duration', 'seconds', 'is_running',
            'created_at', 'updated_at',
        )
        read_only_fields = ('user', 'source', 'is_running', 'created_at', 'updated_at')
        extra_kwargs = {
            'workspace': {'required': False},
            'start_time': {'required': False},
            'duration': {'required': False},
            'description': {'required': False, 'allow_blank': True},
        }

    def get_user_name(self, obj):
        return obj.user.full_name if obj.user_id else ''

    def get_user_avatar_url(self, obj):
        return avatar_url(obj.user, self.context)

    def get_project_name(self, obj):
        return obj.project.name if obj.project_id else None

    def get_task_title(self, obj):
        return obj.task.title if obj.task_id else None

    def get_seconds(self, obj):
        return obj.seconds()

    def validate_description(self, value):
        value = (value or '').strip()
        if len(value) > 500:
            raise serializers.ValidationError('Keep the description under 500 characters.')
        return value

    def validate_category(self, value):
        value = (value or '').strip()
        if len(value) > 40:
            raise serializers.ValidationError('Keep the category under 40 characters.')
        return value

    def validate(self, attrs):
        instance = self.instance
        if instance is not None:
            # An entry stays in its workspace.
            attrs.pop('workspace', None)
            workspace_id = instance.workspace_id
        else:
            workspace = attrs.get('workspace')
            if workspace is None:
                raise serializers.ValidationError({'workspace': 'Choose a workspace.'})
            workspace_id = workspace.id

        # The project and task must be in this workspace, and agree.
        project = attrs.get('project', instance.project if instance else None)
        task = attrs.get('task', instance.task if instance else None)
        if 'task' in attrs and task is not None:
            if task.project.workspace_id != workspace_id:
                raise serializers.ValidationError({'task': 'That task is in another workspace.'})
            if 'project' not in attrs or project is None:
                attrs['project'] = project = task.project
            elif task.project_id != project.id:
                raise serializers.ValidationError({'task': f'That task belongs to {task.project.name}, not {project.name}.'})
        if 'project' in attrs and project is not None:
            if project.workspace_id != workspace_id:
                raise serializers.ValidationError({'project': 'That project is in another workspace.'})
            if task is not None and 'task' not in attrs and task.project_id != project.id:
                # Moving to another project drops a task from the old one.
                attrs['task'] = None
        elif 'project' in attrs and project is None and task is not None and 'task' not in attrs:
            # No project means no task either.
            attrs['task'] = None

        if self.context.get('timer_start'):
            return attrs
        return self._validate_times(attrs)

    def _validate_times(self, attrs):
        now = timezone.now()
        instance = self.instance
        running = bool(instance and instance.is_running)

        if running:
            if 'end_time' in attrs or 'duration' in attrs:
                raise serializers.ValidationError({'end_time': 'Stop the timer first to change when it ended.'})
            start = attrs.get('start_time')
            if start and start > now:
                raise serializers.ValidationError({'start_time': "A running timer can't start in the future."})
            if start and (now - start).total_seconds() > MAX_ENTRY_SECONDS * 7:
                raise serializers.ValidationError({'start_time': "That's more than a week ago. Add it by hand instead."})
            return attrs

        start = attrs.get('start_time', instance.start_time if instance else None)
        if start is None:
            raise serializers.ValidationError({'start_time': 'When did you start?'})
        if 'end_time' in attrs and attrs['end_time'] is not None:
            end = attrs['end_time']
        elif 'duration' in attrs:
            end = start + timedelta(seconds=attrs['duration'])
        elif instance is not None and instance.end_time:
            end = instance.end_time
            if 'start_time' in attrs:
                # Moving the start keeps the length of the entry.
                end = start + timedelta(seconds=instance.duration)
        else:
            raise serializers.ValidationError({'end_time': 'Add when you finished, or how long it took.'})

        seconds = int((end - start).total_seconds())
        if seconds <= 0:
            raise serializers.ValidationError({'end_time': 'The end has to be after the start.'})
        if seconds > MAX_ENTRY_SECONDS:
            raise serializers.ValidationError({'end_time': "One entry can't be longer than 24 hours. Split it into days."})
        if end > now + timedelta(minutes=5):
            raise serializers.ValidationError({'end_time': "You can't add time that hasn't happened yet."})
        attrs['start_time'] = start
        attrs['end_time'] = end
        attrs['duration'] = seconds
        return attrs


class TimeSettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = TimeSettings
        fields = (
            'daily_goal_minutes', 'weekly_goal_minutes', 'work_days', 'work_start', 'work_end',
            'timezone', 'categories', 'default_billable', 'share_status',
            'remind_to_start', 'remind_long_timer', 'long_timer_minutes',
            'remind_after_hours', 'notify_goal_reached', 'updated_at',
        )
        read_only_fields = ('updated_at',)

    def validate_daily_goal_minutes(self, value):
        if value > 24 * 60:
            raise serializers.ValidationError('A day has 24 hours.')
        return value

    def validate_weekly_goal_minutes(self, value):
        if value > 7 * 24 * 60:
            raise serializers.ValidationError('A week has 168 hours.')
        return value

    def validate_long_timer_minutes(self, value):
        if not 15 <= value <= 24 * 60:
            raise serializers.ValidationError('Pick between 15 minutes and 24 hours.')
        return value

    def validate_work_days(self, value):
        if not isinstance(value, list) or any(not isinstance(d, int) or not 0 <= d <= 6 for d in value):
            raise serializers.ValidationError('Work days are numbers from 0 (Monday) to 6 (Sunday).')
        return sorted(set(value))

    def validate_timezone(self, value):
        from .reminders import ZoneInfo, ZoneInfoNotFoundError
        try:
            ZoneInfo(value)
        except (ZoneInfoNotFoundError, ValueError):
            raise serializers.ValidationError('Unknown time zone.')
        return value

    def validate_categories(self, value):
        if not isinstance(value, list):
            raise serializers.ValidationError('Categories are a list of names.')
        cleaned, seen = [], set()
        for item in value:
            name = str(item).strip()[:40]
            if name and name.lower() not in seen:
                seen.add(name.lower())
                cleaned.append(name)
        if len(cleaned) > MAX_CATEGORIES:
            raise serializers.ValidationError(f'Up to {MAX_CATEGORIES} categories.')
        return cleaned

    def validate(self, attrs):
        start = attrs.get('work_start', self.instance.work_start if self.instance else None)
        end = attrs.get('work_end', self.instance.work_end if self.instance else None)
        if start and end and end <= start:
            raise serializers.ValidationError({'work_end': 'The workday has to end after it starts.'})
        return attrs
