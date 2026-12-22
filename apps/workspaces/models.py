from django.db import models
from django.conf import settings

class Workspace(models.Model):
    KINDS = (
        ('company', 'Company'),
        ('startup', 'Startup'),
        ('school', 'School or class'),
        ('nonprofit', 'Nonprofit'),
        ('freelance', 'Freelancer or agency'),
        ('personal', 'Personal'),
        ('other', 'Something else'),
    )
    name = models.CharField(max_length=100)
    description = models.TextField(blank=True)
    # The workspace's picture: a logo, a team photo or a class picture.
    logo = models.ImageField(upload_to='workspace_logos/', null=True, blank=True)
    # Answers from the "new workspace" questions, used to suggest templates.
    kind = models.CharField(max_length=20, choices=KINDS, blank=True, default='')
    team_size = models.CharField(max_length=20, blank=True, default='')
    industry = models.CharField(max_length=80, blank=True, default='')
    purposes = models.JSONField(default=list, blank=True)
    template = models.CharField(max_length=40, blank=True, default='')
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='owned_workspaces')
    members = models.ManyToManyField(settings.AUTH_USER_MODEL, through='WorkspaceMember', through_fields=('workspace', 'user'), related_name='workspaces')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.name

class WorkspaceMember(models.Model):
    ROLE_CHOICES = (
        ('owner', 'Owner'),
        ('manager', 'Manager'),
        ('developer', 'Developer'),
        ('viewer', 'Viewer'),
    )
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default='viewer')
    joined_at = models.DateTimeField(auto_now_add=True)
    # Their place on the Team Structure page. reports_to is another member of
    # the same workspace (checked in the view, which also stops loops).
    job_title = models.CharField(max_length=120, blank=True, default='')
    department = models.CharField(max_length=80, blank=True, default='')
    reports_to = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name='+')

    class Meta:
        unique_together = ('workspace', 'user')

class ActivityFeed(models.Model):
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE, related_name='activity')
    actor = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    action = models.CharField(max_length=100) # e.g. created, updated, deleted
    object_type = models.CharField(max_length=100) # e.g. task, project, member
    object_id = models.IntegerField()
    object_name = models.CharField(max_length=255)
    timestamp = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-timestamp']
