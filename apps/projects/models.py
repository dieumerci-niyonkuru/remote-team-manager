from django.db import models
from django.conf import settings
from apps.workspaces.models import Workspace


# Deleting a project or a task moves it to the Trash for 30 days (apps/trash).
# `objects` leaves out what's in the Trash, so every list, count and search
# stops showing it at once; `everything` still sees it.
class LiveProjectManager(models.Manager):
    def get_queryset(self):
        return super().get_queryset().filter(trashed_at__isnull=True)


class LiveTaskManager(models.Manager):
    """Tasks not in the Trash, whose project isn't in the Trash either."""
    def get_queryset(self):
        return super().get_queryset().filter(trashed_at__isnull=True, project__trashed_at__isnull=True)


class Project(models.Model):
    name = models.CharField(max_length=100)
    description = models.TextField(blank=True)
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE, related_name='projects')
    status = models.CharField(max_length=20, default='active') # active, completed, on_hold
    project_type = models.CharField(max_length=100, default='Software Development')
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    trashed_at = models.DateTimeField(null=True, blank=True, db_index=True)
    trashed_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name='+')

    objects = LiveProjectManager()
    everything = models.Manager()

class Task(models.Model):
    STATUS_CHOICES = (
        ('todo', 'To Do'),
        ('in_progress', 'In Progress'),
        ('review', 'Review'),
        ('done', 'Done'),
    )
    PRIORITY_CHOICES = (
        ('low', 'Low'),
        ('medium', 'Medium'),
        ('high', 'High'),
        ('urgent', 'Urgent'),
    )
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name='tasks')
    assignee = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='todo')
    priority = models.CharField(max_length=10, choices=PRIORITY_CHOICES, default='medium')
    due_date = models.DateTimeField(null=True, blank=True)
    estimated_minutes = models.PositiveIntegerField(null=True, blank=True, help_text="Estimated time in minutes")
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='created_tasks')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    trashed_at = models.DateTimeField(null=True, blank=True, db_index=True)
    trashed_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name='+')

    objects = LiveTaskManager()
    everything = models.Manager()

    @property
    def progress(self):
        total = self.subtasks.count()
        if total == 0: return 0
        done = self.subtasks.filter(is_completed=True).count()
        return int((done / total) * 100)

class Subtask(models.Model):
    task = models.ForeignKey('projects.Task', on_delete=models.CASCADE, related_name='subtasks')
    title = models.CharField(max_length=200)
    is_completed = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

class Comment(models.Model):
    task = models.ForeignKey('projects.Task', on_delete=models.CASCADE, related_name='comments')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    content = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

class Suggestion(models.Model):
    task = models.ForeignKey('projects.Task', on_delete=models.CASCADE, related_name='suggestions')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    content = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

class Reaction(models.Model):
    EMOJI_CHOICES = [
        ('👍', '👍'), ('❤️', '❤️'), ('🎉', '🎉'), ('😄', '😄'), ('😢', '😢'), ('😮', '😮'),
    ]
    task = models.ForeignKey('projects.Task', on_delete=models.CASCADE, related_name='reactions', null=True, blank=True)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    emoji = models.CharField(max_length=10, choices=EMOJI_CHOICES)
    created_at = models.DateTimeField(auto_now_add=True)

class TaskFile(models.Model):
    task = models.ForeignKey('projects.Task', on_delete=models.CASCADE, related_name='files')
    uploaded_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    file = models.FileField(upload_to='task_files/')
    filename = models.CharField(max_length=255)
    version = models.IntegerField(default=1)
    uploaded_at = models.DateTimeField(auto_now_add=True)

class ProjectFile(models.Model):
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name='files')
    uploaded_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    file = models.FileField(upload_to='project_files/')
    filename = models.CharField(max_length=255)
    version = models.IntegerField(default=1)
    uploaded_at = models.DateTimeField(auto_now_add=True)

class TaskDependency(models.Model):
    """Task A is BLOCKED BY Task B (predecessor)"""
    task = models.ForeignKey(Task, on_delete=models.CASCADE, related_name='dependencies')
    depends_on = models.ForeignKey(Task, on_delete=models.CASCADE, related_name='dependents')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('task', 'depends_on')

    def __str__(self):
        return f"{self.task.title} ← blocked by → {self.depends_on.title}"

class TaskActivity(models.Model):
    task = models.ForeignKey(Task, on_delete=models.CASCADE, related_name='activities')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    verb = models.CharField(max_length=255)  # e.g., 'moved', 'assigned', 'commented'
    description = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
