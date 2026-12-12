from django.db import models
from django.conf import settings
from apps.workspaces.models import Workspace

class Objective(models.Model):
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE, related_name='objectives')
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

class KeyResult(models.Model):
    STATUS_CHOICES = [
        ('on_track', 'On Track'),
        ('at_risk', 'At Risk'),
        ('off_track', 'Off Track'),
    ]
    objective = models.ForeignKey(Objective, on_delete=models.CASCADE, related_name='key_results')
    title = models.CharField(max_length=255)
    target_value = models.FloatField(default=100)
    current_value = models.FloatField(default=0)
    unit = models.CharField(max_length=50, default='%')
    # Both were already sent by the frontend (OKR.jsx) on every create/update
    # and silently dropped — DRF ignores unknown keys instead of erroring, so
    # every key result's progress and status reverted to their defaults on
    # every page reload.
    progress = models.FloatField(default=0)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='on_track')
