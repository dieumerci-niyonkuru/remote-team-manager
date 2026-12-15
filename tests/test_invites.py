"""
Invitations: only owners and admins invite; links can be shared until they
expire or reach their limit; an email invitation only works for that email;
the join page can preview an invitation without signing in; and nobody can
make or change an invitation to give themselves a bigger role.
"""
from datetime import timedelta

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.notifications.models import Invite, InviteUse, Notification
from apps.workspaces.models import Workspace, WorkspaceMember


def make_user(name, first=None):
    return User.objects.create_user(
        username=f'{name}@test.com', email=f'{name}@test.com', password='Test1234x',
        first_name=first or name.capitalize(), last_name='Tester',
    )


@pytest.mark.django_db
class TestInvites:

    def setup_method(self):
        self.owner = make_user('owner', 'Olivia')
        self.admin = make_user('admin', 'Ada')
        self.dev = make_user('dev', 'Devon')
        self.ws = Workspace.objects.create(name='Team', created_by=self.owner)
        for user, role in [(self.owner, 'owner'), (self.admin, 'manager'), (self.dev, 'developer')]:
            WorkspaceMember.objects.create(workspace=self.ws, user=user, role=role)

    def client_for(self, user=None):
        client = APIClient()
        if user:
            client.force_authenticate(user=user)
        return client

    def link(self, user=None, **body):
        res = self.client_for(user or self.owner).post(
            '/api/invites/generate_link/', {'workspace': self.ws.id, **body}, format='json')
        return res

    def token_of(self, res):
        return res.json()['data']['join_url'].rsplit('/join/', 1)[1]

    def join(self, user, token):
        return self.client_for(user).post('/api/invites/join_by_token/', {'token': token}, format='json')

    def test_nobody_can_make_or_edit_an_invite_directly(self):
        hacker = make_user('hacker')
        res = self.client_for(hacker).post('/api/invites/', {
            'workspace': self.ws.id, 'role': 'owner', 'token': 'mine', 'invited_by': hacker.id,
            'expires_at': (timezone.now() + timedelta(days=1)).isoformat(),
        }, format='json')
        assert res.status_code == 405
        assert not Invite.objects.filter(token='mine').exists()
        invite = Invite.objects.create(workspace=self.ws, email='hacker@test.com', invited_by=self.owner, role='viewer',
                                       token='t1', expires_at=timezone.now() + timedelta(days=1))
        res = self.client_for(hacker).patch(f'/api/invites/{invite.id}/', {'role': 'owner'}, format='json')
        assert res.status_code == 405
        invite.refresh_from_db()
        assert invite.role == 'viewer'
        listed = self.client_for(hacker).get('/api/invites/').json()
        listed = listed.get('data', listed.get('results', listed)) if isinstance(listed, dict) else listed
        assert listed and 'token' not in listed[0]

    def test_only_owners_and_admins_invite(self):
        res = self.link(self.dev)
        assert res.status_code == 403 and res.json()['code'] == 'NOT_ADMIN'
        assert self.link(self.admin, role='owner').status_code == 403
        assert self.link(self.admin, role='member').status_code == 201
        assert self.link(self.owner, role='owner').status_code == 201
        assert self.link(make_user('stranger')).status_code == 404
        assert self.client_for(self.dev).post(f'/api/workspaces/{self.ws.id}/invite/', {'email': 'x@test.com'},
                                              format='json').status_code == 403

    def test_a_shared_link_works_until_its_limit(self):
        res = self.link(role='member', max_uses=2, note='Welcome aboard!')
        assert res.status_code == 201, res.content
        token = self.token_of(res)
        first, second, third = make_user('p1'), make_user('p2'), make_user('p3')
        assert self.join(first, token).status_code == 200
        res = self.join(second, token)
        assert res.status_code == 200 and res.json()['data']['role_label'] == 'Member'
        assert res.json()['data']['workspace']['name'] == 'Team'
        res = self.join(third, token)
        assert res.status_code == 410 and res.json()['code'] == 'FULL'
        invite = Invite.objects.get(token=token)
        assert invite.uses == 2 and invite.accepted
        assert set(InviteUse.objects.filter(invite=invite).values_list('user__email', flat=True)) == {'p1@test.com', 'p2@test.com'}
        again = self.join(first, token)  # already in: fine, nothing changes
        assert again.status_code == 200 and again.json()['data']['already_member'] is True

    def test_an_email_invitation_is_only_for_that_email(self):
        res = self.link(email='New.Person@Test.com', role='guest')
        assert res.status_code == 201, res.content
        token = self.token_of(res)
        res = self.join(make_user('someone'), token)
        assert res.status_code == 403 and res.json()['code'] == 'WRONG_EMAIL'
        assert 'n••••••@test.com' in res.json()['detail']
        invited = make_user('new.person')
        res = self.join(invited, token)
        assert res.status_code == 200, res.content
        assert WorkspaceMember.objects.get(workspace=self.ws, user=invited).role == 'viewer'
        assert self.join(make_user('later'), token).json()['code'] in ('USED', 'WRONG_EMAIL')

    def test_expired_links_stop_working(self):
        token = self.token_of(self.link())
        Invite.objects.filter(token=token).update(expires_at=timezone.now() - timedelta(minutes=1))
        res = self.join(make_user('late'), token)
        assert res.status_code == 410 and res.json()['code'] == 'EXPIRED'

    def test_preview_without_signing_in(self):
        token = self.token_of(self.link(email='fresh@test.com', role='member', note='See you Monday'))
        res = self.client_for().get('/api/invites/preview/', {'token': token})
        assert res.status_code == 200, res.content
        data = res.json()['data']
        assert data['state'] == 'active' and data['workspace']['name'] == 'Team'
        assert data['workspace']['member_count'] == 3 and len(data['workspace']['members']) == 3
        assert data['invited_by']['name'] == 'Olivia Tester' and data['role_label'] == 'Member'
        assert data['email'] == 'fresh@test.com' and data['account_exists'] is False
        assert data['note'] == 'See you Monday' and data['me'] is None
        assert self.client_for().get('/api/invites/preview/', {'token': 'nope'}).status_code == 404
        mine = self.client_for(self.dev).get('/api/invites/preview/', {'token': token}).json()['data']['me']
        assert mine == {'is_member': True, 'email_matches': False}
        Invite.objects.filter(token=token).update(expires_at=timezone.now() - timedelta(days=1))
        data = self.client_for().get('/api/invites/preview/', {'token': token}).json()['data']
        assert data['state'] == 'expired' and 'Olivia Tester' in data['message']

    def test_received_accept_and_decline(self):
        guest = make_user('guest')
        self.link(email='GUEST@test.com', role='member')
        other = Workspace.objects.create(name='Other', created_by=self.admin)
        WorkspaceMember.objects.create(workspace=other, user=self.admin, role='owner')
        self.client_for(self.admin).post('/api/invites/generate_link/', {'workspace': other.id, 'email': 'guest@test.com'}, format='json')
        received = self.client_for(guest).get('/api/invites/received/').json()['data']
        assert sorted(r['workspace_name'] for r in received) == ['Other', 'Team']
        team = next(r for r in received if r['workspace_name'] == 'Team')
        assert team['role_label'] == 'Member' and team['invited_by_name'] == 'Olivia Tester'
        assert self.client_for(guest).post(f"/api/invites/{team['id']}/accept/").status_code == 200
        other_inv = next(r for r in received if r['workspace_name'] == 'Other')
        assert self.client_for(guest).post(f"/api/invites/{other_inv['id']}/reject/").status_code == 200
        assert self.client_for(guest).get('/api/invites/received/').json()['data'] == []
        # The invited person heard about it in the app too.
        assert Notification.objects.filter(recipient=guest, category='invite').count() == 2

    def test_admins_see_invitations_and_who_joined(self):
        token = self.token_of(self.link(role='member'))
        self.join(make_user('joiner', 'Jo'), token)
        res = self.client_for(self.admin).get('/api/invites/sent/', {'workspace': self.ws.id})
        assert res.status_code == 200
        item = res.json()['data'][0]
        assert item['kind'] == 'link' and item['state'] == 'active' and item['uses'] == 1
        assert item['join_url'].endswith(token) and [j['name'] for j in item['joined']] == ['Jo Tester']
        assert self.client_for(self.dev).get('/api/invites/sent/', {'workspace': self.ws.id}).status_code == 403
        # Cancelling a link stops it working.
        assert self.client_for(self.admin).delete(f"/api/invites/{item['id']}/").status_code == 200
        assert self.join(make_user('after'), token).status_code == 404

    def test_links_use_the_site_the_request_came_from(self):
        self.link()
        res = self.client_for(self.owner).get('/api/invites/sent/', {'workspace': self.ws.id},
                                              HTTP_REFERER='https://app.example.com/invitations?x=1')
        assert res.json()['data'][0]['join_url'].startswith('https://app.example.com/join/')
        res = self.client_for(self.owner).post('/api/invites/generate_link/', {'workspace': self.ws.id}, format='json',
                                               HTTP_ORIGIN='https://team.example.org')
        assert res.json()['data']['join_url'].startswith('https://team.example.org/join/')

    def test_inviting_several_emails(self):
        res = self.client_for(self.owner).post('/api/invites/send/', {
            'workspace': self.ws.id, 'emails': 'a@test.com, dev@test.com\nnot-an-email; a@test.com', 'role': 'member',
        }, format='json')
        assert res.status_code == 201, res.content
        data = res.json()['data']
        assert [s['email'] for s in data['sent']] == ['a@test.com']
        assert {s['email']: s['reason'] for s in data['skipped']} == {
            'dev@test.com': 'dev@test.com is already in this workspace.',
            'not-an-email': '“not-an-email” isn’t a valid email address.',
        }
        # Inviting someone again replaces the old invitation.
        self.client_for(self.owner).post('/api/invites/send/', {'workspace': self.ws.id, 'emails': ['a@test.com']}, format='json')
        assert Invite.objects.filter(workspace=self.ws, email='a@test.com').count() == 1

    def test_a_pasted_link_and_the_old_endpoint(self):
        token = self.token_of(self.link())
        res = self.join(make_user('paster'), f'http://localhost:5174/join/{token}')
        assert res.status_code == 200, res.content
        email_token = self.token_of(self.link(email='only@test.com'))
        res = self.client_for(make_user('wrong')).post('/api/workspaces/accept_invite/', {'token': email_token}, format='json')
        assert res.status_code == 403
