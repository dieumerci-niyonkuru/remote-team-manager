from django.db import models
from django.conf import settings
from apps.workspaces.models import Workspace

MEETING_TYPE_CHOICES = [
    ('standup', 'Standup'),
    ('planning', 'Planning'),
    ('retro', 'Retrospective'),
    ('brainstorm', 'Brainstorm'),
    ('1on1', '1:1'),
    ('allhands', 'All Hands'),
    ('other', 'Other'),
]

class MeetingNote(models.Model):
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE, related_name='meeting_notes')
    title = models.CharField(max_length=255)
    type = models.CharField(max_length=20, choices=MEETING_TYPE_CHOICES, default='other')
    date = models.DateField()
    content = models.TextField(blank=True, default='')
    attendees = models.JSONField(default=list, blank=True)
    action_items = models.JSONField(default=list, blank=True)
    starred = models.BooleanField(default=False)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-date', '-created_at']
