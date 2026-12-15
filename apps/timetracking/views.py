"""Time tracker API — /api/time-entries/.

Everyone tracks their own time in a workspace (guests can't). You see and
change only your own entries; workspace owners and admins can also see
everyone's entries and totals. Teammates see what you're working on right
now unless you turn that off in your settings.
"""
import logging
from datetime import datetime, time, timedelta

from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from django.utils.dateparse import parse_date
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.response import Response

from apps.workspaces.models import WorkspaceMember
from .models import TimeLog, TimeSettings
from .reminders import (
    check_reminders_for, clipped_seconds, day_bounds, fmt_seconds, label, logs_overlapping, week_bounds, zone,
)
from .serializers import TimeEntrySerializer, TimeSettingsSerializer, avatar_url

logger = logging.getLogger(__name__)

ADMIN_ROLES = ('owner', 'manager')
# A timer stopped within a few seconds was an accidental click: not kept.
MIN_SAVED_SECONDS = 5
MAX_LIST = 1000
GUEST_MESSAGE = "Guests can't track time in this workspace."


def _membership(workspace_id, user):
    try:
        wid = int(workspace_id)
    except (TypeError, ValueError):
        raise ValidationError({'workspace': 'Choose a workspace.'})
    membership = WorkspaceMember.objects.filter(workspace_id=wid, user=user).first()
    if not membership:
        raise NotFound('Workspace not found.')
    return membership


def _require_tracker(membership):
    if membership.role == 'viewer':
        raise PermissionDenied(GUEST_MESSAGE)


def settings_for(user, workspace_id):
    row, _ = TimeSettings.objects.get_or_create(user=user, workspace_id=workspace_id)
    return row


def _broadcast(workspace_id, kind, user):
    """Tell everyone with the Time Tracker open that someone's time changed."""
    if not workspace_id:
        return
    try:
        layer = get_channel_layer()
        if layer is not None:
            async_to_sync(layer.group_send)(
                f'time_{workspace_id}', {'type': 'time_update', 'kind': kind, 'user_id': user.id},
            )
    except Exception:
        logger.warning('Could not send a live time update for workspace %s', workspace_id, exc_info=True)


def _stop(log, now):
    """Stop a running timer. Returns the saved entry, or None when it ran for
    less than a few seconds and was dropped."""
    seconds = max(0, int((now - log.start_time).total_seconds()))
    if seconds < MIN_SAVED_SECONDS:
        log.delete()
        return None
    log.end_time = now
    log.duration = seconds
    log.is_running = False
    log.save(update_fields=['end_time', 'duration', 'is_running', 'updated_at'])
    return log


def _day_start(value, tz):
    day = parse_date(value) if value else None
    if value and not day:
        raise ValidationError({'detail': 'Dates look like 2026-12-15.'})
    return datetime.combine(day, time.min, tzinfo=tz) if day else None


class TimeEntryViewSet(viewsets.ModelViewSet):
    serializer_class = TimeEntrySerializer
    permission_classes = [permissions.IsAuthenticated]
    http_method_names = ['get', 'post', 'patch', 'delete']

    def get_queryset(self):
        user = self.request.user
        admin_of = WorkspaceMember.objects.filter(user=user, role__in=ADMIN_ROLES).values('workspace_id')
        return (TimeLog.objects.filter(Q(user=user) | Q(workspace_id__in=admin_of))
                .select_related('user', 'project', 'task'))

    def _own(self, entry):
        if entry.user_id != self.request.user.id:
            raise PermissionDenied('You can only change your own time.')
        return entry

    # ── Entries ──────────────────────────────────────────────────────────

    def list(self, request):
        params = request.query_params
        membership = _membership(params.get('workspace'), request.user)
        wid = membership.workspace_id
        is_admin = membership.role in ADMIN_ROLES
        qs = self.get_queryset().filter(workspace_id=wid)

        who = params.get('user') or 'me'
        if who == 'me':
            qs = qs.filter(user=request.user)
        elif who == 'all':
            if not is_admin:
                raise PermissionDenied("Only workspace owners or admins can see everyone's time.")
        else:
            try:
                uid = int(who)
            except ValueError:
                raise ValidationError({'detail': 'Unknown person.'})
            if uid != request.user.id and not is_admin:
                raise PermissionDenied("Only workspace owners or admins can see other people's time.")
            qs = qs.filter(user_id=uid)

        tz = zone(settings_for(request.user, wid).timezone)
        start = _day_start(params.get('from'), tz)
        end = _day_start(params.get('to'), tz)
        if end:
            end += timedelta(days=1)  # "to" includes that whole day
        if not start and not end:
            start = timezone.now() - timedelta(days=30)
        qs = logs_overlapping(qs, start or datetime(2000, 1, 1, tzinfo=tz), end or timezone.now() + timedelta(days=1))

        if params.get('project'):
            qs = qs.filter(project_id=params['project'])
        q = (params.get('q') or '').strip()
        if q:
            qs = qs.filter(Q(description__icontains=q) | Q(task__title__icontains=q)
                           | Q(project__name__icontains=q) | Q(category__icontains=q))
        entries = list(qs.order_by('-start_time', '-id')[:MAX_LIST])
        return Response({'data': self.get_serializer(entries, many=True).data})

    def retrieve(self, request, pk=None):
        return Response({'data': self.get_serializer(self.get_object()).data})

    def create(self, request):
        """Add time by hand (start and end, or start and how long)."""
        membership = _membership(request.data.get('workspace'), request.user)
        _require_tracker(membership)
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        entry = serializer.save(user=request.user, source='manual', is_running=False)
        _broadcast(membership.workspace_id, 'added', request.user)
        check_reminders_for(request.user, membership.workspace_id)
        return Response({'data': self.get_serializer(entry).data, 'message': f'Added {fmt_seconds(entry.duration)}.'},
                        status=status.HTTP_201_CREATED)

    def partial_update(self, request, pk=None):
        entry = self._own(self.get_object())
        serializer = self.get_serializer(entry, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        entry = serializer.save()
        _broadcast(entry.workspace_id, 'updated', request.user)
        return Response({'data': self.get_serializer(entry).data, 'message': 'Saved.'})

    def destroy(self, request, pk=None):
        entry = self._own(self.get_object())
        wid = entry.workspace_id
        entry.delete()
        _broadcast(wid, 'deleted', request.user)
        return Response({'data': None, 'message': 'Entry deleted.'})

    # ── Timer ────────────────────────────────────────────────────────────

    @action(detail=False, methods=['get'])
    def current(self, request):
        """Your running timer, in any workspace (null when none)."""
        log = self.get_queryset().filter(user=request.user, is_running=True).first()
        return Response({'data': self.get_serializer(log).data if log else None})

    @action(detail=False, methods=['post'])
    def start(self, request):
        """Start a timer. A timer already running (anywhere) is stopped and kept."""
        membership = _membership(request.data.get('workspace'), request.user)
        _require_tracker(membership)
        prefs = settings_for(request.user, membership.workspace_id)
        serializer = self.get_serializer(
            data=request.data, context={**self.get_serializer_context(), 'timer_start': True},
        )
        serializer.is_valid(raise_exception=True)
        billable = serializer.validated_data['billable'] if 'billable' in request.data else prefs.default_billable
        now = timezone.now()
        stopped = []
        with transaction.atomic():
            for old in TimeLog.objects.select_for_update().filter(user=request.user, is_running=True):
                old_wid = old.workspace_id
                stopped.append((old_wid, _stop(old, now)))
            entry = serializer.save(
                user=request.user, start_time=now, end_time=None, duration=0,
                is_running=True, source='timer', billable=billable,
            )
        for old_wid, _ in stopped:
            if old_wid != membership.workspace_id:
                _broadcast(old_wid, 'stopped', request.user)
        _broadcast(membership.workspace_id, 'started', request.user)
        previous = next((log for _, log in stopped if log), None)
        message = 'Timer started.'
        if previous:
            what = label(previous)
            message += (f' Your other timer ("{what}") was stopped at {fmt_seconds(previous.duration)}.' if what
                        else f' Your other timer was stopped at {fmt_seconds(previous.duration)}.')
        return Response({'data': self.get_serializer(entry).data, 'message': message}, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=['post'])
    def stop(self, request):
        now = timezone.now()
        with transaction.atomic():
            log = (TimeLog.objects.select_for_update().select_related('project', 'task')
                   .filter(user=request.user, is_running=True).first())
            if not log:
                raise ValidationError({'detail': 'No timer is running.'})
            wid = log.workspace_id
            what = label(log)
            saved = _stop(log, now)
        _broadcast(wid, 'stopped', request.user)
        if saved is None:
            return Response({'data': None, 'message': 'Stopped. It ran for under 5 seconds, so nothing was saved.'})
        check_reminders_for(request.user, wid)
        return Response({'data': self.get_serializer(saved).data,
                         'message': f'Saved {fmt_seconds(saved.duration)} on "{what}".' if what
                         else f'Saved {fmt_seconds(saved.duration)}.'})

    # ── Totals, team, settings, reminders ────────────────────────────────

    @action(detail=False, methods=['get'])
    def summary(self, request):
        """Your today / this week totals and goals, in your own time zone."""
        membership = _membership(request.query_params.get('workspace'), request.user)
        wid = membership.workspace_id
        prefs = settings_for(request.user, wid)
        tz = zone(prefs.timezone)
        now = timezone.now()
        today = now.astimezone(tz).date()
        day0, day1 = day_bounds(today, tz)
        week0, week1 = week_bounds(today, tz)
        logs = list(logs_overlapping(TimeLog.objects.filter(user=request.user, workspace_id=wid), week0, week1))

        week = []
        monday = week0.date()
        for i in range(7):
            d0, d1 = day_bounds(monday + timedelta(days=i), tz)
            week.append({'date': (monday + timedelta(days=i)).isoformat(),
                         'seconds': sum(clipped_seconds(log, d0, d1, now) for log in logs)})
        return Response({'data': {
            'today': today.isoformat(),
            'today_seconds': sum(clipped_seconds(log, day0, day1, now) for log in logs),
            'week_seconds': sum(clipped_seconds(log, week0, week1, now) for log in logs),
            'billable_week_seconds': sum(clipped_seconds(log, week0, week1, now) for log in logs if log.billable),
            'daily_goal_seconds': prefs.daily_goal_minutes * 60,
            'weekly_goal_seconds': prefs.weekly_goal_minutes * 60,
            'week': week,
            'timezone': prefs.timezone,
            'can_track': membership.role != 'viewer',
            'is_admin': membership.role in ADMIN_ROLES,
        }})

    @action(detail=False, methods=['get'])
    def team(self, request):
        """Who's working on what right now, plus totals (admins see everyone's,
        others only their own)."""
        membership = _membership(request.query_params.get('workspace'), request.user)
        wid = membership.workspace_id
        is_admin = membership.role in ADMIN_ROLES
        tz = zone(settings_for(request.user, wid).timezone)
        now = timezone.now()
        today = now.astimezone(tz).date()
        day0, day1 = day_bounds(today, tz)
        week0, week1 = week_bounds(today, tz)

        members = (WorkspaceMember.objects.filter(workspace_id=wid).exclude(role='viewer')
                   .select_related('user').order_by('user__first_name', 'user__username'))
        shares = dict(TimeSettings.objects.filter(workspace_id=wid).values_list('user_id', 'share_status'))
        running = {log.user_id: log for log in TimeLog.objects.filter(workspace_id=wid, is_running=True)
                   .select_related('project', 'task')}
        week_logs = TimeLog.objects.filter(workspace_id=wid)
        if not is_admin:
            week_logs = week_logs.filter(user=request.user)
        totals = {}
        for log in logs_overlapping(week_logs, week0, week1):
            t = totals.setdefault(log.user_id, {'today': 0, 'week': 0})
            t['today'] += clipped_seconds(log, day0, day1, now)
            t['week'] += clipped_seconds(log, week0, week1, now)

        rows = []
        for m in members:
            user = m.user
            is_me = user.id == request.user.id
            log = running.get(user.id)
            visible = bool(log) and (is_me or is_admin or shares.get(user.id, True))
            see_totals = is_admin or is_me
            rows.append({
                'user_id': user.id,
                'name': user.full_name,
                'avatar_url': avatar_url(user, {'request': request}),
                'role': m.role,
                'is_me': is_me,
                'running': {
                    'id': log.id,
                    'description': log.description,
                    'project_name': log.project.name if log.project_id else None,
                    'task_title': log.task.title if log.task_id else None,
                    'category': log.category,
                    'start_time': log.start_time,
                } if visible else None,
                'today_seconds': totals.get(user.id, {}).get('today', 0) if see_totals else None,
                'week_seconds': totals.get(user.id, {}).get('week', 0) if see_totals else None,
            })
        rows.sort(key=lambda r: (r['running'] is None, not r['is_me'], r['name'].lower()))
        return Response({'data': {'members': rows, 'can_see_totals': is_admin}})

    @action(detail=False, methods=['get', 'patch'], url_path='settings')
    def my_settings(self, request):
        """Your own tracker settings for one workspace."""
        wid = request.query_params.get('workspace') or request.data.get('workspace')
        membership = _membership(wid, request.user)
        prefs = settings_for(request.user, membership.workspace_id)
        if request.method == 'PATCH':
            was_sharing = prefs.share_status
            serializer = TimeSettingsSerializer(prefs, data=request.data, partial=True)
            serializer.is_valid(raise_exception=True)
            prefs = serializer.save()
            if prefs.share_status != was_sharing:
                _broadcast(membership.workspace_id, 'settings', request.user)
            return Response({'data': TimeSettingsSerializer(prefs).data, 'message': 'Settings saved.'})
        return Response({'data': TimeSettingsSerializer(prefs).data})

    @action(detail=False, methods=['post'])
    def reminders(self, request):
        """Send any reminders that are due now (the app asks every few minutes)."""
        membership = _membership(request.data.get('workspace') or request.query_params.get('workspace'), request.user)
        return Response({'data': {'sent': check_reminders_for(request.user, membership.workspace_id)}})
