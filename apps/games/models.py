from django.conf import settings
from django.db import models

# The five games. `better` says which way a score is good: Reaction Time
# is measured in milliseconds, so lower wins there.
GAMES = {
    'memory': {'name': 'Memory Match', 'better': 'higher', 'unit': 'pts'},
    'math': {'name': 'Quick Math', 'better': 'higher', 'unit': 'correct'},
    'words': {'name': 'Word Scramble', 'better': 'higher', 'unit': 'words'},
    'reaction': {'name': 'Reaction Time', 'better': 'lower', 'unit': 'ms'},
    'typing': {'name': 'Typing Sprint', 'better': 'higher', 'unit': 'WPM'},
}
GAME_CHOICES = [(key, meta['name']) for key, meta in GAMES.items()]


def score_text(game, score):
    unit = GAMES[game]['unit']
    if unit == 'correct':
        return f'{score} correct'
    if unit == 'words':
        return f'{score} word' + ('' if score == 1 else 's')
    return f'{score} {unit}'


class GameRoom(models.Model):
    """Workspace settings for the Game Room. Owners and admins can turn it off."""
    workspace = models.OneToOneField('workspaces.Workspace', on_delete=models.CASCADE, related_name='game_room')
    enabled = models.BooleanField(default=True)
    updated_at = models.DateTimeField(auto_now=True)


class GamePlayer(models.Model):
    """One person's Game Room preferences in a workspace."""
    workspace = models.ForeignKey('workspaces.Workspace', on_delete=models.CASCADE, related_name='game_players')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='game_players')
    notify_top_spot = models.BooleanField(default=True)

    class Meta:
        unique_together = ('workspace', 'user')


class GameScore(models.Model):
    workspace = models.ForeignKey('workspaces.Workspace', on_delete=models.CASCADE, related_name='game_scores')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='game_scores')
    game = models.CharField(max_length=20, choices=GAME_CHOICES)
    score = models.IntegerField()
    # What the score is made of (moves and seconds, rounds, accuracy...).
    detail = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [models.Index(fields=['workspace', 'game', 'created_at'], name='game_ws_game_created_idx')]

    def __str__(self):
        return f'{self.user} · {GAMES[self.game]["name"]} · {score_text(self.game, self.score)}'
