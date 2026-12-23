"""Who may join a call, and what the call socket passes on.

Calls started in chat are for that chat's members (and the workspace, for a
public channel). Other meeting links belong to whoever started them: people
who share a workspace with them, and people they ring, may join. Messages
meant for one person reach only them, and every message kind is checked and
trimmed before it is passed on."""
import json
from unittest import mock

import pytest
from asgiref.sync import async_to_sync
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.chat.models import CallRoom, ChatRoom
from apps.chat.signaling import CallSignalingConsumer, call_access, clean_payload, note_invite
from apps.workspaces.models import Workspace, WorkspaceMember


def make_user(name):
    return User.objects.create_user(username=f'{name}@access.test', email=f'{name}@access.test', password='Test1234x',
                                    first_name=name.title(), last_name='Caller')


@pytest.mark.django_db
class TestWhoMayJoin:

    def setup_method(self):
        self.amy = make_user('amy')
        self.ben = make_user('ben')
        self.cal = make_user('cal')  # same workspace, not in every chat
        self.stranger = make_user('stranger')
        self.ws = Workspace.objects.create(name='Access WS', created_by=self.amy)
        for user, role in ((self.amy, 'owner'), (self.ben, 'developer'), (self.cal, 'developer')):
            WorkspaceMember.objects.create(workspace=self.ws, user=user, role=role)
        other = Workspace.objects.create(name='Elsewhere', created_by=self.stranger)
        WorkspaceMember.objects.create(workspace=other, user=self.stranger, role='owner')
        self.dm = ChatRoom.objects.create(workspace=self.ws, room_type='private')
        self.dm.participants.add(self.amy, self.ben)
        self.channel = ChatRoom.objects.create(name='design', workspace=self.ws, room_type='group')
        self.channel.participants.add(self.amy)
        self.secret = ChatRoom.objects.create(name='secret', workspace=self.ws, room_type='group', is_private=True)
        self.secret.participants.add(self.amy)

    # ── Calls from chat ──────────────────────────────────────────────────
    def test_a_direct_message_call_is_for_the_two_people_in_it(self):
        key = f'chat-{self.dm.id}-abc'
        assert call_access(self.ben, key) == (True, 'Call with Amy Caller')
        assert call_access(self.cal, key) == (False, '')
        assert call_access(self.stranger, key) == (False, '')

    def test_a_public_channel_call_is_for_its_workspace(self):
        key = f'chat-{self.channel.id}-abc'
        assert call_access(self.cal, key) == (True, 'Call in #design')
        assert call_access(self.stranger, key) == (False, '')

    def test_a_private_channel_call_is_for_its_members(self):
        key = f'chat-{self.secret.id}-abc'
        assert call_access(self.amy, key)[0] is True
        assert call_access(self.cal, key) == (False, '')

    def test_a_chat_that_doesnt_exist(self):
        assert call_access(self.amy, 'chat-999999-abc') == (False, '')

    # ── Meeting links ────────────────────────────────────────────────────
    def test_looking_doesnt_claim_a_link(self):
        assert call_access(self.stranger, 'room-new1') == (True, 'Meeting')
        assert not CallRoom.objects.filter(key='room-new1').exists()

    def test_the_first_to_open_a_link_owns_it(self):
        assert call_access(self.amy, 'room-abc', claim=True) == (True, 'Your meeting')
        assert CallRoom.objects.get(key='room-abc').created_by == self.amy
        assert call_access(self.ben, 'room-abc', claim=True) == (True, 'Meeting with Amy Caller')
        assert call_access(self.stranger, 'room-abc', claim=True) == (False, '')
        assert CallRoom.objects.get(key='room-abc').created_by == self.amy

    def test_someone_rung_in_may_join_from_another_workspace(self):
        call_access(self.amy, 'room-ring', claim=True)
        note_invite('room-ring', self.stranger.id)
        assert call_access(self.stranger, 'room-ring')[0] is True

    def test_links_that_are_too_long(self):
        assert call_access(self.amy, 'r' * 101, claim=True) == (False, '')

    # ── The endpoints ────────────────────────────────────────────────────
    def client(self, user):
        c = APIClient()
        c.force_authenticate(user=user)
        return c

    def test_starting_a_meeting_claims_it_and_invites_only_teammates(self):
        res = self.client(self.amy).post('/api/calls/initiate/', {'room_id': 'room-start', 'user_ids': [self.ben.id, self.stranger.id]}, format='json')
        assert res.status_code == 201
        assert res.data['data']['invited_users'] == [self.ben.id]
        assert res.data['data']['call_url'] == '/call/room-start'
        row = CallRoom.objects.get(key='room-start')
        assert row.created_by == self.amy
        assert list(row.invited.values_list('id', flat=True)) == [self.ben.id]

    def test_starting_someone_elses_meeting_is_refused(self):
        call_access(self.stranger, 'room-theirs', claim=True)
        res = self.client(self.amy).post('/api/calls/initiate/', {'room_id': 'room-theirs'}, format='json')
        assert res.status_code == 403

    def test_links_with_odd_characters_are_refused(self):
        res = self.client(self.amy).post('/api/calls/initiate/', {'room_id': 'bad key!'}, format='json')
        assert res.status_code == 400

    def test_a_chat_call_needs_the_chat(self):
        res = self.client(self.stranger).post('/api/calls/initiate/', {'room_id': f'chat-{self.dm.id}-x1'}, format='json')
        assert res.status_code == 403

    def test_checking_before_joining(self):
        key = f'chat-{self.dm.id}-abc'
        assert self.client(self.ben).get('/api/calls/check/', {'room': key}).data['data'] == {'allowed': True, 'title': 'Call with Amy Caller'}
        assert self.client(self.cal).get('/api/calls/check/', {'room': key}).data['data'] == {'allowed': False, 'title': ''}

    def test_the_endpoints_need_a_sign_in(self):
        assert APIClient().get('/api/calls/check/', {'room': 'room-x'}).status_code == 401


# ── What each message may carry ──────────────────────────────────────────
class TestCleanPayload:

    def test_captions_are_trimmed(self):
        assert clean_payload('caption', {'text': 'x' * 900, 'final': 1}) == {'text': 'x' * 500, 'final': True}
        assert clean_payload('caption', {'text': '   '}) is None
        assert clean_payload('caption', {'text': 5}) is None

    def test_a_stroke(self):
        out = clean_payload('annotation', {'stroke': {'id': 'ab12', 'color': '#1976D2', 'points': [[0.5, 0.25], [1.5, -2]]}})
        assert out == {'stroke': {'id': 'ab12', 'color': '#1976D2', 'points': [[0.5, 0.25], [1.0, 0.0]]}}

    @pytest.mark.parametrize('stroke', [
        {'id': 'ab12', 'color': 'red', 'points': [[0, 0]]},
        {'id': 'ab 12', 'color': '#1976D2', 'points': [[0, 0]]},
        {'id': 'ab12', 'color': '#1976D2', 'points': []},
        {'id': 'ab12', 'color': '#1976D2', 'points': [[0, 0]] * 501},
        {'id': 'ab12', 'color': '#1976D2', 'points': [[True, 0]]},
        {'id': 'ab12', 'color': '#1976D2', 'points': [[0, 0, 0]]},
        {'id': 'ab12', 'color': '#1976D2', 'points': [['0', 0]]},
        'not a stroke',
    ])
    def test_strokes_that_dont_fit_are_dropped(self, stroke):
        assert clean_payload('annotation', {'stroke': stroke}) is None

    def test_undoing_a_stroke(self):
        assert clean_payload('annotation_undo', {'stroke_id': 'ab12'}) == {'stroke_id': 'ab12'}
        assert clean_payload('annotation_undo', {'stroke_id': '<b>'}) is None

    def test_on_and_off_messages(self):
        for kind in ('screen_share', 'recording', 'captions'):
            assert clean_payload(kind, {'on': 'yes', 'extra': 'dropped'}) == {'on': True}
        assert clean_payload('media_state', {'audio': 0, 'video': 1}) == {'audio': False, 'video': True}
        assert clean_payload('raise_hand', {'raised': False}) == {'raised': False}
        assert clean_payload('annotation_clear', {'junk': 1}) == {}

    def test_chat(self):
        assert clean_payload('chat_message', {'content': 'y' * 3000}) == {'content': 'y' * 2000}
        assert clean_payload('chat_message', {'content': ''}) is None

    def test_connection_set_up_passes_through(self):
        offer = {'type': 'offer', 'sdp': 'v=0'}
        assert clean_payload('offer', {'offer': offer, 'to': 7, 'junk': 1}) == {'offer': offer, 'to': 7}

    def test_addressing(self):
        assert clean_payload('media_state', {'to': '12'})['to'] == 12
        assert 'to' not in clean_payload('media_state', {'to': 'all'})
        assert 'to' not in clean_payload('media_state', {'to': True})

    def test_unknown_kinds_are_dropped(self):
        assert clean_payload('take_over', {}) is None


# ── The socket ───────────────────────────────────────────────────────────
class Layer:
    def __init__(self):
        self.sent = []
        self.added = []

    async def group_send(self, group, event):
        self.sent.append((group, event))

    async def group_add(self, group, channel):
        self.added.append(group)


def plain_async(fn):
    async def run(*args, **kwargs):
        return fn(*args, **kwargs)
    return run


def socket(user_id=1, joined=True):
    consumer = CallSignalingConsumer()
    consumer.user = mock.Mock(id=user_id, username='amy@access.test')
    consumer.user.get_full_name.return_value = 'Amy Caller'
    consumer.room_id = 'room-abc'
    consumer.channel_name = 'chan-1'
    if joined:
        consumer.group_name = 'call_room-abc'
    consumer.channel_layer = Layer()
    consumer.replies = []

    async def send(text_data=None, bytes_data=None):
        consumer.replies.append(json.loads(text_data))

    consumer.send = send
    return consumer


def test_only_the_addressee_gets_a_message_with_to():
    me = socket(user_id=5)
    async_to_sync(me.peer_event)({'payload': {'type': 'offer', 'user': 2, 'to': 9, 'offer': {}}})
    async_to_sync(me.peer_event)({'payload': {'type': 'offer', 'user': 2, 'to': 5, 'offer': {}}})
    async_to_sync(me.peer_event)({'payload': {'type': 'caption', 'user': 2, 'text': 'hi'}})
    async_to_sync(me.peer_event)({'payload': {'type': 'answer', 'user': 5, 'answer': {}}})
    assert [r['type'] for r in me.replies] == ['offer', 'caption']
    assert me.replies[0]['to'] == 5


def test_a_stroke_is_checked_then_shared():
    me = socket()
    stroke = {'id': 's1', 'color': '#0D47A1', 'points': [[0.1, 0.2]]}
    async_to_sync(me.receive)(json.dumps({'type': 'annotation', 'stroke': stroke, 'user': 99}))
    group, event = me.channel_layer.sent[0]
    assert group == 'call_room-abc'
    assert event['payload'] == {'type': 'annotation', 'user': 1, 'name': 'Amy Caller', 'stroke': stroke}


def test_messages_that_dont_fit_go_nowhere():
    me = socket()
    async_to_sync(me.receive)(json.dumps({'type': 'annotation', 'stroke': {'id': 's1', 'color': 'pink', 'points': [[0, 0]]}}))
    async_to_sync(me.receive)(json.dumps({'type': 'caption', 'text': 'x' * (70 * 1024)}))
    async_to_sync(me.receive)(json.dumps(['not', 'a', 'message']))
    assert me.channel_layer.sent == []


def test_nothing_is_passed_on_before_joining():
    me = socket(joined=False)
    async_to_sync(me.receive)(json.dumps({'type': 'chat_message', 'content': 'hello'}))
    assert me.channel_layer.sent == []


def connect(allowed):
    consumer = CallSignalingConsumer()
    consumer.scope = {'url_route': {'kwargs': {'room_id': 'room-abc'}}, 'user': mock.Mock(id=3, is_anonymous=False), 'query_string': b''}
    consumer.channel_name = 'chan-3'
    consumer.channel_layer = Layer()
    calls = []

    async def accept(*args, **kwargs):
        calls.append('accept')

    async def close(code=None):
        calls.append(('close', code))

    consumer.accept, consumer.close = accept, close
    with mock.patch('apps.chat.signaling.database_sync_to_async', plain_async), \
            mock.patch('apps.chat.signaling.call_access', return_value=(allowed, '')):
        async_to_sync(consumer.connect)()
    return consumer, calls


def test_someone_who_may_not_join_is_told_why():
    consumer, calls = connect(False)
    assert calls == ['accept', ('close', 4403)]
    assert consumer.channel_layer.added == [] and consumer.channel_layer.sent == []
    assert not hasattr(consumer, 'group_name')


def test_someone_who_may_join_is_announced():
    consumer, calls = connect(True)
    assert calls == ['accept']
    assert consumer.channel_layer.added == ['call_room-abc']
    assert consumer.channel_layer.sent[0][1]['payload']['type'] == 'user_joined'
