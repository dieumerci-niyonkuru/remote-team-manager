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
    phone = models.CharField(max_length=20, blank=True, default='')
    has_completed_onboarding = models.BooleanField(default=False)

    @property
    def full_name(self) -> str:
        return self.get_full_name() or self.username
