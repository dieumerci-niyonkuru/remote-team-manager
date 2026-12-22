"""Surveys: several questions for the team, answered once per person.

Everyone in the workspace can answer; members (not guests) can ask. The
person who asked and workspace owners and managers see the results; the rest
of the team sees them too only when the survey shares them.

An anonymous survey keeps the answers apart from the people who gave them:
a SurveyParticipant row records that someone answered (so they can't answer
twice), and their SurveyResponse has no user and no time on it. Nobody in
RemoTeam can see who gave which answer, and anonymous answers can't be
changed once sent, because nothing links them back to the person.
"""
from django.conf import settings
from django.db import models
from django.utils import timezone


class Survey(models.Model):
    workspace = models.ForeignKey('workspaces.Workspace', on_delete=models.CASCADE, related_name='surveys')
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='surveys')
    title = models.CharField(max_length=150)
    description = models.TextField(blank=True, default='')
    anonymous = models.BooleanField(default=True)
    # Everyone in the workspace may see the results (after answering, or once closed).
    share_results = models.BooleanField(default=False)
    closes_at = models.DateTimeField(null=True, blank=True)
    closed_at = models.DateTimeField(null=True, blank=True)
    closed_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True,
                                  related_name='+')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at', '-id']
        indexes = [models.Index(fields=['workspace', 'created_at'], name='survey_ws_created_idx')]

    @property
    def is_closed(self):
        return bool(self.closed_at) or bool(self.closes_at and self.closes_at <= timezone.now())

    @property
    def ended_at(self):
        if self.closed_at:
            return self.closed_at
        return self.closes_at if self.is_closed else None

    def __str__(self):
        return self.title


class SurveyQuestion(models.Model):
    KINDS = (
        ('rating', 'Rating from 1 to 5'),
        ('scale', 'Scale from 0 to 10'),
        ('choice', 'One of several choices'),
        ('text', 'Written answer'),
    )
    survey = models.ForeignKey(Survey, on_delete=models.CASCADE, related_name='questions')
    position = models.PositiveSmallIntegerField(default=0)
    text = models.CharField(max_length=300)
    kind = models.CharField(max_length=10, choices=KINDS, default='rating')
    choices = models.JSONField(default=list, blank=True)
    required = models.BooleanField(default=True)

    class Meta:
        ordering = ['position', 'id']

    def __str__(self):
        return self.text


class SurveyParticipant(models.Model):
    """Who has answered. For an anonymous survey this is all that is known."""
    survey = models.ForeignKey(Survey, on_delete=models.CASCADE, related_name='participants')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='survey_participations')
    answered_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=['survey', 'user'], name='survey_answer_once')]


class SurveyResponse(models.Model):
    """One person's answers: {question id: value}. No user or time when anonymous."""
    survey = models.ForeignKey(Survey, on_delete=models.CASCADE, related_name='responses')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, null=True, blank=True,
                             related_name='survey_responses')
    answers = models.JSONField(default=dict)
    submitted_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=['survey', 'user'], name='survey_named_response_once',
                                               condition=models.Q(user__isnull=False))]
