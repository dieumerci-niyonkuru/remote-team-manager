"""Status, away, paused notifications and working hours (/api/presence/me/),
who can see whose presence, and notifications that are turned off or arrive
quietly."""
import json
import time as clock
from datetime import datetime, time, timedelta, timezone as dt_timezone
from unittest import mock

import pytest
from asgiref.sync import async_to_sync
from django.utils.timezone import now
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.notifications.models import Notification, create_and_push_notification
from apps.presence.consumers import PresenceConsumer
from apps.presence.models import Presence, is_paused, working_now
from apps.workspaces.models import Workspace, WorkspaceMember

ME = '/api/presence/me/'
ONLINE = '/api/presence/online_users/'
BEAT = '/api/presence/heartbeat/'


def make_user(name):
    return User.objects.create_user(username=f'{name}@st.test', email=f'{name}@st.test', password='Test1234x',
                                    first_name=name.title(), last_name='Tester')


def soon(**delta):
    return (now() + timedelta(**delta)).isoformat()


@pytest.mark.django_db
class TestMyStatus:

    def setup_method(self):
        self.client = APIClient()
        self.amy = make_user('amy')
        self.ben = make_user('ben')
        self.out = make_user('out')
        self.ws = Workspace.objects.create(name='Status WS', created_by=self.amy)
        WorkspaceMember.objects.create(workspace=self.ws, user=self.amy, role='owner')
        WorkspaceMember.objects.create(workspace=self.ws, user=self.ben, role='developer')
        other = Workspace.objects.create(name='Elsewhere', created_by=self.out)
        WorkspaceMember.objects.create(workspace=other, user=self.out, role='owner')

    def as_(self, user):
        self.client.force_authenticate(user=user)
        return self.client

    def patch(self, user, body):
        return self.as_(user).patch(ME, body, format='json')

    # ── Reading ──────────────────────────────────────────────────────────
    def test_me_starts_empty(self):
        res = self.as_(self.amy).get(ME)
        assert res.status_code == 200
        d = res.data['data']
        assert d['status'] == 'offline'  # no heartbeat yet
        assert d['status_text'] == '' and d['away'] is False and d['paused'] is False
        assert d['notify_off'] == []
        assert d['work'] == {'start': None, 'end': None, 'days': '12345', 'timezone': '', 'pause_outside_hours': False}

    def test_needs_sign_in(self):
        assert APIClient().get(ME).status_code in (401, 403)

    # ── Away ─────────────────────────────────────────────────────────────
    def test_away_stays_through_heartbeats_until_they_come_back(self):
        c = self.as_(self.amy)
        assert c.post(BEAT).data['status'] == 'online'
        res = self.patch(self.amy, {'away': True})
        assert res.status_code == 200 and res.data['data']['status'] == 'away'
        assert c.post(BEAT).data['status'] == 'away'
        assert self.patch(self.amy, {'away': False}).data['data']['status'] == 'online'

    def test_going_offline_keeps_away_and_the_status_line(self):
        self.as_(self.amy).post(BEAT)
        self.patch(self.amy, {'away': True, 'status_text': 'Commuting', 'status_icon': 'commuting'})
        Presence.objects.filter(user=self.amy).update(status='offline')  # the last tab closed
        d = self.as_(self.amy).get(ME).data['data']
        assert d['status'] == 'offline' and d['away'] is True and d['status_text'] == 'Commuting'

    # ── Status line ──────────────────────────────────────────────────────
    def test_status_with_icon_and_a_time_to_clear(self):
        res = self.patch(self.amy, {'status_text': '  In a   meeting ', 'status_icon': 'meeting', 'status_expires_at': soon(hours=1)})
        assert res.status_code == 200, res.data
        d = res.data['data']
        assert d['status_text'] == 'In a meeting' and d['status_icon'] == 'meeting' and d['status_expires_at']

    def test_status_clears_itself_when_its_time_is_up(self):
        self.patch(self.amy, {'status_text': 'At lunch', 'status_icon': 'lunch', 'status_expires_at': soon(minutes=30)})
        Presence.objects.filter(user=self.amy).update(status_expires_at=now() - timedelta(minutes=1))
        d = self.as_(self.amy).get(ME).data['data']
        assert d['status_text'] == '' and d['status_icon'] == '' and d['status_expires_at'] is None

    def test_empty_text_clears_the_status(self):
        self.patch(self.amy, {'status_text': 'Focusing', 'status_icon': 'focus'})
        d = self.patch(self.amy, {'status_text': ''}).data['data']
        assert d['status_text'] == '' and d['status_icon'] == ''

    @pytest.mark.parametrize('body', [
        {'status_text': 'x' * 101},
        {'status_text': 'Hi', 'status_icon': 'rocket'},
        {'status_text': 'Hi', 'status_expires_at': 'soon'},
        {'status_text': 'Hi', 'status_expires_at': '2000-01-01T00:00:00Z'},
        {'notifications_paused_until': 'later'},
        {'notifications_paused_until': '2000-01-01T00:00:00Z'},
        {'work': {'start': '9am', 'end': '17:00'}},
        {'work': {'start': '09:00', 'end': '09:00'}},
        {'work': {'days': '89'}},
        {'work': {'timezone': 'Mars/Olympus'}},
        {'notify_off': ['invite']},
        {'notify_off': ['system']},
        {'notify_off': 'message'},
    ])
    def test_bad_changes_are_refused_with_a_reason(self, body):
        res = self.patch(self.amy, body)
        assert res.status_code == 400
        assert res.data['detail']

    # ── Pausing notifications ────────────────────────────────────────────
    def test_pause_and_resume(self):
        d = self.patch(self.amy, {'notifications_paused_until': soon(hours=2)}).data['data']
        assert d['paused'] is True and d['notifications_paused_until']
        d = self.patch(self.amy, {'notifications_paused_until': None}).data['data']
        assert d['paused'] is False and d['notifications_paused_until'] is None

    def test_a_pause_lasts_at_most_a_month(self):
        assert self.patch(self.amy, {'notifications_paused_until': soon(days=40)}).status_code == 400

    def test_a_finished_pause_is_over(self):
        self.patch(self.amy, {'notifications_paused_until': soon(hours=1)})
        Presence.objects.filter(user=self.amy).update(notifications_paused_until=now() - timedelta(minutes=1))
        d = self.as_(self.amy).get(ME).data['data']
        assert d['paused'] is False and d['notifications_paused_until'] is None

    # ── Working hours ────────────────────────────────────────────────────
    def test_working_hours_are_saved(self):
        res = self.patch(self.amy, {'work': {'start': '09:00', 'end': '17:30', 'days': '54321', 'timezone': 'Africa/Kigali',
                                             'pause_outside_hours': True}})
        assert res.status_code == 200, res.data
        assert res.data['data']['work'] == {'start': '09:00', 'end': '17:30', 'days': '12345',
                                            'timezone': 'Africa/Kigali', 'pause_outside_hours': True}
        amy = User.objects.get(pk=self.amy.pk)
        assert amy.work_start == time(9, 0) and amy.work_end == time(17, 30) and amy.timezone == 'Africa/Kigali'

    def test_clearing_the_hours_turns_off_the_evening_pause(self):
        self.patch(self.amy, {'work': {'start': '09:00', 'end': '17:00', 'pause_outside_hours': True}})
        d = self.patch(self.amy, {'work': {'start': None, 'end': None}}).data['data']
        assert d['work']['start'] is None and d['work']['end'] is None and d['work']['pause_outside_hours'] is False

    def test_the_evening_pause_needs_hours(self):
        d = self.patch(self.amy, {'work': {'pause_outside_hours': True}}).data['data']
        assert d['work']['pause_outside_hours'] is False

    def test_at_least_one_working_day(self):
        assert self.patch(self.amy, {'work': {'days': ''}}).status_code == 400

    # ── Kinds of notification ────────────────────────────────────────────
    def test_turned_off_kinds_are_not_created(self):
        res = self.patch(self.amy, {'notify_off': ['game', 'message', 'game']})
        assert res.data['data']['notify_off'] == ['game', 'message']
        amy = User.objects.get(pk=self.amy.pk)
        assert create_and_push_notification(amy, verb='took first place', category='game') is None
        assert not Notification.objects.filter(recipient=amy, category='game').exists()
        assert create_and_push_notification(amy, verb='assigned you a task', category='task') is not None

    def test_notifications_arrive_quietly_while_paused(self):
        sent = []

        class Layer:
            async def group_send(self, group, event):
                sent.append(event)

        amy = User.objects.get(pk=self.amy.pk)
        with mock.patch('channels.layers.get_channel_layer', return_value=Layer()):
            create_and_push_notification(amy, verb='mentioned you', category='mention')
        assert sent[-1]['notification']['quiet'] is False

        self.patch(self.amy, {'notifications_paused_until': soon(hours=1)})
        amy = User.objects.get(pk=self.amy.pk)
        with mock.patch('channels.layers.get_channel_layer', return_value=Layer()):
            notif = create_and_push_notification(amy, verb='mentioned you', category='mention')
        assert notif is not None  # still in their list
        assert sent[-1]['notification']['quiet'] is True

    def test_outside_working_hours_is_quiet_only_when_asked(self):
        amy = User.objects.get(pk=self.amy.pk)
        amy.work_start, amy.work_end, amy.pause_outside_hours = time(9), time(17), True
        with mock.patch('apps.presence.models.working_now', return_value=False):
            assert is_paused(amy) is True
        with mock.patch('apps.presence.models.working_now', return_value=True):
            assert is_paused(amy) is False
        amy.pause_outside_hours = False
        with mock.patch('apps.presence.models.working_now', return_value=False):
            assert is_paused(amy) is False

    # ── Who sees whom ────────────────────────────────────────────────────
    def test_online_list_only_has_people_you_share_a_workspace_with(self):
        for user in (self.amy, self.ben, self.out):
            self.as_(user).post(BEAT)
        assert {u['id'] for u in self.as_(self.amy).get(ONLINE).data['data']} == {self.amy.id, self.ben.id}
        assert {u['id'] for u in self.as_(self.out).get(ONLINE).data['data']} == {self.out.id}

    def test_online_list_shows_status_but_never_sign_in_names(self):
        self.as_(self.ben).post(BEAT)
        self.patch(self.ben, {'away': True, 'status_text': 'Commuting', 'status_icon': 'commuting'})
        ben = next(u for u in self.as_(self.amy).get(ONLINE).data['data'] if u['id'] == self.ben.id)
        assert ben['status'] == 'away' and ben['status_text'] == 'Commuting' and ben['status_icon'] == 'commuting'
        assert 'username' not in ben and 'email' not in ben

    def test_members_list_carries_presence(self):
        self.patch(self.ben, {'status_text': 'On holiday', 'status_icon': 'holiday', 'work': {'start': '08:00', 'end': '16:00'}})
        res = self.as_(self.amy).get(f'/api/workspaces/{self.ws.id}/members/')
        ben = next(m for m in res.data['data'] if m['user']['id'] == self.ben.id)
        assert ben['presence']['status'] == 'offline'
        assert ben['presence']['status_text'] == 'On holiday' and ben['presence']['status_icon'] == 'holiday'
        assert ben['presence']['work']['start'] == '08:00'
        assert 'notify_off' not in ben['presence']  # their own business


class TestWorkingNow:
    def person(self, start=time(9), end=time(17), days='12345', zone='Africa/Kigali'):
        return User(username='w', work_start=start, work_end=end, work_days=days, timezone=zone)

    def test_inside_and_outside_in_their_time_zone(self):
        kigali = self.person()  # UTC+2
        wednesday = datetime(2026, 12, 23, 8, 0, tzinfo=dt_timezone.utc)  # 10:00 in Kigali
        assert wednesday.isoweekday() == 3
        assert working_now(kigali, wednesday) is True
        assert working_now(kigali, wednesday.replace(hour=16)) is False  # 18:00 there
        assert working_now(kigali, datetime(2026, 12, 26, 8, 0, tzinfo=dt_timezone.utc)) is False  # Saturday

    def test_hours_past_midnight(self):
        night = self.person(start=time(22), end=time(6), zone='UTC')
        assert working_now(night, datetime(2026, 12, 23, 23, 0, tzinfo=dt_timezone.utc)) is True
        assert working_now(night, datetime(2026, 12, 23, 12, 0, tzinfo=dt_timezone.utc)) is False

    def test_no_hours_means_unknown(self):
        assert working_now(User(username='x')) is None


def test_socket_roster_keeps_only_people_you_can_see():
    consumer = PresenceConsumer()
    consumer._visible_ids, consumer._visible_at = {1, 2}, clock.monotonic()
    sent = []

    async def send(text_data=None, bytes_data=None):
        sent.append(json.loads(text_data))

    consumer.send = send
    async_to_sync(consumer.presence_update)({'type': 'presence_update', 'users': [{'id': 1}, {'id': 3}]})
    assert sent == [{'type': 'presence_update', 'users': [{'id': 1}]}]


class OpenConnections:
    """A channel layer that hands the 'still there?' check to whoever is connected."""

    def __init__(self):
        self.connected, self.sent = [], []

    async def group_discard(self, group, name):
        pass

    async def group_send(self, group, event):
        self.sent.append(event['type'])
        if event['type'] == 'presence_check':
            for consumer in self.connected:
                await consumer.presence_check(event)


def connect(user, layer):
    consumer = PresenceConsumer()
    consumer.user, consumer.channel_layer, consumer.channel_name, consumer.GRACE = user, layer, 'tab', 0
    async_to_sync(consumer._mark_online)()
    layer.connected.append(consumer)
    return consumer


def close(consumer, layer):
    layer.connected.remove(consumer)
    async_to_sync(consumer.disconnect)(1001)


@pytest.mark.django_db
def test_closing_one_of_two_tabs_keeps_you_online():
    amy, layer = make_user('amy'), OpenConnections()
    first, second = connect(amy, layer), connect(amy, layer)
    close(first, layer)
    assert Presence.objects.get(user=amy).is_online()
    assert layer.sent == ['presence_check']  # nobody is told they left
    close(second, layer)
    assert not Presence.objects.get(user=amy).is_online()
    assert layer.sent[-1] == 'presence_update'


@pytest.mark.django_db
def test_someone_elses_tab_does_not_keep_you_online():
    amy, ben, layer = make_user('amy'), make_user('ben'), OpenConnections()
    tab = connect(amy, layer)
    connect(ben, layer)
    close(tab, layer)
    assert not Presence.objects.get(user=amy).is_online()
    assert Presence.objects.get(user=ben).is_online()
