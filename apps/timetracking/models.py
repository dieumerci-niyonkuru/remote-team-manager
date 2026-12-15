from datetime import time

from django.conf import settings
from django.db import models
from django.utils import timezone


def default_categories():
    return ['Focus work', 'Meetings', 'Planning', 'Support', 'Learning']


def default_work_days():
    # Python weekday numbers: Monday is 0.
    return [0, 1, 2, 3, 4]


class TimeLog(models.Model):
    """One stretch of tracked time in a workspace.

    A running timer has is_running=True and no end yet; its duration is
    worked out from start_time until it is stopped. A person has at most
    one running timer (starting a new one stops the old one).
    """
    SOURCE_CHOICES = (
        ('timer', 'Timer'),
        ('manual', 'Added by hand'),
    )

    workspace = models.ForeignKey(
        'workspaces.Workspace', on_delete=models.CASCADE, related_name='time_logs',
        null=True, blank=True,
    )
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='time_logs')
    # Deleting a task or project keeps the time that was spent on it.
    task = models.ForeignKey(
        'projects.Task', on_delete=models.SET_NULL, related_name='time_logs', null=True, blank=True,
    )
    project = models.ForeignKey(
        'projects.Project', on_delete=models.SET_NULL, related_name='time_logs', null=True, blank=True,
    )
    description = models.TextField(blank=True)
    category = models.CharField(max_length=40, blank=True)
    billable = models.BooleanField(default=False)
    source = models.CharField(max_length=10, choices=SOURCE_CHOICES, default='timer')
    start_time = models.DateTimeField()
    end_time = models.DateTimeField(null=True, blank=True)
    duration = models.PositiveIntegerField(default=0)  # seconds, set when stopped
    is_running = models.BooleanField(default=False)
    # "Your timer has been running for 4h" is sent once per timer.
    long_alert_sent = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-start_time', '-id']
        indexes = [
            models.Index(fields=['workspace', 'user', 'start_time'], name='time_ws_user_start_idx'),
            models.Index(fields=['user', 'is_running'], name='time_user_running_idx'),
        ]

    def save(self, *args, **kwargs):
        # A task belongs to a project, and a project to a workspace: fill in
        # whatever the caller left out so every entry knows where it belongs.
        if self.task_id and not self.project_id:
            self.project_id = self.task.project_id
        if not self.workspace_id and self.project_id:
            self.workspace_id = self.project.workspace_id
        super().save(*args, **kwargs)

    def seconds(self, now=None):
        """Time tracked so far, counting a running timer up to now."""
        if self.is_running:
            return max(0, int(((now or timezone.now()) - self.start_time).total_seconds()))
        return int(self.duration or 0)

    def __str__(self):
        return f'{self.user} · {self.description or "time"} · {self.seconds()}s'


class TimeSettings(models.Model):
    """How one person wants the time tracker to work in one workspace."""
    workspace = models.ForeignKey('workspaces.Workspace', on_delete=models.CASCADE, related_name='time_settings')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='time_settings')

    daily_goal_minutes = models.PositiveIntegerField(default=8 * 60)
    weekly_goal_minutes = models.PositiveIntegerField(default=40 * 60)
    work_days = models.JSONField(default=default_work_days)
    work_start = models.TimeField(default=time(9, 0))
    work_end = models.TimeField(default=time(17, 0))
    timezone = models.CharField(max_length=64, default='UTC')
    categories = models.JSONField(default=default_categories)
    default_billable = models.BooleanField(default=False)
    # Teammates can see what you're working on right now. Admins can always
    # see your entries and totals.
    share_status = models.BooleanField(default=True)

    # Reminders (sent as notifications).
    remind_to_start = models.BooleanField(default=False)
    remind_long_timer = models.BooleanField(default=True)
    long_timer_minutes = models.PositiveIntegerField(default=4 * 60)
    remind_after_hours = models.BooleanField(default=True)
    notify_goal_reached = models.BooleanField(default=True)

    # The day each once-a-day reminder was last sent (in the person's time zone).
    last_start_reminder = models.DateField(null=True, blank=True)
    last_after_hours_reminder = models.DateField(null=True, blank=True)
    last_goal_notice = models.DateField(null=True, blank=True)

    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('workspace', 'user')

    def __str__(self):
        return f'Time settings for {self.user} in {self.workspace_id}'
