"""
WebRTC Signaling Consumer — handles offer/answer/ICE exchange for video/audio calls.
Supports 1-to-1 and group calls via room-based channel groups.
"""
import json
from channels.generic.websocket import AsyncWebsocketConsumer
from channels.db import database_sync_to_async


def display_name(user):
    """Usernames are email addresses: never show one in place of a name."""
    return user.get_full_name() or (user.username or '').split('@')[0] or 'Someone'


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
        self.group_name = f'call_{self.room_id}'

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

    async def receive(self, text_data):
        try:
            data = json.loads(text_data)
        except Exception:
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

        # All other signaling events — broadcast to room group
        broadcast_types = {
            'offer', 'answer', 'ice_candidate',
            'call_accept', 'call_reject', 'call_end',
            'chat_message', 'raise_hand',
        }
        if msg_type in broadcast_types:
            payload = {
                'type': msg_type,
                'user': self.user.id,
                'name': display_name(self.user),
            }
            # Pass through SDP data, candidate data, chat content, etc.
            for key in ('sdp', 'offer', 'answer', 'candidate', 'sdpMid', 'sdpMLineIndex', 'target_user_id', 'content'):
                if key in data:
                    payload[key] = data[key]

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
        """Relay peer signaling events to this WebSocket client."""
        payload = event.get('payload', {})
        sender_id = payload.get('user')
        if sender_id and hasattr(self, 'user') and sender_id == self.user.id:
            if payload.get('type') not in ('offer', 'answer', 'ice_candidate'):
                pass
            else:
                return
        await self.send(text_data=json.dumps(payload))
