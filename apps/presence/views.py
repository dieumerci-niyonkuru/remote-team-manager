"""Presence API — /api/presence/.

GET   online_users/   who's online, among the people you share a workspace with
POST  heartbeat/      "I'm still here" (the app sends it every minute)
GET   me/             your own status, away, paused notifications, working
                      hours and the kinds of notification you turned off
PATCH me/             change any of those (see apply_changes)
"""
from datetime import datetime, time as dt_time, timedelta
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from django.utils.dateparse import parse_datetime
from django.utils.timezone import is_naive, make_aware, now
from rest_framework import permissions, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from .models import (STATUS_ICONS, Presence, get_online_users_data, public_presence)

MAX_STATUS = 100
MAX_PAUSE = timedelta(days=31)
MAX_STATUS_LIFE = timedelta(days=366)
# Kinds of notification people may turn off. Invitations ('invite') and
# notices about their account ('system') always arrive.
SWITCHABLE = ('message', 'mention', 'task', 'project', 'comment', 'reaction', 'time_off', 'time', 'game', 'hiring', 'call')
CALLS_FROM = ('everyone', 'working', 'nobody')


class Refusal(Exception):
    pass


def broadcast_roster():
    """Tell open apps that someone's presence changed (each connection then
    keeps only the people it may see)."""
    try:
        from asgiref.sync import async_to_sync
        from channels.layers import get_channel_layer
        layer = get_channel_layer()
        if layer:
            async_to_sync(layer.group_send)('presence_global', {'type': 'presence_update', 'users': get_online_users_data()})
    except Exception:
        pass


def _moment(value, what, longest):
    when = parse_datetime(str(value)) if value else None
    if when is None:
        raise Refusal(f'Choose when {what}.')
    if is_naive(when):
        when = make_aware(when)
    if when <= now():
        raise Refusal(f'Choose a time in the future for when {what}.')
    if when - now() > longest:
        raise Refusal(f'Choose a time within {longest.days} days for when {what}.')
    return when


def _clock(value):
    try:
        return datetime.strptime(str(value), '%H:%M').time()
    except (TypeError, ValueError):
        raise Refusal('Write times like 09:00 or 17:30.')


def _yes(value):
    return value in (True, 'true', 'True', '1', 1, 'on')


def apply_changes(presence, user, data):
    """Apply a PATCH to someone's presence and working hours. Raises Refusal
    with a sentence for the person when something can't be saved."""
    p_fields, u_fields = set(), set()

    if 'away' in data:
        presence.away = _yes(data.get('away'))
        p_fields.add('away')

    if 'status_text' in data:
        text = ' '.join(str(data.get('status_text') or '').split())
        if len(text) > MAX_STATUS:
            raise Refusal(f'Keep your status under {MAX_STATUS} characters.')
        icon = str(data.get('status_icon') or '')
        if icon and icon not in STATUS_ICONS:
            raise Refusal('Choose one of the status icons.')
        expires = data.get('status_expires_at')
        presence.custom_status = text
        presence.status_icon = icon if text else ''
        presence.status_expires_at = _moment(expires, 'your status clears', MAX_STATUS_LIFE) if (text and expires) else None
        p_fields |= {'custom_status', 'status_icon', 'status_expires_at'}

    if 'notifications_paused_until' in data:
        until = data.get('notifications_paused_until')
        presence.notifications_paused_until = _moment(until, 'notifications start again', MAX_PAUSE) if until else None
        p_fields.add('notifications_paused_until')

    work = data.get('work')
    if isinstance(work, dict):
        if 'start' in work or 'end' in work:
            if not work.get('start') and not work.get('end'):
                user.work_start = user.work_end = None
                user.pause_outside_hours = False
                u_fields |= {'work_start', 'work_end', 'pause_outside_hours'}
            else:
                start, end = _clock(work.get('start')), _clock(work.get('end'))
                if start == end:
                    raise Refusal('Your working hours need a different start and end.')
                user.work_start, user.work_end = start, end
                u_fields |= {'work_start', 'work_end'}
        if 'days' in work:
            days = ''.join(sorted(set(str(work.get('days') or '')) & set('1234567')))
            if not days:
                raise Refusal('Choose at least one working day.')
            user.work_days = days
            u_fields.add('work_days')
        if work.get('timezone'):
            zone = str(work['timezone'])
            try:
                ZoneInfo(zone)
            except (ZoneInfoNotFoundError, ValueError):
                raise Refusal('Choose a time zone from the list.')
            user.timezone = zone
            u_fields.add('timezone')
        if 'pause_outside_hours' in work:
            user.pause_outside_hours = _yes(work.get('pause_outside_hours')) and bool(user.work_start and user.work_end)
            u_fields.add('pause_outside_hours')

    if 'calls_from' in data:
        choice = str(data.get('calls_from') or '')
        if choice not in CALLS_FROM:
            raise Refusal('Choose who can ring you from the list.')
        user.calls_from = choice
        u_fields.add('calls_from')

    if 'notify_off' in data:
        off = data.get('notify_off') or []
        if not isinstance(off, list) or any(c not in SWITCHABLE for c in off):
            raise Refusal('That kind of notification can’t be turned off.')
        user.notify_off = sorted(set(off))
        u_fields.add('notify_off')

    if p_fields:
        presence.save(update_fields=sorted(p_fields))
    if u_fields:
        user.save(update_fields=sorted(u_fields))
    return bool(p_fields or u_fields)


def my_presence(presence):
    user = presence.user
    data = public_presence(user)
    data.update({
        'away': presence.away,
        'notify_off': list(user.notify_off or []),
        'calls_from': user.calls_from or 'everyone',
        'work': {
            'start': user.work_start.strftime('%H:%M') if user.work_start else None,
            'end': user.work_end.strftime('%H:%M') if user.work_end else None,
            'days': user.work_days or '12345',
            'timezone': user.timezone or '',
            'pause_outside_hours': user.pause_outside_hours,
        },
    })
    return data


class PresenceViewSet(viewsets.GenericViewSet):
    permission_classes = [permissions.IsAuthenticated]

    @action(detail=False, methods=['get'])
    def online_users(self, request):
        return Response({'data': get_online_users_data(for_user=request.user)})

    @action(detail=False, methods=['post'])
    def heartbeat(self, request):
        presence, _ = Presence.objects.get_or_create(user=request.user)
        presence.last_activity = now()
        if presence.status != 'online':
            presence.status = 'online'
        presence.save(update_fields=['last_activity', 'status'])
        return Response({'status': presence.effective_status()})

    @action(detail=False, methods=['get', 'patch'])
    def me(self, request):
        presence, _ = Presence.objects.select_related('user').get_or_create(user=request.user)
        if request.method == 'PATCH':
            try:
                changed = apply_changes(presence, request.user, request.data)
            except Refusal as why:
                return Response({'detail': str(why)}, status=400)
            if changed:
                broadcast_roster()
            presence.user = request.user
        return Response({'data': my_presence(presence)})
