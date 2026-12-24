from django.utils import timezone
from rest_framework import serializers
from apps.accounts.serializers import UserSerializer
from config.serializer_mixins import ConcurrencySafeUpdateMixin
from .models import Project, Task, Subtask, Comment, Suggestion, Reaction, TaskFile, TaskActivity

class ProjectSerializer(ConcurrencySafeUpdateMixin, serializers.ModelSerializer):
    """A project, with what its card shows: how many tasks it has, how many
    are done or late, and the people working on it (whoever has tasks in it,
    most tasks first). Tasks in the Trash don't count."""
    PEOPLE_SHOWN = 8

    task_count = serializers.SerializerMethodField()
    done_count = serializers.SerializerMethodField()
    overdue_count = serializers.SerializerMethodField()
    people = serializers.SerializerMethodField()
    people_count = serializers.SerializerMethodField()

    class Meta:
        model = Project
        fields = '__all__'
        read_only_fields = ('created_by',)

    # The list prefetches each project's tasks with their assignees, so
    # these read memory, not the database.
    def _tasks(self, obj):
        if getattr(obj, '_card_tasks', None) is None:
            obj._card_tasks = list(obj.tasks.all()) if obj.pk else []
        return obj._card_tasks

    def _people(self, obj):
        if getattr(obj, '_card_people', None) is None:
            counts, users = {}, {}
            for t in self._tasks(obj):
                if t.assignee_id:
                    counts[t.assignee_id] = counts.get(t.assignee_id, 0) + 1
                    users[t.assignee_id] = t.assignee
            order = sorted(counts, key=lambda uid: (-counts[uid], (users[uid].first_name or '').lower(), uid))
            obj._card_people = [(users[uid], counts[uid]) for uid in order]
        return obj._card_people

    def get_task_count(self, obj):
        return len(self._tasks(obj))

    def get_done_count(self, obj):
        return sum(1 for t in self._tasks(obj) if t.status == 'done')

    def get_overdue_count(self, obj):
        now = timezone.now()
        return sum(1 for t in self._tasks(obj) if t.status != 'done' and t.due_date and t.due_date < now)

    def get_people(self, obj):
        """Names and pictures only: no email addresses or usernames."""
        request = self.context.get('request')
        shown = []
        for person, tasks in self._people(obj)[:self.PEOPLE_SHOWN]:
            avatar = None
            if getattr(person, 'avatar', None):
                avatar = request.build_absolute_uri(person.avatar.url) if request else person.avatar.url
            shown.append({'id': person.id, 'first_name': person.first_name, 'last_name': person.last_name,
                          'avatar_url': avatar, 'tasks': tasks})
        return shown

    def get_people_count(self, obj):
        return len(self._people(obj))

class TaskFileSerializer(serializers.ModelSerializer):
    class Meta:
        model = TaskFile
        fields = '__all__'

class TaskActivitySerializer(serializers.ModelSerializer):
    user_name = serializers.ReadOnlyField(source='user.full_name')
    class Meta:
        model = TaskActivity
        fields = '__all__'

class SubtaskSerializer(serializers.ModelSerializer):
    class Meta:
        model = Subtask
        fields = '__all__'
        read_only_fields = ('task',)

class CommentSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)
    class Meta:
        model = Comment
        fields = '__all__'
        read_only_fields = ('task', 'user')

class SuggestionSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)
    class Meta:
        model = Suggestion
        fields = '__all__'
        read_only_fields = ('task', 'user')

class ReactionSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)
    class Meta:
        model = Reaction
        fields = ('id', 'user', 'emoji', 'created_at', 'task')
        read_only_fields = ('task', 'user')

class TaskSerializer(ConcurrencySafeUpdateMixin, serializers.ModelSerializer):
    assignee_name = serializers.ReadOnlyField(source='assignee.full_name')
    # So the task list can say which project a task is in, by name.
    project_name = serializers.ReadOnlyField(source='project.name')
    # So lists and calendars can show the picture of who is working on it.
    assignee_avatar_url = serializers.SerializerMethodField()
    activities = TaskActivitySerializer(many=True, read_only=True)
    subtasks = SubtaskSerializer(many=True, read_only=True)
    comments = CommentSerializer(many=True, read_only=True)
    files = TaskFileSerializer(many=True, read_only=True)
    progress = serializers.SerializerMethodField()

    class Meta:
        model = Task
        fields = '__all__'
        read_only_fields = ('created_by',)

    def get_assignee_avatar_url(self, obj):
        person = obj.assignee
        if not person or not getattr(person, 'avatar', None):
            return None
        request = self.context.get('request')
        return request.build_absolute_uri(person.avatar.url) if request else person.avatar.url

    def get_progress(self, obj):
        total = obj.subtasks.count()
        if total == 0: return 0
        done = obj.subtasks.filter(is_completed=True).count()
        return int((done / total) * 100)
