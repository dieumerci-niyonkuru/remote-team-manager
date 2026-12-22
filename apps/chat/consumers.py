import json
from channels.generic.websocket import AsyncWebsocketConsumer
from channels.db import database_sync_to_async


def shown_name(user):
    """Usernames are email addresses, so other people only ever get a name."""
    return user.get_full_name() or user.first_name or user.username.split('@')[0]


class ChatConsumer(AsyncWebsocketConsumer):
    """The live side of one conversation.

    It only sends things out: new messages, changes to messages and to the
    channel, and who is typing. Sending, editing, reacting, pinning and
    deleting all go through the REST API, which checks the channel's rules
    (who may post, archived channels, who may delete) before anything is
    saved and then tells this group about it.
    """

    async def connect(self):
        self.room_id = self.scope['url_route']['kwargs']['room_id']
        self.room_group_name = f'chat_{self.room_id}'

        user = self.scope.get('user')
        if not user or user.is_anonymous:
            token = self._get_token_from_scope()
            if token:
                user = await self._get_user_from_token(token)

        if not user or user.is_anonymous:
            await self.close(code=4003)
            return

        self.user = user

        is_member = await self._is_room_participant(user, self.room_id)
        if not is_member:
            await self.close(code=4004)
            return

        await self.channel_layer.group_add(self.room_group_name, self.channel_name)
        await self.accept()

        await self.channel_layer.group_send(self.room_group_name, {
            'type': 'user_join',
            'user_id': user.id,
            'username': shown_name(user),
        })

    def _get_token_from_scope(self):
        query_string = self.scope.get('query_string', b'').decode()
        for param in query_string.split('&'):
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

    @database_sync_to_async
    def _is_room_participant(self, user, room_id):
        from .models import ChatRoom
        return ChatRoom.objects.filter(id=room_id, participants=user).exists()

    async def disconnect(self, close_code):
        if hasattr(self, 'room_group_name') and hasattr(self, 'user'):
            await self.channel_layer.group_discard(self.room_group_name, self.channel_name)
            await self.channel_layer.group_send(self.room_group_name, {
                'type': 'user_leave',
                'user_id': self.user.id,
                'username': shown_name(self.user),
            })

    async def receive(self, text_data):
        try:
            data = json.loads(text_data)
        except Exception:
            return
        if not isinstance(data, dict):
            return

        msg_type = data.get('type')

        if msg_type == 'ping':
            await self.send(text_data=json.dumps({'type': 'pong'}))
            return

        if msg_type == 'typing':
            await self.channel_layer.group_send(self.room_group_name, {
                'type': 'typing_indicator',
                'user_id': self.user.id,
                'username': shown_name(self.user),
                'is_typing': bool(data.get('is_typing', True)),
            })
            return

        # Anything else (an old client sending a message, a reaction, an
        # edit...) is ignored: those go through the REST API and its checks.

    # ── events sent to the group, passed on to this browser ──

    async def chat_message(self, event):
        await self.send(text_data=json.dumps({'type': 'message', 'message': event['message']}))

    async def typing_indicator(self, event):
        await self.send(text_data=json.dumps({
            'type': 'typing',
            'user_id': event['user_id'],
            'username': event['username'],
            'is_typing': event['is_typing'],
        }))

    async def user_join(self, event):
        await self.send(text_data=json.dumps({
            'type': 'user_join', 'user_id': event['user_id'], 'username': event['username'],
        }))

    async def user_leave(self, event):
        await self.send(text_data=json.dumps({
            'type': 'user_leave', 'user_id': event['user_id'], 'username': event['username'],
        }))

    async def message_update(self, event):
        """A message changed (edited, deleted, reacted to, pinned, or its
        thread got a reply): the whole message, as everyone may see it."""
        await self.send(text_data=json.dumps({'type': 'updated', 'message': event['message']}))

    async def room_update(self, event):
        await self.send(text_data=json.dumps({'type': 'room_updated', 'room': event['room']}))

    async def room_deleted(self, event):
        await self.send(text_data=json.dumps({'type': 'room_deleted', 'room_id': event['room_id']}))
