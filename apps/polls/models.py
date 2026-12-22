"""Polls: quick team votes, shared with everyone in the workspace.

Everyone in the workspace sees a poll and can vote on it, guests included.
Who chose what is shown next to each option, unless the poll is anonymous:
then nobody sees who voted, not even the person who asked. A poll closes when
someone closes it or when its closing time passes.
"""
from django.conf import settings
from django.db import models
from django.utils import timezone


class Poll(models.Model):
    workspace = models.ForeignKey('workspaces.Workspace', on_delete=models.CASCADE, related_name='polls')
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='polls')
    question = models.CharField(max_length=200)
    details = models.TextField(blank=True, default='')
    anonymous = models.BooleanField(default=False)
    # More than one option may be chosen.
    multiple = models.BooleanField(default=False)
    # Counts stay hidden until the poll closes, so early votes don't sway later ones.
    hide_results = models.BooleanField(default=False)
    closes_at = models.DateTimeField(null=True, blank=True)
    closed_at = models.DateTimeField(null=True, blank=True)
    closed_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True,
                                  related_name='+')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at', '-id']
        indexes = [models.Index(fields=['workspace', 'created_at'], name='poll_ws_created_idx')]

    @property
    def is_closed(self):
        return bool(self.closed_at) or bool(self.closes_at and self.closes_at <= timezone.now())

    @property
    def ended_at(self):
        """When it closed: by hand, or at its closing time."""
        if self.closed_at:
            return self.closed_at
        return self.closes_at if self.is_closed else None

    def __str__(self):
        return self.question


class PollOption(models.Model):
    poll = models.ForeignKey(Poll, on_delete=models.CASCADE, related_name='options')
    text = models.CharField(max_length=120)
    position = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ['position', 'id']

    def __str__(self):
        return self.text


class PollVote(models.Model):
    poll = models.ForeignKey(Poll, on_delete=models.CASCADE, related_name='votes')
    option = models.ForeignKey(PollOption, on_delete=models.CASCADE, related_name='votes')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='poll_votes')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=['option', 'user'], name='poll_vote_once_per_option')]
        indexes = [models.Index(fields=['poll', 'user'], name='poll_vote_poll_user_idx')]
