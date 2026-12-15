"""Work plans: a short stretch of time (1-4 weeks) and the list of things
the team will finish in it. Agile teams call these sprints; the app uses
plain words, so the choices below read the way the page shows them.
"""
from datetime import timedelta

from django.conf import settings
from django.db import models
from django.utils import timezone

from apps.workspaces.models import Workspace


class WorkPlan(models.Model):
    STATUS_CHOICES = (
        ('planning', 'Not started'),
        ('active', 'In progress'),
        ('review', 'Wrapping up'),
        ('completed', 'Finished'),
    )
    DURATION_CHOICES = (
        (7, '1 week'),
        (14, '2 weeks'),
        (21, '3 weeks'),
        (28, '4 weeks'),
    )

    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE, related_name='work_plans')
    name = models.CharField(max_length=200)
    goal = models.TextField(blank=True)
    duration_days = models.PositiveSmallIntegerField(choices=DURATION_CHOICES, default=14)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='planning')
    start_date = models.DateField(null=True, blank=True)
    end_date = models.DateField(null=True, blank=True)
    # SET_NULL: a plan belongs to the team, so it stays if its author leaves.
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='created_work_plans',
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return self.name

    def save(self, *args, **kwargs):
        # Starting a plan fixes its dates: from today, for its length.
        if self.status != 'planning' and self.start_date is None:
            self.start_date = timezone.localdate()
            self.end_date = self.start_date + timedelta(days=self.duration_days or 14)
            update_fields = kwargs.get('update_fields')
            if update_fields is not None:
                kwargs['update_fields'] = list(set(update_fields) | {'start_date', 'end_date'})
        super().save(*args, **kwargs)


class WorkPlanItem(models.Model):
    KIND_CHOICES = (
        ('feature', 'Feature'),
        ('bug_fix', 'Bug fix'),
        ('task', 'Task'),
        ('research', 'Research'),
        ('upkeep', 'Upkeep'),
    )
    SIZE_CHOICES = (
        ('small', 'Small'),
        ('medium', 'Medium'),
        ('large', 'Large'),
    )
    STATUS_CHOICES = (
        ('later', 'Later'),
        ('todo', 'To do'),
        ('in_progress', 'In progress'),
        ('review', 'In review'),
        ('done', 'Done'),
    )

    plan = models.ForeignKey(WorkPlan, on_delete=models.CASCADE, related_name='items')
    title = models.CharField(max_length=200)
    kind = models.CharField(max_length=20, choices=KIND_CHOICES, default='task')
    size = models.CharField(max_length=10, choices=SIZE_CHOICES, default='medium')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='todo')
    assignee = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='work_plan_items',
    )
    position = models.PositiveIntegerField(default=0)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='+',
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['position', 'created_at']

    def __str__(self):
        return self.title
