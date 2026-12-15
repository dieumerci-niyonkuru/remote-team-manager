"""Game Room API — /api/games/.

Five short games everyone in a workspace can play. Scores go on a workspace
leaderboard (this week, this month, all time; each person's best counts).
The browser runs the games and sends what happened (moves and seconds,
rounds, accuracy); the score itself is worked out here so it's the same
for everyone, and numbers no person could reach are refused.
"""
from datetime import timedelta

from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from django.db.models import Max, Min, Q
from django.utils import timezone
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.response import Response

from apps.notifications.models import Notification, create_and_push_notification
from apps.workspaces.models import WorkspaceMember
from .models import GAMES, GamePlayer, GameRoom, GameScore, score_text

ADMIN_ROLES = ('owner', 'manager')
PERIODS = ('week', 'month', 'all')
TURNED_OFF = 'The Game Room is turned off in this workspace.'
TOP_SPOT_QUIET_HOURS = 12


def _membership(workspace_id, user):
    try:
        wid = int(workspace_id)
    except (TypeError, ValueError):
        raise ValidationError({'workspace': 'Choose a workspace.'})
    membership = WorkspaceMember.objects.filter(workspace_id=wid, user=user).first()
    if not membership:
        raise NotFound('Workspace not found.')
    return membership


def _room(workspace_id):
    room, _ = GameRoom.objects.get_or_create(workspace_id=workspace_id)
    return room


def _game(key):
    if key not in GAMES:
        raise ValidationError({'game': 'Unknown game.'})
    return key


def _higher(game):
    return GAMES[game]['better'] == 'higher'


def _beats(game, a, b):
    return a > b if _higher(game) else a < b


def period_start(period, now=None):
    now = now or timezone.now()
    day = now.replace(hour=0, minute=0, second=0, microsecond=0)
    if period == 'week':
        return day - timedelta(days=day.weekday())  # Monday
    if period == 'month':
        return day.replace(day=1)
    return None


def _int(detail, key, low, high, what):
    try:
        value = int(detail.get(key))
    except (TypeError, ValueError):
        raise ValidationError({'detail': f'The game didn’t send {what}.'})
    if not low <= value <= high:
        raise ValidationError({'detail': f'That {what} isn’t possible in this game.'})
    return value


def compute_score(game, detail):
    """(score, cleaned detail) from what the browser reports."""
    if not isinstance(detail, dict):
        raise ValidationError({'detail': 'The game didn’t send its result.'})
    if game == 'memory':
        moves = _int(detail, 'moves', 8, 500, 'number of moves')
        seconds = _int(detail, 'seconds', 4, 3600, 'time')
        return max(50, 1000 - (moves - 8) * 20 - seconds * 4), {'moves': moves, 'seconds': seconds}
    if game == 'math':
        correct = _int(detail, 'correct', 0, 150, 'number of answers')
        wrong = _int(detail, 'wrong', 0, 300, 'number of mistakes')
        return correct, {'correct': correct, 'wrong': wrong}
    if game == 'words':
        correct = _int(detail, 'correct', 0, 80, 'number of words')
        skipped = _int(detail, 'skipped', 0, 300, 'number of skips')
        return correct, {'correct': correct, 'skipped': skipped}
    if game == 'reaction':
        rounds = detail.get('rounds')
        if not isinstance(rounds, list) or len(rounds) != 5:
            raise ValidationError({'detail': 'Reaction Time needs all five rounds.'})
        try:
            rounds = [int(r) for r in rounds]
        except (TypeError, ValueError):
            raise ValidationError({'detail': 'Reaction Time needs all five rounds.'})
        if any(not 80 <= r <= 5000 for r in rounds):
            raise ValidationError({'detail': 'That reaction time isn’t possible in this game.'})
        average = round(sum(rounds) / len(rounds))
        if average < 100:
            raise ValidationError({'detail': 'That’s faster than people can react. Try again.'})
        return average, {'rounds': rounds, 'avg_ms': average, 'best_ms': min(rounds)}
    if game == 'typing':
        wpm = _int(detail, 'wpm', 0, 250, 'typing speed')
        accuracy = _int(detail, 'accuracy', 0, 100, 'accuracy')
        chars = _int(detail, 'chars', 0, 5000, 'number of characters')
        return wpm, {'wpm': wpm, 'accuracy': accuracy, 'chars': chars}
    raise ValidationError({'game': 'Unknown game.'})


def _avatar(user, request):
    if not getattr(user, 'avatar', None):
        return None
    return request.build_absolute_uri(user.avatar.url) if request else user.avatar.url


def _entry(score, request, rank=None):
    data = {
        'id': score.id, 'game': score.game, 'score': score.score, 'score_text': score_text(score.game, score.score),
        'detail': score.detail, 'created_at': score.created_at,
        'user_id': score.user_id, 'user_name': score.user.full_name, 'user_avatar_url': _avatar(score.user, request),
        'is_me': score.user_id == request.user.id,
    }
    if rank is not None:
        data['rank'] = rank
    return data


def leaderboard(workspace_id, game, period):
    """Each current member's best score in the period, best first. Ties go
    to whoever got there first."""
    members = WorkspaceMember.objects.filter(workspace_id=workspace_id).values('user_id')
    qs = GameScore.objects.filter(workspace_id=workspace_id, game=game, user_id__in=members)
    since = period_start(period)
    if since:
        qs = qs.filter(created_at__gte=since)
    best = dict(qs.values_list('user_id').annotate(best=Max('score') if _higher(game) else Min('score')))
    if not best:
        return []
    match = Q()
    for user_id, value in best.items():
        match |= Q(user_id=user_id, score=value)
    first = {}
    for row in qs.filter(match).select_related('user').order_by('created_at', 'id'):
        first.setdefault(row.user_id, row)
    sign = -1 if _higher(game) else 1
    return sorted(first.values(), key=lambda r: (sign * r.score, r.created_at, r.id))


def _broadcast(workspace_id, kind, user_id=None, game=None):
    try:
        layer = get_channel_layer()
        if layer is not None:
            async_to_sync(layer.group_send)(
                f'games_{workspace_id}', {'type': 'games_update', 'kind': kind, 'user_id': user_id, 'game': game},
            )
    except Exception:  # live updates are a nicety; the score is saved either way
        pass


def _tell_previous_leader(previous, winner, game, score, workspace_id):
    """Someone took first place this week: tell the person who had it, at
    most once every few hours per game, unless they turned this off."""
    if GamePlayer.objects.filter(workspace_id=workspace_id, user=previous.user, notify_top_spot=False).exists():
        return
    link = f'/games?game={game}&ws={workspace_id}'
    recent = timezone.now() - timedelta(hours=TOP_SPOT_QUIET_HOURS)
    if Notification.objects.filter(recipient=previous.user, category='game', deep_link=link, timestamp__gte=recent).exists():
        return
    name = GAMES[game]['name']
    create_and_push_notification(
        recipient=previous.user, actor=winner,
        verb=f'took first place in {name}',
        description=f'{winner.full_name} scored {score_text(game, score)} this week. '
                    f'Your best this week is {score_text(game, previous.score)}. Want it back?',
        category='game', deep_link=link,
    )


class GameRoomViewSet(viewsets.ViewSet):
    permission_classes = [permissions.IsAuthenticated]

    @action(detail=False, methods=['get'])
    def summary(self, request):
        membership = _membership(request.query_params.get('workspace'), request.user)
        wid = membership.workspace_id
        room = _room(wid)
        player = GamePlayer.objects.filter(workspace_id=wid, user=request.user).first()
        body = {
            'enabled': room.enabled,
            'can_manage': membership.role in ADMIN_ROLES,
            'prefs': {'notify_top_spot': player.notify_top_spot if player else True},
            'week_start': period_start('week'),
            'games': [],
            'recent': [],
        }
        if not room.enabled:
            return Response({'data': body})
        week_start = period_start('week')
        for key, meta in GAMES.items():
            week = leaderboard(wid, key, 'week')
            mine = GameScore.objects.filter(workspace_id=wid, game=key, user=request.user)
            best = mine.aggregate(best=Max('score') if _higher(key) else Min('score'))['best']
            body['games'].append({
                'key': key, 'name': meta['name'], 'better': meta['better'], 'unit': meta['unit'],
                'leader': _entry(week[0], request, rank=1) if week else None,
                'players_this_week': len(week),
                'plays_this_week': GameScore.objects.filter(workspace_id=wid, game=key, created_at__gte=week_start).count(),
                'my_best': best,
                'my_best_text': score_text(key, best) if best is not None else None,
                'my_plays': mine.count(),
                'my_week_rank': next((i + 1 for i, e in enumerate(week) if e.user_id == request.user.id), None),
            })
        members = WorkspaceMember.objects.filter(workspace_id=wid).values('user_id')
        recent = GameScore.objects.filter(workspace_id=wid, user_id__in=members).select_related('user')[:12]
        body['recent'] = [_entry(s, request) for s in recent]
        return Response({'data': body})

    @action(detail=False, methods=['get'], url_path='leaderboard')
    def board(self, request):
        membership = _membership(request.query_params.get('workspace'), request.user)
        if not _room(membership.workspace_id).enabled:
            raise PermissionDenied(TURNED_OFF)
        game = _game(request.query_params.get('game'))
        period = request.query_params.get('period') or 'week'
        if period not in PERIODS:
            raise ValidationError({'period': 'Choose this week, this month or all time.'})
        rows = leaderboard(membership.workspace_id, game, period)
        entries = [_entry(r, request, rank=i + 1) for i, r in enumerate(rows)]
        me = next((e for e in entries if e['is_me']), None)
        return Response({'data': {
            'game': game, 'period': period, 'since': period_start(period),
            'entries': entries[:20], 'me': me, 'players': len(entries),
        }})

    @action(detail=False, methods=['post'])
    def scores(self, request):
        membership = _membership(request.data.get('workspace'), request.user)
        wid = membership.workspace_id
        if not _room(wid).enabled:
            raise PermissionDenied(TURNED_OFF)
        game = _game(request.data.get('game'))
        score, detail = compute_score(game, request.data.get('detail'))

        before = leaderboard(wid, game, 'week')
        mine = GameScore.objects.filter(workspace_id=wid, game=game, user=request.user)
        previous_best = mine.aggregate(best=Max('score') if _higher(game) else Min('score'))['best']
        saved = GameScore.objects.create(workspace_id=wid, user=request.user, game=game, score=score, detail=detail)
        after = leaderboard(wid, game, 'week')
        rank = next((i + 1 for i, e in enumerate(after) if e.user_id == request.user.id), None)

        leader = before[0] if before else None
        if rank == 1 and leader and leader.user_id != request.user.id and _beats(game, score, leader.score):
            _tell_previous_leader(leader, request.user, game, score, wid)
        _broadcast(wid, 'score', request.user.id, game)

        personal_best = previous_best is None or _beats(game, score, previous_best)
        if previous_best is None:
            message = 'Your first score is on the board.'
        elif personal_best:
            message = 'New personal best!'
        else:
            message = f'Saved. Your best is {score_text(game, previous_best)}.'
        return Response({'data': {
            'score': _entry(saved, request, rank=rank),
            'personal_best': personal_best and previous_best is not None,
            'first_time': previous_best is None,
            'previous_best': previous_best,
            'rank': rank, 'players': len(after),
        }, 'message': message}, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=['patch'], url_path='settings')
    def room_settings(self, request):
        membership = _membership(request.data.get('workspace'), request.user)
        if membership.role not in ADMIN_ROLES:
            raise PermissionDenied('Only owners and admins can turn the Game Room on or off.')
        enabled = request.data.get('enabled')
        if not isinstance(enabled, bool):
            raise ValidationError({'enabled': 'Say whether the Game Room is on or off.'})
        room = _room(membership.workspace_id)
        room.enabled = enabled
        room.save(update_fields=['enabled', 'updated_at'])
        _broadcast(membership.workspace_id, 'settings')
        return Response({'data': {'enabled': room.enabled}, 'message': (
            'The Game Room is on for everyone in this workspace.' if enabled
            else 'The Game Room is turned off for everyone in this workspace. Scores are kept.'
        )})

    @action(detail=False, methods=['patch'])
    def prefs(self, request):
        membership = _membership(request.data.get('workspace'), request.user)
        notify = request.data.get('notify_top_spot')
        if not isinstance(notify, bool):
            raise ValidationError({'notify_top_spot': 'Say yes or no.'})
        player, _ = GamePlayer.objects.get_or_create(workspace_id=membership.workspace_id, user=request.user)
        player.notify_top_spot = notify
        player.save(update_fields=['notify_top_spot'])
        return Response({'data': {'notify_top_spot': notify}, 'message': (
            'We’ll tell you when someone takes your first place.' if notify
            else 'You won’t be told when someone takes your first place.'
        )})
