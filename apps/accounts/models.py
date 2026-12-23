from apps.accounts.constants.roles import ROLES
from django.db import models
from django.contrib.auth.models import AbstractUser
from typing import Tuple

class User(AbstractUser):

    ROLE_CHOICES: Tuple[Tuple[str, str], ...] = (
        ('super_admin', 'Super Admin'),
        ('workspace_owner', 'Workspace Owner'),
        ('admin', 'Admin'),
        ('project_manager', 'Project Manager'),
        ('member', 'Member'),
        ('guest', 'Guest'),

        ('developer', 'Developer'),
        ('frontend', 'Frontend'),
        ('backend', 'Backend'),
        ('devops', 'DevOps'),
        ('designer', 'Designer'),
        ('qa', 'QA'),
        ('product', 'Product'),
        ('hr', 'HR'),
    )

    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default='guest')
    avatar = models.ImageField(upload_to='avatars/', null=True, blank=True)
    bio = models.TextField(blank=True, default='')
    # Shown on the card that opens over a person's name: a one-line headline
    # ("Product designer · Kigali"), where they are, and their time zone (an
    # IANA name such as "Africa/Kigali") for their local time.
    headline = models.CharField(max_length=120, blank=True, default='')
    location = models.CharField(max_length=120, blank=True, default='')
    timezone = models.CharField(max_length=64, blank=True, default='')
    phone = models.CharField(max_length=20, blank=True, default='')
    has_completed_onboarding = models.BooleanField(default=False)
    # Working hours, in their time zone above. People they work with see
    # them, and notifications can pause outside them (pause_outside_hours).
    # work_days holds ISO weekdays: '12345' is Monday to Friday.
    work_start = models.TimeField(null=True, blank=True)
    work_end = models.TimeField(null=True, blank=True)
    work_days = models.CharField(max_length=7, blank=True, default='12345')
    pause_outside_hours = models.BooleanField(default=False)
    # Kinds of notification they turned off (Notification.category values).
    notify_off = models.JSONField(default=list, blank=True)
    # Who a call may ring: anyone they share a workspace with, the same but
    # only during their working hours, or no one. A call that can't ring
    # them leaves a quiet notification with the link instead.
    CALLS_FROM_CHOICES = (
        ('everyone', 'Anyone in my workspaces'),
        ('working', 'Only during my working hours'),
        ('nobody', 'No one'),
    )
    calls_from = models.CharField(max_length=10, choices=CALLS_FROM_CHOICES, default='everyone')

    @property
    def full_name(self) -> str:
        return self.get_full_name() or self.username
