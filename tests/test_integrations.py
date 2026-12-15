"""
Connected apps are real: connecting checks the connection (a test message
for Slack/webhooks/email, an API check for GitHub/Notion), team events are
delivered afterwards, secrets never come back to the browser, only admins
manage them, and webhooks can't be pointed inside a private network.
Outside services are faked here; nothing leaves the machine.
"""
import hashlib
import hmac
import json
import socket

import pytest
from django.core import mail
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.integrations import providers
from apps.integrations.models import Integration
from apps.projects.models import Project
from apps.workspaces.models import Workspace, WorkspaceMember

SLACK_URL = 'https://hooks.slack.com/services/T000/B000/abcdefghijklmnop'


class FakeResponse:
    def __init__(self, status=200, body=None):
        self.status_code = status
        self._body = body or {}

    def json(self):
        return self._body


@pytest.fixture
def outside(monkeypatch):
    """Record every outgoing HTTP call and answer it like the real service."""
    calls = []
    answers = {}

    def fake_request(method, url, **kwargs):
        calls.append({'method': method, 'url': url, **kwargs})
        for prefix, response in answers.items():
            if url.startswith(prefix):
                return response
        return FakeResponse(200)

    def fake_dns(host, *args, **kwargs):
        ip = '10.0.0.5' if host.endswith('.internal') else '93.184.216.34'
        return [(socket.AF_INET, socket.SOCK_STREAM, 6, '', (ip, 443))]

    monkeypatch.setattr(providers.requests, 'request', fake_request)
    monkeypatch.setattr(providers.socket, 'getaddrinfo', fake_dns)
    return calls, answers


def make_user(name):
    return User.objects.create_user(username=f'{name}@test.com', email=f'{name}@test.com', password='Test1234x',
                                    first_name=name.capitalize(), last_name='Tester')


@pytest.mark.django_db
class TestConnectedApps:

    def setup_method(self):
        self.owner = make_user('owner')
        self.dev = make_user('dev')
        self.ws = Workspace.objects.create(name='Team', created_by=self.owner)
        WorkspaceMember.objects.create(workspace=self.ws, user=self.owner, role='owner')
        WorkspaceMember.objects.create(workspace=self.ws, user=self.dev, role='developer')
        self.project = Project.objects.create(name='Website', workspace=self.ws, created_by=self.owner)

    def client_for(self, user):
        c = APIClient()
        c.force_authenticate(user=user)
        return c

    def connect(self, kind, config, user=None):
        return self.client_for(user or self.owner).post(
            '/api/integrations/', {'workspace': self.ws.id, 'type': kind, 'config': config}, format='json')

    def test_slack_sends_a_test_message_and_hides_the_url(self, outside):
        calls, _ = outside
        res = self.connect('slack', {'webhook_url': SLACK_URL, 'channel_label': '#team'})
        assert res.status_code == 201, res.content
        assert res.json()['message'] == 'Test message sent to Slack.'
        assert calls[0]['url'] == SLACK_URL and 'RemoTeam is connected to Team' in calls[0]['json']['text']
        settings = res.json()['data']['settings']
        assert SLACK_URL not in json.dumps(res.json())
        assert settings['webhook_url'].startswith('••••') and settings['has_webhook_url'] is True

    def test_team_events_reach_slack(self, outside):
        calls, _ = outside
        self.connect('slack', {'webhook_url': SLACK_URL})
        calls.clear()
        res = self.client_for(self.owner).post('/api/tasks/', {
            'title': 'Ship the pricing page', 'project': self.project.id, 'assignee': self.dev.id,
        }, format='json')
        assert res.status_code == 201
        assert len(calls) == 1
        text = calls[0]['json']['text']
        assert 'New task: Ship the pricing page' in text and 'for Dev Tester' in text
        assert '/tasks?task=' in text
        assert Integration.objects.get(type='slack').last_used_at is not None

    def test_only_chosen_events_are_sent(self, outside):
        calls, _ = outside
        self.connect('slack', {'webhook_url': SLACK_URL, 'events': ['task_done']})
        calls.clear()
        self.client_for(self.owner).post('/api/tasks/', {'title': 'Quiet one', 'project': self.project.id}, format='json')
        assert calls == []

    def test_webhooks_are_signed(self, outside):
        calls, _ = outside
        res = self.connect('webhook', {'url': 'https://example.com/hooks/rt', 'secret': 's3cret'})
        assert res.status_code == 201, res.content
        call = calls[0]
        expected = hmac.new(b's3cret', call['data'], hashlib.sha256).hexdigest()
        assert call['headers']['X-RemoTeam-Signature'] == f'sha256={expected}'
        assert json.loads(call['data'])['event'] == 'test'
        assert res.json()['data']['settings']['url'] == 'https://example.com/…'

    def test_webhooks_cannot_point_inside_a_private_network(self, outside):
        res = self.connect('webhook', {'url': 'https://admin.internal/hook'})
        assert res.status_code == 400
        assert 'private network' in res.json()['detail']
        res = self.connect('webhook', {'url': 'http://example.com/hook'})
        assert res.status_code == 400 and 'https://' in res.json()['detail']

    def test_a_failing_service_is_not_saved_and_says_why(self, outside):
        _, answers = outside
        answers['https://hooks.slack.com'] = FakeResponse(404)
        res = self.connect('slack', {'webhook_url': SLACK_URL})
        assert res.status_code == 400
        assert "couldn't find" in res.json()['detail']
        assert not Integration.objects.exists()

    def test_github_token_is_checked_and_repo_shown(self, outside):
        calls, answers = outside
        answers['https://api.github.com/repos/octo/site'] = FakeResponse(200, {
            'full_name': 'octo/site', 'html_url': 'https://github.com/octo/site', 'open_issues_count': 7,
            'stargazers_count': 3, 'private': True, 'pushed_at': '2026-12-14T10:00:00Z'})
        res = self.connect('github', {'token': 'ghp_abcdefghijklmnop', 'repo': 'https://github.com/octo/site'})
        assert res.status_code == 201, res.content
        assert calls[0]['headers']['Authorization'] == 'Bearer ghp_abcdefghijklmnop'
        data = res.json()['data']
        assert data['settings']['details']['open_issues'] == 7
        assert 'ghp_abcdefghijklmnop' not in json.dumps(res.json())

        answers['https://api.github.com/repos/octo/site'] = FakeResponse(401)
        res = self.client_for(self.owner).post(f"/api/integrations/{data['id']}/test/")
        assert res.status_code == 400 and 'turned the token down' in res.json()['detail']
        assert Integration.objects.get(id=data['id']).last_error

    def test_email_goes_to_the_listed_people(self, outside):
        res = self.connect('email', {'recipients': 'lead@example.com, ops@example.com'})
        assert res.status_code == 201, res.content
        assert len(mail.outbox) == 1
        assert sorted(mail.outbox[0].to) == ['lead@example.com', 'ops@example.com']
        assert self.connect('email', {'recipients': 'not-an-email'}).status_code == 400

    def test_only_admins_manage_apps_but_members_see_them(self, outside):
        assert self.connect('slack', {'webhook_url': SLACK_URL}, user=self.dev).status_code == 403
        self.connect('slack', {'webhook_url': SLACK_URL})
        listed = self.client_for(self.dev).get(f'/api/integrations/?workspace={self.ws.id}').json()
        assert [i['type'] for i in listed['data']] == ['slack']
        assert 'webhook_url' not in listed['data'][0]['settings']
        assert len(listed['events']) == 6
        integration_id = listed['data'][0]['id']
        assert self.client_for(self.dev).delete(f'/api/integrations/{integration_id}/').status_code == 403
        assert self.client_for(self.owner).delete(f'/api/integrations/{integration_id}/').status_code == 200

    def test_pausing_stops_delivery_and_editing_keeps_the_secret(self, outside):
        calls, _ = outside
        integration_id = self.connect('slack', {'webhook_url': SLACK_URL}).json()['data']['id']
        owner = self.client_for(self.owner)
        owner.patch(f'/api/integrations/{integration_id}/', {'is_active': False}, format='json')
        calls.clear()
        owner.post('/api/tasks/', {'title': 'While paused', 'project': self.project.id}, format='json')
        assert calls == []

        res = owner.patch(f'/api/integrations/{integration_id}/',
                          {'config': {'webhook_url': '', 'events': ['task_done']}}, format='json')
        assert res.status_code == 200, res.content
        saved = Integration.objects.get(id=integration_id)
        assert saved.config['webhook_url'] == SLACK_URL and saved.config['events'] == ['task_done']
