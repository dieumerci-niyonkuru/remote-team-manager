"""
WebRTC Signaling Consumer — handles offer/answer/ICE exchange for video/audio calls.
Supports 1-to-1 and group calls via room-based channel groups.

Who may join is decided by call_access(). Messages meant for one person
(the connection offer, answer and network candidates, and catching up a
newcomer) carry `to` and reach only them. Every other message kind has its
fields checked and trimmed by clean_payload() before it is passed on.
"""
import json
import re

from channels.generic.websocket import AsyncWebsocketConsumer
from channels.db import database_sync_to_async

CHAT_CALL = re.compile(r'^chat-(\d+)-')
MAX_KEY = 100
MAX_MESSAGE = 64 * 1024  # bytes of one socket message
MAX_POINTS = 500  # per drawing stroke
HEX_COLOUR = re.compile(r'^#[0-9A-Fa-f]{6}$')
STROKE_ID = re.compile(r'^[A-Za-z0-9_-]{1,40}$')


def display_name(user):
    """Usernames are email addresses: never show one in place of a name."""
    return user.get_full_name() or (user.username or '').split('@')[0] or 'Someone'


def call_access(user, key, claim=False):
    """(may join, the call's title) for user and a call link's key.

    A call started in chat (chat-<room id>-...) is for that chat's members,
    and for everyone in the workspace when it's a public channel. Any other
    link belongs to whoever started it or opened it first (claim=True claims
    an unclaimed one); then the people who share a workspace with them, and
    the people rung into the call, may join."""
    from apps.presence.models import visible_user_ids
    from .models import CallRoom, ChatRoom
    if not key or len(key) > MAX_KEY:
        return False, ''
    found = CHAT_CALL.match(key)
    if found:
        room = ChatRoom.objects.select_related('workspace').filter(id=int(found.group(1))).first()
        if room is None:
            return False, ''
        member = room.participants.filter(id=user.id).exists()
        if not member and room.room_type != 'private' and not room.is_private and room.workspace_id:
            member = room.workspace.members.filter(id=user.id).exists()
        if not member:
            return False, ''
        if room.room_type == 'private':
            others = [display_name(p) for p in room.participants.exclude(id=user.id)[:3]]
            return True, f'Call with {" and ".join(others)}' if others else 'Call'
        return True, f'Call in #{room.name}' if room.name else 'Channel call'
    row = CallRoom.objects.select_related('created_by').filter(key=key).first()
    if row is None:
        if not claim:
            return True, 'Meeting'
        row, _ = CallRoom.objects.get_or_create(key=key, defaults={'created_by': user})
    if row.created_by_id == user.id:
        return True, 'Your meeting'
    if row.invited.filter(id=user.id).exists() or user.id in visible_user_ids(row.created_by):
        return True, f'Meeting with {display_name(row.created_by)}'
    return False, ''


def note_invite(room_id, target_id):
    """Someone rung into a meeting may join it, even from another workspace."""
    from .models import CallRoom
    row = CallRoom.objects.filter(key=room_id).first()
    if row is not None:
        row.invited.add(target_id)


def clean_points(points):
    """A stroke's points: [x, y] pairs, each kept between 0 and 1."""
    if not isinstance(points, list) or not points or len(points) > MAX_POINTS:
        return None
    out = []
    for p in points:
        if not (isinstance(p, (list, tuple)) and len(p) == 2):
            return None
        if not all(isinstance(v, (int, float)) and not isinstance(v, bool) for v in p):
            return None
        out.append([min(1.0, max(0.0, float(v))) for v in p])
    return out


def clean_payload(msg_type, data):
    """The fields a call message of this kind may carry, checked and
    trimmed; None when the message doesn't fit and should be dropped."""
    out = {}
    if msg_type in ('offer', 'answer', 'ice_candidate'):
        for key in ('sdp', 'offer', 'answer', 'candidate', 'sdpMid', 'sdpMLineIndex'):
            if key in data:
                out[key] = data[key]
    elif msg_type in ('call_accept', 'call_reject', 'call_end'):
        if 'target_user_id' in data:
            out['target_user_id'] = data['target_user_id']
    elif msg_type == 'chat_message':
        text = data.get('content')
        if not isinstance(text, str) or not text.strip():
            return None
        out['content'] = text[:2000]
    elif msg_type == 'raise_hand':
        if 'raised' in data:
            out['raised'] = bool(data['raised'])
    elif msg_type == 'media_state':
        out['audio'] = bool(data.get('audio'))
        out['video'] = bool(data.get('video'))
    elif msg_type in ('screen_share', 'recording', 'captions'):
        out['on'] = bool(data.get('on'))
    elif msg_type == 'caption':
        text = data.get('text')
        if not isinstance(text, str) or not text.strip():
            return None
        out['text'] = text[:500]
        out['final'] = bool(data.get('final'))
    elif msg_type == 'annotation':
        stroke = data.get('stroke')
        if not isinstance(stroke, dict):
            return None
        sid, colour = stroke.get('id'), stroke.get('color')
        points = clean_points(stroke.get('points'))
        if not (isinstance(sid, str) and STROKE_ID.match(sid) and isinstance(colour, str) and HEX_COLOUR.match(colour) and points):
            return None
        out['stroke'] = {'id': sid, 'color': colour, 'points': points}
    elif msg_type == 'annotation_undo':
        sid = data.get('stroke_id')
        if not (isinstance(sid, str) and STROKE_ID.match(sid)):
            return None
        out['stroke_id'] = sid
    elif msg_type != 'annotation_clear':
        return None
    to = data.get('to')
    if isinstance(to, str) and to.isdigit():
        to = int(to)
    if isinstance(to, int) and not isinstance(to, bool):
        out['to'] = to
    return out


def ring_decision(caller, target_id):
    """(their first name, why not) for ringing target_id, where why not is
    '' when the call may ring them. None when the caller doesn't share a
    workspace with them: those people can't be rung at all."""
    from apps.accounts.models import User
    from apps.presence.models import ring_refusal, visible_user_ids
    if target_id == caller.id or target_id not in visible_user_ids(caller):
        return None
    target = User.objects.select_related('presence').filter(id=target_id).first()
    if target is None:
        return None
    return (target.first_name or display_name(target), ring_refusal(target))


def leave_missed_call(caller, target_id, room_id):
    """A call that didn't ring goes in their notifications, without a
    pop-up, with the link to join while it's still on."""
    from apps.accounts.models import User
    from apps.notifications.models import create_and_push_notification
    target = User.objects.filter(id=target_id).first()
    if target is None:
        return
    create_and_push_notification(
        recipient=target, actor=caller, verb='tried to call you',
        description='It didn\u2019t ring because of your call settings. Join from here while the call is on.',
        category='call', deep_link=f'/call/{room_id}', quiet=True,
    )


class CallSignalingConsumer(AsyncWebsocketConsumer):

    async def connect(self):
        self.room_id = self.scope['url_route']['kwargs']['room_id']

        # Authenticate
        user = self.scope.get('user')
        if not user or user.is_anonymous:
            token = self._get_token()
            if token:
                user = await self._get_user_from_token(token)

        if not user or user.is_anonymous:
            await self.close(code=4003)
            return

        self.user = user

        allowed, _title = await database_sync_to_async(call_access)(user, self.room_id, True)
        if not allowed:
            # Accept first: a refused handshake reaches the browser without
            # the code, and 4403 tells the call page to say why.
            await self.accept()
            await self.close(code=4403)
            return

        self.group_name = f'call_{self.room_id}'
        await self.channel_layer.group_add(self.group_name, self.channel_name)
        await self.accept()

        # Notify others that a new participant joined
        await self.channel_layer.group_send(self.group_name, {
            'type': 'peer_event',
            'payload': {
                'type': 'user_joined',
                'user': user.id,
                'name': display_name(user),
            }
        })

    def _get_token(self):
        qs = self.scope.get('query_string', b'').decode()
        for param in qs.split('&'):
            if param.startswith('token='):
                return param[6:]
        return None

    @database_sync_to_async
    def _get_user_from_token(self, token):
        try:
            from rest_framework_simplejwt.tokens import AccessToken
            from apps.accounts.models import User
            decoded = AccessToken(token)
            return User.objects.get(id=decoded['user_id'])
        except Exception:
            return None

    async def disconnect(self, close_code):
        if hasattr(self, 'group_name'):
            await self.channel_layer.group_send(self.group_name, {
                'type': 'peer_event',
                'payload': {
                    'type': 'user_left',
                    'user': self.user.id if hasattr(self, 'user') else None,
                    'name': display_name(self.user) if hasattr(self, 'user') else '',
                }
            })
            await self.channel_layer.group_discard(self.group_name, self.channel_name)

    async def receive(self, text_data=None, bytes_data=None):
        if not hasattr(self, 'group_name') or not text_data or len(text_data) > MAX_MESSAGE:
            return
        try:
            data = json.loads(text_data)
        except Exception:
            return
        if not isinstance(data, dict):
            return

        msg_type = data.get('type', '')

        # Heartbeat — keep connection alive
        if msg_type == 'heartbeat':
            await self.send(text_data=json.dumps({'type': 'pong'}))
            return

        # Ring someone: see invite()
        if msg_type == 'call_invite':
            await self.invite(data.get('target_user_id'))
            return

        # Everything else goes to the room: connection set-up, chat, hands,
        # mic and camera state, screen sharing, recording, captions and
        # drawings. See clean_payload() for what each may carry.
        fields = clean_payload(msg_type, data)
        if fields is None:
            return
        payload = {'type': msg_type, 'user': self.user.id, 'name': display_name(self.user), **fields}
        await self.channel_layer.group_send(self.group_name, {
            'type': 'peer_event',
            'payload': payload,
        })

    async def invite(self, target_id):
        """Ring someone you share a workspace with, if their call settings
        allow it now; otherwise they get a quiet notification with the link.
        The caller is told which happened (call_invite_result)."""
        try:
            target_id = int(target_id)
        except (TypeError, ValueError):
            return
        decision = await database_sync_to_async(ring_decision)(self.user, target_id)
        if decision is None:
            await self.send(text_data=json.dumps({
                'type': 'call_invite_result', 'target_user_id': target_id, 'rang': False, 'reason': 'unavailable',
            }))
            return
        name, reason = decision
        await database_sync_to_async(note_invite)(self.room_id, target_id)
        if reason:
            await database_sync_to_async(leave_missed_call)(self.user, target_id, self.room_id)
        else:
            await self.channel_layer.group_send(f'notify_{target_id}', {
                'type': 'send_notification',
                'notification': {
                    'type': 'incoming_call',
                    'caller_id': self.user.id,
                    'caller_name': display_name(self.user),
                    'room_id': self.room_id,
                    'call_url': f'/call/{self.room_id}',
                },
            })
        await self.send(text_data=json.dumps({
            'type': 'call_invite_result', 'target_user_id': target_id, 'name': name,
            'rang': not reason, 'reason': reason,
        }))

    async def peer_event(self, event):
        """Relay a call event to this person: never their own connection
        set-up, and a message addressed to someone else (`to`) not at all."""
        payload = event.get('payload', {})
        me = getattr(self, 'user', None)
        if me is None:
            return
        if payload.get('user') == me.id and payload.get('type') in ('offer', 'answer', 'ice_candidate'):
            return
        to = payload.get('to')
        if to is not None and to != me.id:
            return
        await self.send(text_data=json.dumps(payload))
