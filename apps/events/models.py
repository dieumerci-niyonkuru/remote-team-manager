from django.db import models
from django.conf import settings
from apps.workspaces.models import Workspace

EVENT_TYPE_CHOICES = [
    ('meeting', 'Meeting'),
    ('standup', 'Standup'),
    ('deadline', 'Deadline'),
    ('reminder', 'Reminder'),
]

class CalendarEvent(models.Model):
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE, related_name='calendar_events')
    title = models.CharField(max_length=255)
    date = models.DateField()
    start_time = models.TimeField(null=True, blank=True)
    end_time = models.TimeField(null=True, blank=True)
    type = models.CharField(max_length=20, choices=EVENT_TYPE_CHOICES, default='meeting')
    color = models.CharField(max_length=20, default='#1976D2')
    location = models.CharField(max_length=255, blank=True, default='')
    description = models.TextField(blank=True, default='')
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['date', 'start_time']
