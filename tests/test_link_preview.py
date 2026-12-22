"""
Link previews in chat: the server reads a shared page's title, description
and picture, but only for links in messages you can see, never from private
or internal addresses, and each link is fetched once and kept.
"""
import pytest
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.chat import unfurl
from apps.chat.models import ChatRoom, LinkPreview, Message


def preview(client, msg_id, url):
    return client.get(f'/api/messages/{msg_id}/preview/', {'url': url})
from apps.workspaces.models import Workspace, WorkspaceMember


def make_user(name):
    return User.objects.create_user(
        username=f'{name}@test.com', email=f'{name}@test.com', password='Test1234x',
        first_name=name.capitalize(), last_name='Linker',
    )


@pytest.mark.django_db
class TestLinkPreview:

    def setup_method(self):
        self.amina = make_user('amina')
        self.brian = make_user('brian')
        self.outsider = make_user('outsider')
        self.ws = Workspace.objects.create(name='Team', created_by=self.amina)
        for u, role in [(self.amina, 'owner'), (self.brian, 'developer')]:
            WorkspaceMember.objects.create(workspace=self.ws, user=u, role=role)
        self.room = ChatRoom.objects.create(name='general', room_type='group', workspace=self.ws, created_by=self.amina)
        self.room.participants.add(self.amina, self.brian)
        self.msg = Message.objects.create(room=self.room, sender=self.amina,
                                          content='Read this https://example.com/post and [the plan](https://plans.example.org/q4)')

    def client_for(self, user):
        c = APIClient()
        c.force_authenticate(user=user)
        return c

    def test_a_link_in_a_message_gets_a_preview_fetched_once(self, monkeypatch):
        calls = []

        def fake(url):
            calls.append(url)
            return {'title': 'A post', 'description': 'About things', 'image': 'https://example.com/p.png', 'site_name': 'Example'}
        monkeypatch.setattr(unfurl, 'read_preview', fake)

        brian = self.client_for(self.brian)
        res = preview(brian, self.msg.id, 'https://example.com/post')
        assert res.status_code == 200, res.data
        assert res.data['data'] == {'url': 'https://example.com/post', 'title': 'A post', 'description': 'About things',
                                    'image': 'https://example.com/p.png', 'site_name': 'Example'}
        # A named link works too, and asking again uses the kept copy.
        assert preview(brian, self.msg.id, 'https://plans.example.org/q4').status_code == 200
        preview(self.client_for(self.amina), self.msg.id, 'https://example.com/post')
        assert calls == ['https://example.com/post', 'https://plans.example.org/q4']
        assert LinkPreview.objects.count() == 2

    def test_a_page_without_a_preview_says_so_quietly(self, monkeypatch):
        def fail(url):
            raise unfurl.Blocked('nothing to show')
        monkeypatch.setattr(unfurl, 'read_preview', fail)
        res = preview(self.client_for(self.brian), self.msg.id, 'https://example.com/post')
        assert res.status_code == 200
        assert res.data['data'] is None

    def test_only_links_in_messages_you_can_see(self, monkeypatch):
        monkeypatch.setattr(unfurl, 'read_preview', lambda url: {'title': 'x', 'description': '', 'image': '', 'site_name': 'x'})
        outsider = self.client_for(self.outsider)
        assert preview(outsider, self.msg.id, 'https://example.com/post').status_code == 404
        # A link that isn't in the message can't be fetched through it.
        brian = self.client_for(self.brian)
        assert preview(brian, self.msg.id, 'https://elsewhere.example.net/').status_code == 400
        assert preview(APIClient(), self.msg.id, 'https://example.com/post').status_code in (401, 403)

    def test_private_and_internal_addresses_are_never_fetched(self):
        msg = Message.objects.create(room=self.room, sender=self.amina,
                                     content='http://127.0.0.1:8000/admin/ http://169.254.169.254/latest/ http://localhost/x http://10.1.2.3/')
        brian = self.client_for(self.brian)
        for url in ['http://127.0.0.1:8000/admin/', 'http://169.254.169.254/latest/', 'http://localhost/x', 'http://10.1.2.3/']:
            res = preview(brian, msg.id, url)
            assert res.status_code in (200, 400), url
            assert not (res.data or {}).get('data'), url

    def test_the_address_checks(self):
        for url in ['http://127.0.0.1/', 'http://localhost/', 'http://[::1]/', 'http://10.0.0.5/', 'http://192.168.1.1/',
                    'http://169.254.169.254/', 'ftp://example.com/', 'http://example.com:22/', 'http://user:pw@example.com/',
                    'javascript:alert(1)', '']:
            with pytest.raises(unfurl.Blocked):
                scheme, host, port, path = unfurl.check_url(url)
                unfurl.public_addresses(host, port)

    def test_reading_a_page_head(self):
        html = b'''<html><head><title>Fallback</title>
            <meta property="og:title" content="Launch &amp; learn">
            <meta name="description" content="  Plain   description ">
            <meta property="og:image" content="/img/cover.png">
            <meta property="og:site_name" content="Plans">
            </head><body><meta property="og:title" content="ignored"></body></html>'''
        reader = unfurl.HeadReader()
        reader.feed(unfurl.decode(html, 'text/html; charset=utf-8'))
        assert reader.meta['og:title'] == 'Launch & learn'
        assert unfurl.clean(reader.meta['description'], 300) == 'Plain description'
        assert reader.title.strip() == 'Fallback'
