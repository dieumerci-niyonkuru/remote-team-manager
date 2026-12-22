"""
Chat: channels and direct messages inside a workspace. Messages come a page at
a time, oldest first; unread counts are per person; saved messages and channel
details live on the server; every change to a message reaches the other open
chat windows; nobody sees anyone's email address in place of a name.
"""
import pytest
from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.chat.models import ChatRoom, Message
from apps.notifications.models import Notification
from apps.workspaces.models import Workspace, WorkspaceMember


def make_user(name):
    return User.objects.create_user(
        username=f'{name}@test.com', email=f'{name}@test.com', password='Test1234x',
        first_name=name.capitalize(), last_name='Chatter',
    )


@pytest.mark.django_db
class TestChat:

    def setup_method(self):
        self.owner = make_user('owner')
        self.dev = make_user('dev')
        self.dev2 = make_user('devtwo')
        self.guest = make_user('guest')
        self.outsider = make_user('outsider')
        self.ws = Workspace.objects.create(name='Team', created_by=self.owner)
        for user, role in [(self.owner, 'owner'), (self.dev, 'developer'), (self.dev2, 'developer'), (self.guest, 'viewer')]:
            WorkspaceMember.objects.create(workspace=self.ws, user=user, role=role)
        self.other = Workspace.objects.create(name='Elsewhere', created_by=self.outsider)
        WorkspaceMember.objects.create(workspace=self.other, user=self.outsider, role='owner')

    def client_for(self, user):
        client = APIClient()
        client.force_authenticate(user=user)
        return client

    def channel(self, user=None, name='launch', **fields):
        res = self.client_for(user or self.dev).post('/api/channels/', {'name': name, 'workspace': self.ws.id, **fields}, format='json')
        assert res.status_code == 201, res.content
        return res.json()['data']

    def send(self, user, room_id, content, **fields):
        res = self.client_for(user).post('/api/messages/', {'channel': room_id, 'content': content, **fields}, format='json')
        assert res.status_code == 201, res.content
        return res.json()['data']

    def join(self, user, room_id):
        assert self.client_for(user).post(f'/api/channels/{room_id}/join/').status_code == 200

    # ── channels ────────────────────────────────────────────────────────

    def test_channels_are_listed_per_workspace_and_names_are_unique(self):
        mine = self.channel(name='launch', description='Getting the app out')
        assert mine['description'] == 'Getting the app out' and mine['created_by_name'] == 'Dev Chatter'
        theirs = ChatRoom.objects.create(name='elsewhere', workspace=self.other, room_type='group')
        theirs.participants.add(self.dev)

        res = self.client_for(self.dev).get('/api/channels/', {'workspace': self.ws.id})
        assert [c['name'] for c in res.json()['data']] == ['launch']
        again = self.client_for(self.owner).post('/api/channels/', {'name': 'LAUNCH', 'workspace': self.ws.id}, format='json')
        assert again.status_code == 400 and again.json()['detail'] == 'There is already a channel called #LAUNCH.'
        assert self.client_for(self.guest).post('/api/channels/', {'name': 'guests', 'workspace': self.ws.id}, format='json').status_code == 403
        assert self.client_for(self.outsider).post('/api/channels/', {'name': 'x', 'workspace': self.ws.id}, format='json').status_code == 400

    def test_everyone_channels_are_for_managers_and_include_people_who_join_later(self):
        assert self.client_for(self.dev).post('/api/channels/', {'name': 'all-hands', 'workspace': self.ws.id, 'room_type': 'workspace'},
                                              format='json').status_code == 403
        room = self.channel(self.owner, name='all-hands', room_type='workspace')
        assert room['member_count'] == 4
        late = make_user('late')
        WorkspaceMember.objects.create(workspace=self.ws, user=late, role='developer')
        names = [c['name'] for c in self.client_for(late).get('/api/channels/', {'workspace': self.ws.id}).json()['data']]
        assert names == ['all-hands']
        left = self.client_for(late).post(f"/api/channels/{room['id']}/leave/")
        assert left.status_code == 400

    def test_starter_channels_set_up_general_and_announcements(self):
        assert self.client_for(self.dev).post('/api/channels/starter/', {'workspace': self.ws.id}, format='json').status_code == 403
        res = self.client_for(self.owner).post('/api/channels/starter/', {'workspace': self.ws.id}, format='json')
        made = {c['name']: c for c in res.json()['data']}
        assert set(made) == {'general', 'announcements'}
        assert made['announcements']['posting'] == 'admins' and made['general']['posting'] == 'everyone'
        assert made['general']['member_count'] == 4
        again = self.client_for(self.owner).post('/api/channels/starter/', {'workspace': self.ws.id}, format='json')
        assert again.status_code == 200 and again.json()['data'] == []

    def test_only_channel_admins_change_settings_archive_and_delete(self):
        room = self.channel(self.dev)
        self.join(self.dev2, room['id'])
        assert room['can_manage'] is True
        res = self.client_for(self.dev2).patch(f"/api/channels/{room['id']}/", {'guidelines': 'Use threads.'}, format='json')
        assert res.status_code == 403
        assert self.client_for(self.dev2).delete(f"/api/channels/{room['id']}/").status_code == 403
        res = self.client_for(self.dev).patch(f"/api/channels/{room['id']}/", {'name': 'launch-2', 'guidelines': 'Use threads.', 'kind': 'department'}, format='json')
        assert res.status_code == 200 and res.json()['data']['name'] == 'launch-2' and res.json()['data']['kind'] == 'department'
        # The owner of the workspace is an admin of every channel in it.
        rows = {c['id']: c for c in self.client_for(self.dev2).get('/api/channels/', {'workspace': self.ws.id}).json()['data']}
        assert rows[room['id']]['can_manage'] is False
        assert self.client_for(self.owner).delete(f"/api/channels/{room['id']}/").status_code == 200
        assert not ChatRoom.objects.filter(id=room['id']).exists()

    def test_announcements_take_posts_from_admins_and_replies_from_everyone(self):
        room = self.channel(self.owner, name='announcements', room_type='workspace', kind='announcements')
        assert room['posting'] == 'admins'
        post = self.send(self.owner, room['id'], 'We launch on Monday')
        blocked = self.client_for(self.dev).post('/api/messages/', {'channel': room['id'], 'content': 'Me too'}, format='json')
        assert blocked.status_code == 403 and 'reply in threads' in blocked.json()['detail']
        self.send(self.dev, room['id'], 'Great news', reply_to=post['id'])
        assert self.client_for(self.dev).post(f"/api/messages/{post['id']}/pin/").status_code == 403
        rows = {c['id']: c for c in self.client_for(self.dev).get('/api/channels/', {'workspace': self.ws.id}).json()['data']}
        assert rows[room['id']]['can_post'] is False

    def test_private_channels_are_invite_only(self):
        room = self.channel(self.dev, name='hiring', is_private=True)
        browse = self.client_for(self.dev2).get('/api/channels/', {'workspace': self.ws.id, 'all': 'true'}).json()['data']
        assert 'hiring' not in [c['name'] for c in browse]
        assert self.client_for(self.dev2).post(f"/api/channels/{room['id']}/join/").status_code == 404
        self.client_for(self.dev).post(f"/api/channels/{room['id']}/add/", {'user_ids': [self.dev2.id]}, format='json')
        assert 'hiring' in [c['name'] for c in self.client_for(self.dev2).get('/api/channels/', {'workspace': self.ws.id}).json()['data']]
        outsider = self.client_for(self.dev).post(f"/api/channels/{room['id']}/add/", {'user_ids': [self.outsider.id]}, format='json')
        assert outsider.status_code == 400

    def test_archived_channels_are_read_only(self):
        room = self.channel(self.dev)
        msg = self.send(self.dev, room['id'], 'Done and shipped')
        assert self.client_for(self.dev2).post(f"/api/channels/{room['id']}/archive/").status_code == 403
        res = self.client_for(self.dev).post(f"/api/channels/{room['id']}/archive/")
        assert res.json()['data']['is_archived'] is True and res.json()['data']['can_post'] is False
        assert self.client_for(self.dev).post('/api/messages/', {'channel': room['id'], 'content': 'More'}, format='json').status_code == 400
        assert self.client_for(self.dev).post(f"/api/messages/{msg['id']}/react/", {'emoji': '👍'}, format='json').status_code == 400
        assert self.client_for(self.dev2).post(f"/api/channels/{room['id']}/join/").status_code == 400
        # Still there to read.
        assert self.client_for(self.dev).get('/api/messages/', {'channel': room['id']}).json()['data'][0]['content'] == 'Done and shipped'
        self.client_for(self.dev).post(f"/api/channels/{room['id']}/unarchive/")
        self.send(self.dev, room['id'], 'Back again')

    def test_project_channels_link_to_a_project_in_the_workspace(self):
        from apps.projects.models import Project
        project = Project.objects.create(name='Mobile app', workspace=self.ws, created_by=self.owner)
        elsewhere = Project.objects.create(name='Other', workspace=self.other, created_by=self.outsider)
        room = self.channel(self.dev, name='mobile', project=project.id)
        assert room['kind'] == 'project' and room['project_name'] == 'Mobile app'
        bad = self.client_for(self.dev).post('/api/channels/', {'name': 'x', 'workspace': self.ws.id, 'project': elsewhere.id}, format='json')
        assert bad.status_code == 400

    # ── messages ────────────────────────────────────────────────────────

    def test_messages_come_oldest_first_a_page_at_a_time(self):
        room = self.channel()
        ids = [self.send(self.dev, room['id'], f'message {i}')['id'] for i in range(5)]
        client = self.client_for(self.dev)
        page = client.get('/api/messages/', {'channel': room['id'], 'limit': 3}).json()
        assert [m['content'] for m in page['data']] == ['message 2', 'message 3', 'message 4']
        assert page['has_more'] is True
        older = client.get('/api/messages/', {'channel': room['id'], 'limit': 3, 'before': ids[2]}).json()
        assert [m['content'] for m in older['data']] == ['message 0', 'message 1'] and older['has_more'] is False
        # Someone outside the conversation gets nothing.
        assert self.client_for(self.dev2).get('/api/messages/', {'channel': room['id']}).status_code == 404

    def test_unread_counts_are_per_person(self):
        room = self.channel()
        self.join(self.dev2, room['id'])
        self.send(self.dev, room['id'], 'one')
        last = self.send(self.dev, room['id'], 'two')
        rows = {c['id']: c for c in self.client_for(self.dev2).get('/api/channels/', {'workspace': self.ws.id}).json()['data']}
        assert rows[room['id']]['unread_count'] == 2
        assert {c['id']: c for c in self.client_for(self.dev).get('/api/channels/', {'workspace': self.ws.id}).json()['data']}[room['id']]['unread_count'] == 0
        page = self.client_for(self.dev2).get('/api/messages/', {'channel': room['id']}).json()
        assert page['last_read_id'] < last['id']
        assert self.client_for(self.dev2).post(f"/api/channels/{room['id']}/read/").json()['data']['last_read_id'] == last['id']
        rows = {c['id']: c for c in self.client_for(self.dev2).get('/api/channels/', {'workspace': self.ws.id}).json()['data']}
        assert rows[room['id']]['unread_count'] == 0

    def test_threads_replies_and_reactions(self):
        room = self.channel()
        self.join(self.dev2, room['id'])
        parent = self.send(self.dev, room['id'], 'Release on Friday?')
        reply = self.send(self.dev2, room['id'], 'Yes', reply_to=parent['id'])
        # A reply to a reply joins the same thread.
        deeper = self.send(self.dev, room['id'], 'Great', reply_to=reply['id'])
        assert deeper['reply_to']['id'] == parent['id']
        feed = self.client_for(self.dev).get('/api/messages/', {'channel': room['id']}).json()['data']
        assert [m['content'] for m in feed] == ['Release on Friday?'] and feed[0]['reply_count'] == 2
        thread = self.client_for(self.dev).get(f"/api/messages/{parent['id']}/thread/").json()
        assert [m['content'] for m in thread['data']] == ['Yes', 'Great']

        res = self.client_for(self.dev2).post(f"/api/messages/{parent['id']}/react/", {'emoji': '👍'}, format='json')
        summary = res.json()['data']['reaction_summary']
        assert summary == [{'emoji': '👍', 'count': 1, 'users': ['Devtwo Chatter']}]
        assert '@' not in str(summary)
        res = self.client_for(self.dev2).post(f"/api/messages/{parent['id']}/react/", {'emoji': '👍'}, format='json')
        assert res.json()['action'] == 'removed' and res.json()['data']['reactions'] == []

    def test_edit_delete_and_moderation(self):
        room = self.channel()
        self.join(self.dev2, room['id'])
        self.join(self.owner, room['id'])
        msg = self.send(self.dev, room['id'], 'Draft')
        assert self.client_for(self.dev2).patch(f"/api/messages/{msg['id']}/", {'content': 'Hacked'}, format='json').status_code == 403
        edited = self.client_for(self.dev).patch(f"/api/messages/{msg['id']}/", {'content': 'Final'}, format='json').json()['data']
        assert edited['content'] == 'Final' and edited['is_edited'] is True
        assert self.client_for(self.dev2).delete(f"/api/messages/{msg['id']}/").status_code == 403
        # A workspace owner can remove a message from a channel.
        assert self.client_for(self.owner).delete(f"/api/messages/{msg['id']}/").status_code == 200
        feed = self.client_for(self.dev).get('/api/messages/', {'channel': room['id']}).json()['data']
        assert feed[0]['is_deleted'] is True and feed[0]['content'] == '' and feed[0]['reactions'] == []

    def test_saved_messages_are_private_and_listed_per_workspace(self):
        room = self.channel()
        msg = self.send(self.dev, room['id'], 'Keep this')
        res = self.client_for(self.dev).post(f"/api/messages/{msg['id']}/save/")
        assert res.json()['data']['is_saved'] is True
        saved = self.client_for(self.dev).get('/api/messages/saved/', {'workspace': self.ws.id}).json()['data']
        assert [(m['content'], m['room_label']) for m in saved] == [('Keep this', '#launch')]
        assert self.client_for(self.dev).get('/api/messages/', {'channel': room['id']}).json()['data'][0]['is_saved'] is True
        assert self.client_for(self.dev).get('/api/messages/saved/', {'workspace': self.other.id}).json()['data'] == []
        self.client_for(self.dev).post(f"/api/messages/{msg['id']}/save/")
        assert self.client_for(self.dev).get('/api/messages/saved/').json()['data'] == []

    def test_files_must_be_uploaded_by_the_sender(self):
        room = self.channel()
        upload = SimpleUploadedFile('plan.pdf', b'%PDF-1.4 plan', content_type='application/pdf')
        res = self.client_for(self.dev).post('/api/file-attachments/', {'file': upload, 'workspace': self.ws.id,
                                                                         'content_type': 'chat_message', 'object_id': room['id']})
        assert res.status_code == 201, res.content
        attachment = res.json()['data']['id'] if 'data' in res.json() else res.json()['id']
        msg = self.send(self.dev, room['id'], '', attachment=attachment)
        assert msg['file_name'] == 'plan.pdf' and msg['file_type'] == 'application/pdf' and '/media/' in msg['file_url']
        self.join(self.dev2, room['id'])
        stolen = self.client_for(self.dev2).post('/api/messages/', {'channel': room['id'], 'attachment': attachment}, format='json')
        assert stolen.status_code == 400
        empty = self.client_for(self.dev).post('/api/messages/', {'channel': room['id'], 'content': '  '}, format='json')
        assert empty.status_code == 400

    # ── direct messages ─────────────────────────────────────────────────

    def test_direct_messages_stay_inside_the_workspace(self):
        client = self.client_for(self.dev)
        res = client.post('/api/direct-messages/', {'user_id': self.dev2.id, 'workspace': self.ws.id}, format='json')
        assert res.status_code == 201
        room = res.json()['data']
        assert '@' not in str(room['name'])
        again = client.post('/api/direct-messages/', {'user_id': self.dev2.id, 'workspace': self.ws.id}, format='json')
        assert again.status_code == 200 and again.json()['data']['id'] == room['id']
        assert client.post('/api/direct-messages/', {'user_id': self.outsider.id, 'workspace': self.ws.id}, format='json').status_code == 403
        listed = client.get('/api/direct-messages/', {'workspace': self.ws.id}).json()['data']
        assert [r['id'] for r in listed] == [room['id']]
        assert client.get('/api/direct-messages/', {'workspace': self.other.id}).json()['data'] == []
        assert client.delete(f"/api/direct-messages/{room['id']}/").status_code == 405

        # The other person hears about it once, not for every message.
        self.send(self.dev, room['id'], 'Hi Devtwo')
        self.send(self.dev, room['id'], 'Are you free?')
        notes = Notification.objects.filter(recipient=self.dev2, category='message')
        assert notes.count() == 1 and notes.first().deep_link == f"/chat?channel={room['id']}&ws={self.ws.id}"
        # Only the sender can delete a direct message, owner or not.
        msg = Message.objects.filter(room_id=room['id']).first()
        assert self.client_for(self.owner).delete(f'/api/messages/{msg.id}/').status_code == 404

    # ── notifications ───────────────────────────────────────────────────

    def test_mentions_threads_and_everyone(self):
        room = self.channel(self.dev)
        self.join(self.dev2, room['id'])
        self.join(self.owner, room['id'])
        parent = self.send(self.dev, room['id'], 'Can @devtwo check the build?')
        note = Notification.objects.get(recipient=self.dev2, category='mention')
        assert note.verb == 'mentioned you in #launch'
        assert note.deep_link == f"/chat?channel={room['id']}&message={parent['id']}&ws={self.ws.id}"

        reply = self.send(self.dev2, room['id'], 'On it', reply_to=parent['id'])
        thread_note = Notification.objects.get(recipient=self.dev, category='message')
        assert thread_note.verb == 'replied in a thread in #launch'
        assert thread_note.deep_link == f"/chat?channel={room['id']}&message={parent['id']}&reply={reply['id']}&ws={self.ws.id}"
        # Only one while unread.
        self.send(self.dev2, room['id'], 'Fixed', reply_to=parent['id'])
        assert Notification.objects.filter(recipient=self.dev, category='message').count() == 1

        # @everyone from someone who isn't an admin of the channel tells nobody.
        before = Notification.objects.filter(category='mention').count()
        self.send(self.dev2, room['id'], '@everyone lunch?')
        assert Notification.objects.filter(category='mention').count() == before
        self.send(self.owner, room['id'], '@everyone release at 5')
        assert set(Notification.objects.filter(verb='mentioned everyone in #launch').values_list('recipient_id', flat=True)) == {self.dev.id, self.dev2.id}

    def test_files_shared_in_a_channel(self):
        room = self.channel()
        upload = SimpleUploadedFile('notes.txt', b'hello', content_type='text/plain')
        res = self.client_for(self.dev).post('/api/file-attachments/', {'file': upload, 'workspace': self.ws.id,
                                                                         'content_type': 'chat_message', 'object_id': room['id']})
        attachment = res.json()['data']['id'] if 'data' in res.json() else res.json()['id']
        self.send(self.dev, room['id'], 'Notes', attachment=attachment)
        self.send(self.dev, room['id'], 'No file here')
        files = self.client_for(self.dev).get(f"/api/channels/{room['id']}/files/").json()['data']
        assert [f['file_name'] for f in files] == ['notes.txt']

    def upload(self, user, room_id, name, data, content_type):
        upload = SimpleUploadedFile(name, data, content_type=content_type)
        res = self.client_for(user).post('/api/file-attachments/', {'file': upload, 'workspace': self.ws.id,
                                                                    'content_type': 'chat_message', 'object_id': room_id})
        assert res.status_code == 201, res.content
        return res.json()['data']['id'] if 'data' in res.json() else res.json()['id']

    def test_links_and_files_by_kind(self):
        room = self.channel()
        self.send(self.dev, room['id'], 'See https://example.com/spec and [the board](https://example.com/board)')
        self.send(self.dev, room['id'], 'No address here')
        clip = self.upload(self.dev, room['id'], 'Voice clip 2026-12-22 10.00.weba', b'voice', 'audio/webm')
        self.send(self.dev, room['id'], '', attachment=clip)
        video = self.upload(self.dev, room['id'], 'Video clip.webm', b'video', 'video/webm')
        self.send(self.dev, room['id'], 'Demo', attachment=video)
        doc = self.upload(self.dev, room['id'], 'plan.pdf', b'%PDF-1.4', 'application/pdf')
        self.send(self.dev, room['id'], '', attachment=doc)
        dev = self.client_for(self.dev)
        links = dev.get(f"/api/channels/{room['id']}/links/").json()['data']
        assert [m['content'][:3] for m in links] == ['See']
        files = dev.get(f"/api/channels/{room['id']}/files/").json()['data']
        assert [f['file_name'] for f in files] == ['plan.pdf', 'Video clip.webm', 'Voice clip 2026-12-22 10.00.weba']
        assert files[2]['file_type'] == 'audio/webm' and files[1]['file_type'] == 'video/webm'
        assert [f['file_name'] for f in dev.get(f"/api/channels/{room['id']}/files/", {'type': 'audio'}).json()['data']] == ['Voice clip 2026-12-22 10.00.weba']
        assert [f['file_name'] for f in dev.get(f"/api/channels/{room['id']}/files/", {'type': 'document'}).json()['data']] == ['plan.pdf']
        # Someone outside the conversation sees nothing.
        assert self.client_for(self.outsider).get(f"/api/channels/{room['id']}/links/").status_code == 404

    def test_files_links_and_pins_across_conversations(self):
        launch = self.channel(name='launch')
        design = self.channel(name='design')
        secret = self.channel(self.owner, name='secret', is_private=True)
        self.send(self.dev, launch['id'], 'Spec at https://example.com/spec')
        pinned = self.send(self.dev, design['id'], 'Pin me')
        self.client_for(self.dev).post(f"/api/messages/{pinned['id']}/pin/")
        self.send(self.owner, secret['id'], 'Private https://example.com/secret')
        doc = self.upload(self.dev, design['id'], 'mockup.png', b'png', 'image/png')
        self.send(self.dev, design['id'], '', attachment=doc)
        dm = self.client_for(self.dev).post('/api/direct-messages/', {'user_id': self.dev2.id, 'workspace': self.ws.id}, format='json').json()['data']
        self.send(self.dev, dm['id'], 'Our notes https://example.com/notes')
        dev = self.client_for(self.dev)
        links = dev.get('/api/messages/shared/', {'kind': 'links', 'workspace': self.ws.id}).json()['data']
        assert [(m['content'], m['room_label']) for m in links] == [
            ('Our notes https://example.com/notes', 'Devtwo Chatter'), ('Spec at https://example.com/spec', '#launch')]
        files = dev.get('/api/messages/shared/', {'kind': 'files', 'workspace': self.ws.id, 'type': 'image'}).json()['data']
        assert [(f['file_name'], f['room_label']) for f in files] == [('mockup.png', '#design')]
        pins = dev.get('/api/messages/shared/', {'kind': 'pins', 'workspace': self.ws.id}).json()['data']
        assert [p['content'] for p in pins] == ['Pin me']
        assert [m['content'] for m in dev.get('/api/messages/shared/', {'kind': 'links', 'q': 'spec'}).json()['data']] == ['Spec at https://example.com/spec']
        assert dev.get('/api/messages/shared/', {'kind': 'links', 'workspace': self.other.id}).json()['data'] == []
        # The other person in the direct message sees it; someone else doesn't.
        assert len(self.client_for(self.dev2).get('/api/messages/shared/', {'kind': 'links'}).json()['data']) == 1
        assert self.client_for(self.guest).get('/api/messages/shared/', {'kind': 'links'}).json()['data'] == []
        assert dev.get('/api/messages/shared/', {'kind': 'everything'}).status_code == 400

    def test_forwarding_a_message(self):
        launch = self.channel(name='launch')
        design = self.channel(name='design')
        self.join(self.dev2, design['id'])
        doc = self.upload(self.dev, launch['id'], 'plan.pdf', b'%PDF-1.4', 'application/pdf')
        original = self.send(self.dev, launch['id'], 'Plan is ready @everyone and @Devtwo', attachment=doc)
        before = Notification.objects.filter(recipient=self.dev2).count()
        res = self.client_for(self.dev).post(f"/api/messages/{original['id']}/forward/", {'room': design['id'], 'comment': 'FYI'}, format='json')
        assert res.status_code == 201, res.content
        copy = res.json()['data']
        assert copy['content'].startswith('FYI\n\n> Plan is ready') and '_Forwarded from Dev Chatter in #launch_' in copy['content']
        assert copy['file_name'] == 'plan.pdf' and copy['file_url'] == original['file_url']
        # A mention inside the quote doesn't notify people a second time.
        assert Notification.objects.filter(recipient=self.dev2).count() == before
        # Only into conversations you're in, open, where you may post, in the same workspace.
        secret = self.channel(self.owner, name='secret', is_private=True)
        assert self.client_for(self.dev).post(f"/api/messages/{original['id']}/forward/", {'room': secret['id']}, format='json').status_code == 404
        news = self.channel(self.owner, name='news', posting='admins')
        self.join(self.dev, news['id'])
        assert self.client_for(self.dev).post(f"/api/messages/{original['id']}/forward/", {'room': news['id']}, format='json').status_code == 403
        self.client_for(self.dev).post(f"/api/channels/{design['id']}/archive/")
        assert self.client_for(self.dev).post(f"/api/messages/{original['id']}/forward/", {'room': design['id']}, format='json').status_code == 400
        elsewhere = ChatRoom.objects.create(name='other', room_type='group', workspace=self.other, created_by=self.outsider)
        elsewhere.participants.add(self.dev)
        assert self.client_for(self.dev).post(f"/api/messages/{original['id']}/forward/", {'room': elsewhere.id}, format='json').status_code == 400
        # Someone who can't see the message can't forward it.
        assert self.client_for(self.guest).post(f"/api/messages/{original['id']}/forward/", {'room': launch['id']}, format='json').status_code == 404

    def test_a_message_can_carry_several_files(self):
        room = self.channel()
        design = self.channel(name='design')
        photo = self.upload(self.dev, room['id'], 'photo.png', b'png-bytes', 'image/png')
        clip = self.upload(self.dev, room['id'], 'Video clip.webm', b'webm-bytes!', 'video/webm')
        plan = self.upload(self.dev, room['id'], 'plan.pdf', b'%PDF-1.4', 'application/pdf')
        res = self.client_for(self.dev).post('/api/messages/', {'channel': room['id'], 'content': 'Three files',
                                                                'attachments': [plan, photo, clip]}, format='json')
        assert res.status_code == 201, res.content
        msg = res.json()['data']
        assert (msg['file_name'], msg['file_type'], msg['file_size']) == ('plan.pdf', 'application/pdf', 8)
        assert [(f['name'], f['type'], f['size']) for f in msg['extra_files']] == [('photo.png', 'image/png', 9), ('Video clip.webm', 'video/webm', 11)]
        # A file of any kind in the message counts, not only the first one.
        dev = self.client_for(self.dev)
        assert [m['id'] for m in dev.get(f"/api/channels/{room['id']}/files/", {'type': 'video'}).json()['data']] == [msg['id']]
        assert [m['id'] for m in dev.get('/api/messages/shared/', {'kind': 'files', 'type': 'image', 'workspace': self.ws.id}).json()['data']] == [msg['id']]
        assert dev.get(f"/api/channels/{room['id']}/files/", {'type': 'audio'}).json()['data'] == []
        assert [m['id'] for m in dev.get('/api/messages/shared/', {'kind': 'files', 'q': 'clip'}).json()['data']] == [msg['id']]
        # Forwarding takes every file along; deleting removes them all.
        copy = dev.post(f"/api/messages/{msg['id']}/forward/", {'room': design['id']}, format='json').json()['data']
        assert copy['file_name'] == 'plan.pdf' and len(copy['extra_files']) == 2
        assert dev.delete(f"/api/messages/{msg['id']}/").status_code == 200
        gone = Message.objects.get(id=msg['id'])
        assert gone.extra_files == [] and gone.file_url is None and gone.file_size is None
        # Only your own uploads, and at most ten.
        self.join(self.dev2, room['id'])
        theirs = self.client_for(self.dev2).post('/api/messages/', {'channel': room['id'], 'attachments': [photo]}, format='json')
        assert theirs.status_code == 400
        many = [self.upload(self.dev, room['id'], f'f{i}.txt', b'x', 'text/plain') for i in range(11)]
        assert dev.post('/api/messages/', {'channel': room['id'], 'attachments': many}, format='json').status_code == 400
        assert dev.post('/api/messages/', {'channel': room['id'], 'attachments': ['nope']}, format='json').status_code == 400

    def test_names_open_a_profile_card(self):
        room = self.channel()
        me = self.client_for(self.dev)
        res = me.patch('/api/auth/me/', {'headline': '  Product   designer ', 'location': 'Kigali', 'timezone': 'Africa/Kigali'}, format='json')
        assert res.status_code == 200, res.content
        assert me.patch('/api/auth/me/', {'timezone': 'Mars/Olympus'}, format='json').status_code == 400
        sender = self.send(self.dev, room['id'], 'Hello')['sender']
        assert (sender['headline'], sender['location'], sender['timezone']) == ('Product designer', 'Kigali', 'Africa/Kigali')
        # Without a headline, the first line of the bio stands in.
        self.dev2.bio = '\nBuilds the mobile app.\nLoves football.'
        self.dev2.save()
        self.join(self.dev2, room['id'])
        assert self.send(self.dev2, room['id'], 'Hi')['sender']['headline'] == 'Builds the mobile app.'

    def test_marking_a_conversation_unread(self):
        room = self.channel()
        self.join(self.dev2, room['id'])
        first = self.send(self.dev, room['id'], 'One')
        self.send(self.dev, room['id'], 'Two')
        reader = self.client_for(self.dev2)
        reader.post(f"/api/channels/{room['id']}/read/")
        unread = lambda: next(c for c in reader.get('/api/channels/', {'workspace': self.ws.id}).json()['data'] if c['id'] == room['id'])['unread_count']
        assert unread() == 0
        res = reader.post(f"/api/channels/{room['id']}/unread/", {'message_id': first['id']}, format='json')
        assert res.status_code == 200 and res.json()['data']['last_read_id'] == first['id'] - 1
        assert unread() == 2
        assert reader.post(f"/api/channels/{room['id']}/unread/", {'message_id': 999999}, format='json').status_code == 404

    # ── live updates ────────────────────────────────────────────────────

    def test_changes_reach_open_chat_windows(self):
        room = self.channel()
        layer = get_channel_layer()
        listener = async_to_sync(layer.new_channel)()
        async_to_sync(layer.group_add)(f"chat_{room['id']}", listener)

        msg = self.send(self.dev, room['id'], 'Hello')
        event = async_to_sync(layer.receive)(listener)
        assert event['type'] == 'chat_message' and event['message']['content'] == 'Hello'
        assert 'is_saved' not in event['message']

        self.client_for(self.dev).patch(f"/api/messages/{msg['id']}/", {'content': 'Hello all'}, format='json')
        event = async_to_sync(layer.receive)(listener)
        assert event['type'] == 'message_update' and event['message']['content'] == 'Hello all'

        self.client_for(self.dev).post(f"/api/messages/{msg['id']}/pin/")
        assert async_to_sync(layer.receive)(listener)['message']['is_pinned'] is True

        self.client_for(self.dev).patch(f"/api/channels/{room['id']}/", {'description': 'Launch talk'}, format='json')
        event = async_to_sync(layer.receive)(listener)
        assert event['type'] == 'room_update' and event['room']['description'] == 'Launch talk' and event['room']['name'] == 'launch'
        assert set(event['room']) == {'id', 'name', 'description', 'guidelines', 'kind', 'is_private', 'posting', 'is_archived', 'project', 'project_name'}

        self.client_for(self.dev).delete(f"/api/messages/{msg['id']}/")
        event = async_to_sync(layer.receive)(listener)
        assert event['message']['is_deleted'] is True and event['message']['content'] == ''

    def test_the_live_connection_only_passes_things_on(self):
        """Messages are saved only through the API, which checks who may post
        and whether the channel is archived. Anything an old or hostile client
        sends over the socket, other than typing and ping, is ignored."""
        import json
        from apps.chat.consumers import ChatConsumer

        news = self.channel(self.owner, name='news', kind='announcements', room_type='workspace')
        msg = self.send(self.owner, news['id'], 'Official')
        consumer = ChatConsumer()
        consumer.room_id = news['id']
        consumer.room_group_name = f"chat_{news['id']}"
        consumer.user = self.dev
        consumer.channel_layer = get_channel_layer()
        sent = []

        async def fake_send(text_data=None, **kwargs):
            sent.append(json.loads(text_data))
        consumer.send = fake_send

        for payload in [
            {'message': 'Not allowed here'},
            {'type': 'message', 'message': 'Still not allowed', 'reply_to_id': msg['id']},
            {'type': 'edit', 'message_id': msg['id'], 'content': 'Hacked'},
            {'type': 'pin', 'message_id': msg['id']},
            {'type': 'delete', 'message_id': msg['id']},
            {'type': 'react', 'message_id': msg['id'], 'emoji': 'x'},
            ['not', 'an', 'object'],
        ]:
            async_to_sync(consumer.receive)(json.dumps(payload))

        assert Message.objects.filter(room_id=news['id']).count() == 1
        kept = Message.objects.get(pk=msg['id'])
        assert kept.content == 'Official' and not kept.is_pinned and not kept.is_deleted and not kept.reactions.exists()
        async_to_sync(consumer.receive)(json.dumps({'type': 'ping'}))
        assert sent == [{'type': 'pong'}]
