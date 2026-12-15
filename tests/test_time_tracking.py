"""
Time tracker: everyone tracks their own time per workspace (guests can't),
one timer runs at a time, entries added by hand are checked, admins can see
the team's time, teammates see what you're working on unless you turn that
off, and reminders arrive as notifications at most once.
"""
from datetime import datetime, time, timedelta, timezone as dt_timezone

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.notifications.models import Notification
from apps.projects.models import Project, Task
from apps.timetracking.models import TimeLog, TimeSettings
from apps.timetracking.reminders import check_reminders
from apps.workspaces.models import Workspace, WorkspaceMember

UTC = dt_timezone.utc
MONDAY = datetime(2026, 12, 14, tzinfo=UTC)  # a Monday


def make_user(name):
    return User.objects.create_user(
        username=f'{name}@test.com', email=f'{name}@test.com', password='Test1234x',
        first_name=name.capitalize(), last_name='Tracker',
    )


def midday_zone():
    """A time zone where it's around noon right now, so "today" in a test
    never gets cut in two by midnight."""
    offset = 12 - timezone.now().astimezone(UTC).hour  # local = UTC + offset, -11..12
    if offset == 0:
        return 'Etc/GMT'
    # Etc/GMT names have the sign flipped: Etc/GMT-3 is UTC+3.
    return f'Etc/GMT-{offset}' if offset > 0 else f'Etc/GMT+{-offset}'


@pytest.mark.django_db
class TestTimeTracking:

    def setup_method(self):
        self.owner = make_user('owner')
        self.dev = make_user('dev')
        self.dev2 = make_user('devtwo')
        self.guest = make_user('guest')
        self.outsider = make_user('outsider')
        self.ws = Workspace.objects.create(name='Team', created_by=self.owner)
        for user, role in [(self.owner, 'owner'), (self.dev, 'developer'),
                           (self.dev2, 'developer'), (self.guest, 'viewer')]:
            WorkspaceMember.objects.create(workspace=self.ws, user=user, role=role)
        self.project = Project.objects.create(name='Website', workspace=self.ws, created_by=self.owner)
        self.task = Task.objects.create(project=self.project, title='Fix signup', created_by=self.owner)
        other = Workspace.objects.create(name='Elsewhere', created_by=self.outsider)
        WorkspaceMember.objects.create(workspace=other, user=self.outsider, role='owner')
        other_project = Project.objects.create(name='Secret', workspace=other, created_by=self.outsider)
        self.other_task = Task.objects.create(project=other_project, title='Not yours', created_by=self.outsider)

    def client_for(self, user):
        client = APIClient()
        client.force_authenticate(user=user)
        return client

    def start(self, user=None, **extra):
        body = {'workspace': self.ws.id, 'description': 'Writing tests', **extra}
        return self.client_for(user or self.dev).post('/api/time-entries/start/', body, format='json')

    def backdate_running(self, user, minutes):
        log = TimeLog.objects.get(user=user, is_running=True)
        log.start_time = timezone.now() - timedelta(minutes=minutes)
        log.save()
        return log

    # ── timer ───────────────────────────────────────────────────────────

    def test_start_and_stop_saves_the_time(self):
        res = self.start(task=self.task.id)
        assert res.status_code == 201, res.content
        assert res.data['data']['is_running'] is True
        # The task's project is filled in.
        assert res.data['data']['project'] == self.project.id
        current = self.client_for(self.dev).get('/api/time-entries/current/')
        assert current.data['data']['description'] == 'Writing tests'

        self.backdate_running(self.dev, 61)
        res = self.client_for(self.dev).post('/api/time-entries/stop/')
        assert res.status_code == 200, res.content
        entry = TimeLog.objects.get(user=self.dev)
        assert not entry.is_running and 3650 <= entry.duration <= 3670
        assert res.data['message'].startswith('Saved 1h 1m')
        assert self.client_for(self.dev).get('/api/time-entries/current/').data['data'] is None

    def test_starting_a_timer_stops_the_one_already_running(self):
        self.start(description='First')
        self.backdate_running(self.dev, 30)
        res = self.start(description='Second')
        assert res.status_code == 201
        assert 'was stopped at 30m' in res.data['message']
        first = TimeLog.objects.get(description='First')
        assert not first.is_running and first.duration >= 1800
        assert TimeLog.objects.filter(user=self.dev, is_running=True).count() == 1

    def test_an_accidental_click_is_not_saved(self):
        self.start()
        res = self.client_for(self.dev).post('/api/time-entries/stop/')
        assert res.status_code == 200 and res.data['data'] is None
        assert 'nothing was saved' in res.data['message']
        assert not TimeLog.objects.filter(user=self.dev).exists()
        again = self.client_for(self.dev).post('/api/time-entries/stop/')
        assert again.status_code == 400 and again.data['detail'] == 'No timer is running.'

    def test_guests_and_outsiders_cannot_track(self):
        res = self.start(user=self.guest)
        assert res.status_code == 403 and "Guests can't track time" in res.data['detail']
        assert self.start(user=self.outsider).status_code == 404

    # ── entries added by hand ───────────────────────────────────────────

    def test_manual_entries_are_checked(self):
        client = self.client_for(self.dev)
        now = timezone.now()

        def add(**body):
            return client.post('/api/time-entries/', {'workspace': self.ws.id, 'description': 'Review', **body},
                               format='json')

        res = add(start_time=(now - timedelta(hours=1)).isoformat(), end_time=(now - timedelta(hours=2)).isoformat())
        assert res.status_code == 400 and res.data['end_time'][0] == 'The end has to be after the start.'
        res = add(start_time=(now - timedelta(hours=30)).isoformat(), end_time=now.isoformat())
        assert res.status_code == 400 and 'longer than 24 hours' in res.data['end_time'][0]
        res = add(start_time=now.isoformat(), end_time=(now + timedelta(hours=2)).isoformat())
        assert res.status_code == 400 and "hasn't happened yet" in res.data['end_time'][0]
        res = add(start_time=(now - timedelta(hours=3)).isoformat())
        assert res.status_code == 400 and 'how long it took' in res.data['end_time'][0]

        res = add(start_time=(now - timedelta(hours=3)).isoformat(), duration=5400, billable=True)
        assert res.status_code == 201, res.content
        assert res.data['data']['duration'] == 5400 and res.data['data']['source'] == 'manual'
        assert res.data['message'] == 'Added 1h 30m.'

    def test_project_and_task_must_be_in_the_workspace(self):
        client = self.client_for(self.dev)
        now = timezone.now()
        body = {'workspace': self.ws.id, 'start_time': (now - timedelta(hours=1)).isoformat(), 'duration': 600}
        res = client.post('/api/time-entries/', {**body, 'task': self.other_task.id}, format='json')
        assert res.status_code == 400 and res.data['task'][0] == 'That task is in another workspace.'
        other_project = Project.objects.create(name='Mobile', workspace=self.ws, created_by=self.owner)
        res = client.post('/api/time-entries/', {**body, 'task': self.task.id, 'project': other_project.id},
                          format='json')
        assert res.status_code == 400 and 'belongs to Website' in res.data['task'][0]

        # Moving an entry to another project drops the old project's task.
        res = client.post('/api/time-entries/', {**body, 'task': self.task.id}, format='json')
        entry_id = res.data['data']['id']
        res = client.patch(f'/api/time-entries/{entry_id}/', {'project': other_project.id}, format='json')
        assert res.status_code == 200 and res.data['data']['task'] is None
        assert res.data['data']['project_name'] == 'Mobile'

    def test_editing_a_stopped_entry_keeps_times_consistent(self):
        client = self.client_for(self.dev)
        start = timezone.now() - timedelta(hours=5)
        res = client.post('/api/time-entries/', {'workspace': self.ws.id, 'start_time': start.isoformat(),
                                                 'duration': 3600}, format='json')
        entry_id = res.data['data']['id']
        res = client.patch(f'/api/time-entries/{entry_id}/', {'end_time': (start + timedelta(hours=2)).isoformat()},
                           format='json')
        assert res.status_code == 200 and res.data['data']['duration'] == 7200
        # Moving the start keeps the length.
        res = client.patch(f'/api/time-entries/{entry_id}/',
                           {'start_time': (start - timedelta(hours=1)).isoformat()}, format='json')
        assert res.data['data']['duration'] == 7200

    # ── who sees what ───────────────────────────────────────────────────

    def test_people_see_their_own_time_and_admins_see_everyones(self):
        self.start(user=self.dev, description='Dev work')
        self.start(user=self.owner, description='Owner work')
        dev = self.client_for(self.dev)
        mine = dev.get('/api/time-entries/', {'workspace': self.ws.id})
        assert [e['description'] for e in mine.data['data']] == ['Dev work']
        assert dev.get('/api/time-entries/', {'workspace': self.ws.id, 'user': 'all'}).status_code == 403
        assert dev.get('/api/time-entries/', {'workspace': self.ws.id, 'user': self.owner.id}).status_code == 403

        owner_entry = TimeLog.objects.get(user=self.owner)
        assert dev.patch(f'/api/time-entries/{owner_entry.id}/', {'description': 'x'}, format='json').status_code == 404

        everyone = self.client_for(self.owner).get('/api/time-entries/', {'workspace': self.ws.id, 'user': 'all'})
        assert sorted(e['description'] for e in everyone.data['data']) == ['Dev work', 'Owner work']
        dev_entry = TimeLog.objects.get(user=self.dev)
        # Admins can look, not change.
        res = self.client_for(self.owner).patch(f'/api/time-entries/{dev_entry.id}/', {'description': 'x'},
                                                format='json')
        assert res.status_code == 403
        assert self.client_for(self.outsider).get('/api/time-entries/',
                                                  {'workspace': self.ws.id}).status_code == 404

    def test_team_view_respects_what_people_share(self):
        self.start(user=self.dev, description='Private thing')
        TimeSettings.objects.filter(user=self.dev, workspace=self.ws).update(share_status=False)
        self.start(user=self.dev2, description='Open thing')

        def team(user):
            res = self.client_for(user).get('/api/time-entries/team/', {'workspace': self.ws.id})
            assert res.status_code == 200, res.content
            return {m['name']: m for m in res.data['data']['members']}

        seen_by_dev2 = team(self.dev2)
        assert 'Guest Tracker' not in seen_by_dev2  # guests don't track
        assert seen_by_dev2['Dev Tracker']['running'] is None
        assert seen_by_dev2['Devtwo Tracker']['running']['description'] == 'Open thing'
        assert seen_by_dev2['Dev Tracker']['today_seconds'] is None  # only admins see others' totals
        assert seen_by_dev2['Devtwo Tracker']['today_seconds'] is not None

        seen_by_owner = team(self.owner)
        assert seen_by_owner['Dev Tracker']['running']['description'] == 'Private thing'
        assert seen_by_owner['Dev Tracker']['week_seconds'] is not None

    # ── settings and totals ─────────────────────────────────────────────

    def test_settings_are_personal_and_checked(self):
        client = self.client_for(self.dev)
        res = client.get('/api/time-entries/settings/', {'workspace': self.ws.id})
        assert res.status_code == 200 and res.data['data']['daily_goal_minutes'] == 480
        res = client.patch('/api/time-entries/settings/', {
            'workspace': self.ws.id, 'daily_goal_minutes': 360, 'work_days': [4, 0, 0, 2],
            'categories': ['Design', ' design ', 'Calls', ''], 'timezone': 'Africa/Kigali',
        }, format='json')
        assert res.status_code == 200, res.content
        assert res.data['data']['work_days'] == [0, 2, 4]
        assert res.data['data']['categories'] == ['Design', 'Calls']
        assert TimeSettings.objects.get(user=self.dev).daily_goal_minutes == 360
        assert not TimeSettings.objects.filter(user=self.dev2).exists()

        bad = client.patch('/api/time-entries/settings/', {'workspace': self.ws.id, 'timezone': 'Mars/Base'},
                           format='json')
        assert bad.status_code == 400 and bad.data['timezone'][0] == 'Unknown time zone.'
        bad = client.patch('/api/time-entries/settings/', {'workspace': self.ws.id, 'work_start': '18:00',
                                                           'work_end': '09:00'}, format='json')
        assert bad.status_code == 400 and 'end after it starts' in bad.data['work_end'][0]

    def test_summary_adds_up_today_and_this_week(self):
        TimeSettings.objects.create(user=self.dev, workspace=self.ws, timezone=midday_zone())
        now = timezone.now()
        TimeLog.objects.create(user=self.dev, workspace=self.ws, start_time=now - timedelta(hours=2),
                               end_time=now - timedelta(hours=1), duration=3600, billable=True)
        TimeLog.objects.create(user=self.dev, workspace=self.ws, start_time=now - timedelta(minutes=30),
                               is_running=True)
        TimeLog.objects.create(user=self.dev2, workspace=self.ws, start_time=now - timedelta(hours=3),
                               end_time=now - timedelta(hours=2), duration=3600)
        res = self.client_for(self.dev).get('/api/time-entries/summary/', {'workspace': self.ws.id})
        data = res.data['data']
        assert 5390 <= data['today_seconds'] <= 5410  # 1h + 30m running
        assert data['billable_week_seconds'] == 3600
        assert len(data['week']) == 7 and sum(d['seconds'] for d in data['week']) == data['week_seconds']
        assert data['daily_goal_seconds'] == 8 * 3600 and data['can_track'] is True

    # ── reminders ───────────────────────────────────────────────────────

    def test_long_timer_reminder_is_sent_once(self):
        # (After-work reminders off: they'd depend on when the test runs.)
        settings_row = TimeSettings.objects.create(user=self.dev, workspace=self.ws, long_timer_minutes=60,
                                                   remind_after_hours=False)
        self.start(description='Deep work')
        self.backdate_running(self.dev, 125)
        res = self.client_for(self.dev).post('/api/time-entries/reminders/', {'workspace': self.ws.id},
                                             format='json')
        assert res.data['data']['sent'] == ['long_timer']
        note = Notification.objects.get(recipient=self.dev, category='time')
        assert note.verb == 'Your timer has been running for 2h 5m'
        assert 'Deep work' in note.description
        assert note.deep_link == f'/time-tracker?ws={self.ws.id}'
        assert check_reminders(settings_row) == []
        assert Notification.objects.filter(recipient=self.dev, category='time').count() == 1

    def test_start_reminder_only_on_work_days_once_a_day(self):
        settings_row = TimeSettings.objects.create(user=self.dev, workspace=self.ws, remind_to_start=True,
                                                   timezone='UTC')
        assert check_reminders(settings_row, now=MONDAY.replace(hour=9, minute=5)) == []   # too early
        assert check_reminders(settings_row, now=MONDAY.replace(hour=9, minute=20)) == ['start']
        assert check_reminders(settings_row, now=MONDAY.replace(hour=11)) == []          # once a day
        saturday = MONDAY + timedelta(days=5)
        assert check_reminders(settings_row, now=saturday.replace(hour=10)) == []
        note = Notification.objects.get(recipient=self.dev, category='time')
        assert note.verb == 'Time to start your timer' and '09:00' in note.description

        # Nobody gets reminded who doesn't use the tracker (no settings yet).
        res = self.client_for(self.dev2).post('/api/time-entries/reminders/', {'workspace': self.ws.id},
                                              format='json')
        assert res.data['data']['sent'] == []

    def test_after_hours_and_goal_reminders(self):
        settings_row = TimeSettings.objects.create(user=self.dev, workspace=self.ws, timezone='UTC',
                                                   daily_goal_minutes=60)
        TimeLog.objects.create(user=self.dev, workspace=self.ws, description='Late push',
                               start_time=MONDAY.replace(hour=16), is_running=True)
        sent = check_reminders(settings_row, now=MONDAY.replace(hour=17, minute=45))
        assert sorted(sent) == ['after_hours', 'goal']
        verbs = set(Notification.objects.filter(recipient=self.dev).values_list('verb', flat=True))
        assert verbs == {'Your timer is still running after 17:00', 'You reached your 1h goal for today'}
        assert check_reminders(settings_row, now=MONDAY.replace(hour=18)) == []

    def test_adding_time_that_reaches_the_goal_tells_you(self):
        TimeSettings.objects.create(user=self.dev, workspace=self.ws, timezone=midday_zone(), daily_goal_minutes=1)
        now = timezone.now()
        res = self.client_for(self.dev).post('/api/time-entries/', {
            'workspace': self.ws.id, 'start_time': (now - timedelta(minutes=3)).isoformat(),
            'end_time': (now - timedelta(minutes=1)).isoformat(),
        }, format='json')
        assert res.status_code == 201, res.content
        assert Notification.objects.filter(recipient=self.dev, category='time',
                                           verb='You reached your 1m goal for today').count() == 1
