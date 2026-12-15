"""Time tracker reminders, sent as normal notifications (bell + live toast).

check_reminders() is safe to call as often as you like: each reminder goes
out at most once per timer, or once per day in the person's own time zone,
and the "already sent" mark is claimed with a single UPDATE so two checks
running at the same moment can't both send. It runs from a Celery beat task
when a worker is running, and whenever someone has the app open (the top
bar asks every few minutes), so reminders work either way.

Only people who use the tracker get reminders: settings are created the
first time someone opens the Time Tracker or starts a timer.
"""
import logging
from datetime import datetime, time, timedelta
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from django.db.models import F, Q
from django.utils import timezone

from apps.notifications.models import create_and_push_notification
from .models import TimeLog, TimeSettings

logger = logging.getLogger(__name__)


def zone(name):
    try:
        return ZoneInfo(name or 'UTC')
    except (ZoneInfoNotFoundError, ValueError):
        return ZoneInfo('UTC')


def fmt_seconds(secs):
    """3725 -> "1h 2m", 2700 -> "45m", 7200 -> "2h", 30 -> "30s"."""
    secs = max(0, int(secs))
    h, m = secs // 3600, (secs % 3600) // 60
    if h and m:
        return f'{h}h {m}m'
    if h:
        return f'{h}h'
    if m:
        return f'{m}m'
    return f'{secs}s'


def day_bounds(day, tz):
    start = datetime.combine(day, time.min, tzinfo=tz)
    return start, start + timedelta(days=1)


def week_bounds(day, tz):
    monday = day - timedelta(days=day.weekday())
    start = datetime.combine(monday, time.min, tzinfo=tz)
    return start, start + timedelta(days=7)


def entry_end(log, now):
    if log.is_running:
        return now
    return log.end_time or (log.start_time + timedelta(seconds=log.duration or 0))


def logs_overlapping(qs, start, end):
    """Entries that overlap [start, end), running timers included."""
    return qs.filter(start_time__lt=end).filter(
        Q(is_running=True) | Q(end_time__gt=start) | Q(end_time__isnull=True, start_time__gte=start)
    )


def clipped_seconds(log, start, end, now):
    s = max(log.start_time, start)
    e = min(entry_end(log, now), end)
    return max(0, int((e - s).total_seconds()))


def tracked_seconds(user_id, workspace_id, start, end, now):
    """Seconds tracked between start and end; entries crossing the edges
    only count the part inside, and a running timer counts up to now."""
    qs = TimeLog.objects.filter(user_id=user_id, workspace_id=workspace_id)
    return sum(clipped_seconds(log, start, end, now) for log in logs_overlapping(qs, start, end))


def label(log):
    """What the entry is about, or '' when it has no description, task or project."""
    if log.description:
        return log.description
    if log.task_id:
        return log.task.title
    if log.project_id:
        return log.project.name
    return ''


def _notify(settings_row, verb, description):
    create_and_push_notification(
        recipient=settings_row.user, actor=None, verb=verb, description=description,
        category='time', priority='normal',
        deep_link=f'/time-tracker?ws={settings_row.workspace_id}',
    )


def _claim_day(settings_row, field, today):
    """Mark a once-a-day reminder as sent; False if it already was today."""
    claimed = (TimeSettings.objects.filter(pk=settings_row.pk)
               .exclude(**{field: today}).update(**{field: today})) == 1
    if claimed:
        setattr(settings_row, field, today)
    return claimed


def check_reminders(settings_row, now=None):
    """Send the reminders that are due for one person in one workspace.
    Returns the kinds sent, e.g. ['goal']."""
    now = now or timezone.now()
    st = settings_row
    tz = zone(st.timezone)
    local = now.astimezone(tz)
    today = local.date()
    sent = []

    running = (TimeLog.objects.filter(user_id=st.user_id, is_running=True)
               .select_related('project', 'task').first())
    here = running if running and running.workspace_id == st.workspace_id else None

    # A timer left running for a long time — once per timer.
    if st.remind_long_timer and here and st.long_timer_minutes and not here.long_alert_sent:
        secs = here.seconds(now)
        if secs >= st.long_timer_minutes * 60 and \
                TimeLog.objects.filter(pk=here.pk, long_alert_sent=False).update(long_alert_sent=True) == 1:
            what = label(here)
            _notify(st, f'Your timer has been running for {fmt_seconds(secs)}',
                    f'Still working on "{what}"? Stop it if you\'re done.' if what
                    else 'Still working? Stop it if you\'re done.')
            sent.append('long_timer')

    workday = local.weekday() in (st.work_days or [])
    start_at = datetime.combine(today, st.work_start, tzinfo=tz)
    end_at = datetime.combine(today, st.work_end, tzinfo=tz)

    # Nothing tracked 15 minutes into the workday — once a day.
    if (st.remind_to_start and workday and not running and st.last_start_reminder != today
            and start_at + timedelta(minutes=15) <= local < end_at):
        day_start, day_end = day_bounds(today, tz)
        tracked_today = TimeLog.objects.filter(
            user_id=st.user_id, workspace_id=st.workspace_id, start_time__gte=day_start, start_time__lt=day_end,
        ).exists()
        if not tracked_today and _claim_day(st, 'last_start_reminder', today):
            _notify(st, 'Time to start your timer',
                    f'Your workday started at {st.work_start:%H:%M} and nothing is tracked yet today.')
            sent.append('start')

    # Still running half an hour after the workday ended — once a day.
    if (st.remind_after_hours and here and workday and st.last_after_hours_reminder != today
            and local >= end_at + timedelta(minutes=30) and here.start_time < end_at
            and _claim_day(st, 'last_after_hours_reminder', today)):
        what = label(here)
        lead = f'"{what}" has' if what else 'It has'
        _notify(st, f'Your timer is still running after {st.work_end:%H:%M}',
                f'{lead} been running for {fmt_seconds(here.seconds(now))}. Stop it if you\'re done for the day.')
        sent.append('after_hours')

    # Daily goal reached — once a day.
    if st.notify_goal_reached and st.daily_goal_minutes and st.last_goal_notice != today:
        day_start, day_end = day_bounds(today, tz)
        total = tracked_seconds(st.user_id, st.workspace_id, day_start, day_end, now)
        if total >= st.daily_goal_minutes * 60 and _claim_day(st, 'last_goal_notice', today):
            _notify(st, f'You reached your {fmt_seconds(st.daily_goal_minutes * 60)} goal for today',
                    f'{fmt_seconds(total)} tracked so far. Nice work.')
            sent.append('goal')

    return sent


def check_reminders_for(user, workspace_id, now=None):
    """Reminders for one person in one workspace, if they use the tracker."""
    st = TimeSettings.objects.filter(user=user, workspace_id=workspace_id).select_related('user').first()
    if not st:
        return []
    try:
        return check_reminders(st, now)
    except Exception:
        logger.exception('Time reminders failed for user %s in workspace %s', user.pk, workspace_id)
        return []


def run_all(now=None):
    """Everyone who uses the tracker and is still in that workspace."""
    sent = 0
    rows = (TimeSettings.objects.select_related('user')
            .filter(user__is_active=True, workspace__members=F('user')).distinct())
    for st in rows:
        try:
            sent += len(check_reminders(st, now))
        except Exception:
            logger.exception('Time reminders failed for settings %s', st.pk)
    return sent
