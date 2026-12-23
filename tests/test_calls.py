"""Who can ring you. A call rings people the caller shares a workspace with,
unless their settings say no one, only during working hours, or they've paused
notifications. Then the call leaves a quiet notification with the link, and
the caller is told it didn't ring. Names, never email addresses."""
import json
from datetime import time, timedelta
from unittest import mock

import pytest
from asgiref.sync import async_to_sync
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.chat.signaling import CallSignalingConsumer, display_name, leave_missed_call, ring_decision
from apps.notifications.models import Notification
from apps.presence.models import Presence, ring_refusal
from apps.workspaces.models import Workspace, WorkspaceMember


def make_user(name, **extra):
    return User.objects.create_user(username=f'{name}@calls.test', email=f'{name}@calls.test', password='Test1234x',
                                    first_name=name.title(), last_name='Caller', **extra)


class Layer:
    def __init__(self):
        self.sent = []

    async def group_send(self, group, event):
        self.sent.append((group, event))


@pytest.mark.django_db
class TestCallSettings:

    def setup_method(self):
        self.client = APIClient()
        self.amy = make_user('amy')
        self.ben = make_user('ben')
        self.stranger = make_user('stranger')
        self.ws = Workspace.objects.create(name='Calls WS', created_by=self.amy)
        for user, role in ((self.amy, 'owner'), (self.ben, 'developer')):
            WorkspaceMember.objects.create(workspace=self.ws, user=user, role=role)
        elsewhere = Workspace.objects.create(name='Elsewhere', created_by=self.stranger)
        WorkspaceMember.objects.create(workspace=elsewhere, user=self.stranger, role='owner')

    def patch(self, user, body):
        self.client.force_authenticate(user=user)
        return self.client.patch('/api/presence/me/', body, format='json')

    # ── The setting ──────────────────────────────────────────────────────
    def test_anyone_by_default(self):
        self.client.force_authenticate(user=self.ben)
        assert self.client.get('/api/presence/me/').data['data']['calls_from'] == 'everyone'

    @pytest.mark.parametrize('choice', ['everyone', 'working', 'nobody'])
    def test_saving_the_choice(self, choice):
        res = self.patch(self.ben, {'calls_from': choice})
        assert res.status_code == 200, res.data
        assert res.data['data']['calls_from'] == choice
        assert User.objects.get(pk=self.ben.pk).calls_from == choice

    @pytest.mark.parametrize('bad', ['', 'friends', None, 5])
    def test_other_choices_refused(self, bad):
        res = self.patch(self.ben, {'calls_from': bad})
        assert res.status_code == 400
        assert res.data['detail']
        assert User.objects.get(pk=self.ben.pk).calls_from == 'everyone'

    def test_missed_call_notices_can_be_turned_off(self):
        res = self.patch(self.ben, {'notify_off': ['call']})
        assert res.status_code == 200, res.data
        assert res.data['data']['notify_off'] == ['call']

    # ── May it ring them now? ────────────────────────────────────────────
    def test_anyone_rings(self):
        assert ring_refusal(self.ben) == ''

    def test_no_one_never_rings(self):
        self.ben.calls_from = 'nobody'
        assert ring_refusal(self.ben) == 'not_taking_calls'

    def test_working_hours_only(self):
        self.ben.calls_from = 'working'
        self.ben.work_start, self.ben.work_end = time(9), time(17)
        with mock.patch('apps.presence.models.working_now', return_value=False):
            assert ring_refusal(self.ben) == 'outside_hours'
        with mock.patch('apps.presence.models.working_now', return_value=True):
            assert ring_refusal(self.ben) == ''

    def test_working_hours_only_without_hours_still_rings(self):
        self.ben.calls_from = 'working'  # no hours saved: we can't tell, so it rings
        assert ring_refusal(self.ben) == ''

    def test_paused_notifications_dont_ring(self):
        Presence.objects.update_or_create(user=self.ben, defaults={'notifications_paused_until': timezone.now() + timedelta(hours=1)})
        ben = User.objects.select_related('presence').get(pk=self.ben.pk)
        assert ring_refusal(ben) == 'paused'

    # ── Who can be rung ──────────────────────────────────────────────────
    def test_a_teammate(self):
        assert ring_decision(self.amy, self.ben.id) == ('Ben', '')

    def test_their_reason_comes_back(self):
        User.objects.filter(pk=self.ben.pk).update(calls_from='nobody')
        assert ring_decision(self.amy, self.ben.id) == ('Ben', 'not_taking_calls')

    def test_strangers_yourself_and_no_one_cant_be_rung(self):
        assert ring_decision(self.amy, self.stranger.id) is None
        assert ring_decision(self.amy, self.amy.id) is None
        assert ring_decision(self.amy, 999999) is None

    # ── A call that didn't ring ──────────────────────────────────────────
    def test_leaves_a_quiet_notification_with_the_link(self):
        layer = Layer()
        with mock.patch('channels.layers.get_channel_layer', return_value=layer):
            leave_missed_call(self.amy, self.ben.id, 'chat-9-abc')
        notice = Notification.objects.get(recipient=self.ben, category='call')
        assert notice.deep_link == '/call/chat-9-abc'
        assert notice.actor_id == self.amy.id
        group, event = layer.sent[-1]
        assert group == f'notify_{self.ben.id}'
        assert event['notification']['quiet'] is True
        assert event['notification']['actor_name'] == 'Amy Caller'

    def test_none_when_turned_off(self):
        User.objects.filter(pk=self.ben.pk).update(notify_off=['call'])
        leave_missed_call(self.amy, self.ben.id, 'room')
        assert not Notification.objects.filter(recipient=self.ben).exists()

    def test_names_never_email_addresses(self):
        nameless = User.objects.create_user(username='zed@calls.test', email='zed@calls.test', password='Test1234x')
        assert display_name(nameless) == 'zed'
        assert display_name(self.amy) == 'Amy Caller'


# ── The call socket, with its database lookups stubbed ───────────────────
def plain_async(fn):
    """Stands in for database_sync_to_async, which also tidies database
    connections; these tests don't touch the database."""
    async def run(*args, **kwargs):
        return fn(*args, **kwargs)
    return run


def run_invite(decision, target=7):
    consumer = CallSignalingConsumer()
    consumer.user = mock.Mock(id=1, username='amy@calls.test')
    consumer.user.get_full_name.return_value = 'Amy Caller'
    consumer.room_id = 'chat-9-abc'
    consumer.group_name = 'call_chat-9-abc'
    consumer.channel_layer = Layer()
    replies, missed = [], []

    async def send(text_data=None, bytes_data=None):
        replies.append(json.loads(text_data))

    consumer.send = send
    with mock.patch('apps.chat.signaling.database_sync_to_async', plain_async), \
            mock.patch('apps.chat.signaling.ring_decision', return_value=decision), \
            mock.patch('apps.chat.signaling.leave_missed_call', side_effect=lambda *args: missed.append(args)), \
            mock.patch('apps.chat.signaling.note_invite'):
        async_to_sync(consumer.receive)(json.dumps({'type': 'call_invite', 'target_user_id': target}))
    return consumer.channel_layer.sent, replies, missed


def test_socket_rings_when_allowed():
    sent, replies, missed = run_invite(('Ben', ''))
    group, event = sent[0]
    assert group == 'notify_7'
    note = event['notification']
    assert note['type'] == 'incoming_call'
    assert note['caller_name'] == 'Amy Caller' and note['room_id'] == 'chat-9-abc'
    assert replies == [{'type': 'call_invite_result', 'target_user_id': 7, 'name': 'Ben', 'rang': True, 'reason': ''}]
    assert missed == []


def test_socket_leaves_a_notice_when_it_cant_ring():
    sent, replies, missed = run_invite(('Ben', 'not_taking_calls'))
    assert sent == []
    assert len(missed) == 1 and missed[0][1:] == (7, 'chat-9-abc')
    assert replies == [{'type': 'call_invite_result', 'target_user_id': 7, 'name': 'Ben', 'rang': False, 'reason': 'not_taking_calls'}]


def test_socket_wont_ring_strangers():
    sent, replies, missed = run_invite(None)
    assert sent == [] and missed == []
    assert replies == [{'type': 'call_invite_result', 'target_user_id': 7, 'rang': False, 'reason': 'unavailable'}]


def test_socket_ignores_ids_that_arent_numbers():
    sent, replies, missed = run_invite(('Ben', ''), target='abc')
    assert sent == [] and replies == [] and missed == []
