"""
AI task suggestions and writing help: Gemini when it is configured,
the rule-based fallback when it is not or when the call fails.
Gemini itself is mocked, so these tests never touch the network.
"""
import json
from unittest import mock

import pytest
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.projects.models import Project, Task
from apps.workspaces.models import Workspace, WorkspaceMember


@pytest.mark.django_db
class TestAISuggestionsAndWriting:

    def setup_method(self):
        self.user = User.objects.create_user(
            username='ai@test.com', email='ai@test.com', password='Test1234x',
            first_name='Ada', last_name='Tester',
        )
        self.workspace = Workspace.objects.create(name='AI WS', created_by=self.user)
        WorkspaceMember.objects.create(workspace=self.workspace, user=self.user, role='owner')
        self.project = Project.objects.create(
            name='Website Launch', workspace=self.workspace, created_by=self.user,
        )
        Task.objects.create(title='Write the homepage copy', project=self.project, created_by=self.user)
        self.client = APIClient()
        self.client.force_authenticate(user=self.user)

    def test_suggest_uses_gemini_and_cleans_its_output(self, settings):
        settings.GEMINI_API_KEY = 'test-key'
        reply = json.dumps([
            {'title': 'Draft the launch email', 'description': 'One clear message.',
             'priority': 'HIGH', 'estimated_hours': '3'},
            {'title': 'Pick a send date', 'priority': 'someday', 'estimated_hours': 'soon'},
            {'description': 'no title, should be dropped'},
        ])
        with mock.patch('apps.ai.views.call_gemini', return_value=reply) as gemini:
            res = self.client.post('/api/ai-suggestions/', {
                'prompt': 'Plan the launch email', 'project_id': self.project.id,
            }, format='json')

        assert res.status_code == 200
        data = res.json()['data']
        assert data['source'] == 'gemini'
        assert [t['title'] for t in data['tasks']] == ['Draft the launch email', 'Pick a send date']
        assert data['tasks'][0]['priority'] == 'high'
        assert data['tasks'][0]['estimated_hours'] == 3.0
        assert data['tasks'][1]['priority'] == 'medium'
        assert data['tasks'][1]['estimated_hours'] == 2
        # The project's existing tasks are passed along so they aren't repeated.
        system_prompt = gemini.call_args[0][1]
        assert 'Website Launch' in system_prompt
        assert 'Write the homepage copy' in system_prompt

    def test_suggest_falls_back_when_gemini_fails(self, settings):
        settings.GEMINI_API_KEY = 'test-key'
        with mock.patch('apps.ai.views.call_gemini', side_effect=RuntimeError('quota')):
            res = self.client.post('/api/ai-suggestions/', {'prompt': 'Set up the api'}, format='json')
        assert res.status_code == 200
        data = res.json()['data']
        assert data['source'] == 'rules'
        assert len(data['tasks']) > 0

    def test_suggest_without_key_uses_rules(self, settings):
        settings.GEMINI_API_KEY = ''
        with mock.patch('apps.ai.views.call_gemini') as gemini:
            res = self.client.post('/api/ai-suggestions/', {'prompt': 'Build a dashboard'}, format='json')
        gemini.assert_not_called()
        assert res.json()['data']['source'] == 'rules'

    def test_suggest_requires_a_prompt(self):
        res = self.client.post('/api/ai-suggestions/', {'prompt': '  '}, format='json')
        assert res.status_code == 400

    def test_suggest_ignores_projects_in_other_workspaces(self, settings):
        settings.GEMINI_API_KEY = 'test-key'
        stranger = User.objects.create_user(
            username='x@test.com', email='x@test.com', password='Test1234x')
        other_ws = Workspace.objects.create(name='Other', created_by=stranger)
        secret = Project.objects.create(name='Secret Project', workspace=other_ws, created_by=stranger)
        Task.objects.create(title='Confidential task', project=secret, created_by=stranger)
        with mock.patch('apps.ai.views.call_gemini', return_value='[]') as gemini:
            self.client.post('/api/ai-suggestions/', {
                'prompt': 'Plan it', 'project_id': secret.id,
            }, format='json')
        system_prompt = gemini.call_args[0][1]
        assert 'Secret Project' not in system_prompt
        assert 'Confidential task' not in system_prompt

    def test_write_uses_gemini_for_each_action(self, settings):
        settings.GEMINI_API_KEY = 'test-key'
        with mock.patch('apps.ai.views.call_gemini', return_value='• one\n• two') as gemini:
            res = self.client.post('/api/ai-suggestions/write/', {
                'action': 'bullets', 'text': 'One thing. Two things.',
            }, format='json')
        assert res.status_code == 200
        assert res.json()['data'] == {'result': '• one\n• two', 'source': 'gemini'}
        assert 'bullet' in gemini.call_args[0][1].lower()

    def test_write_falls_back_when_gemini_fails(self, settings):
        settings.GEMINI_API_KEY = 'test-key'
        with mock.patch('apps.ai.views.call_gemini', side_effect=RuntimeError('down')):
            res = self.client.post('/api/ai-suggestions/write/', {
                'action': 'bullets', 'text': 'First point. Second point.',
            }, format='json')
        data = res.json()['data']
        assert data['source'] == 'rules'
        assert data['result'] == '• First point\n• Second point'

    def test_write_requires_text(self):
        res = self.client.post('/api/ai-suggestions/write/', {'text': ''}, format='json')
        assert res.status_code == 400

    def test_write_says_so_when_ai_is_not_set_up(self, settings):
        # No made-up "reviewed for clarity" text: a rewrite needs the AI.
        settings.GEMINI_API_KEY = ''
        res = self.client.post('/api/ai-suggestions/write/', {
            'action': 'improve', 'text': 'pls send the report tmrw',
        }, format='json')
        assert res.status_code == 503
        assert "isn't set up" in res.json()['detail']

    def test_write_reports_a_failed_rewrite(self, settings):
        settings.GEMINI_API_KEY = 'test-key'
        with mock.patch('apps.ai.views.call_gemini', side_effect=RuntimeError('down')):
            res = self.client.post('/api/ai-suggestions/write/', {
                'action': 'summarize', 'text': 'A long meeting about the launch.',
            }, format='json')
        assert res.status_code == 503
        assert 'Try again' in res.json()['detail']

    def test_checklist_and_title_work_without_ai(self, settings):
        settings.GEMINI_API_KEY = ''
        res = self.client.post('/api/ai-suggestions/write/', {
            'action': 'checklist', 'text': 'Email Ana about the budget. Book the room.\n- call the bank',
        }, format='json')
        assert res.json()['data'] == {
            'result': '- [ ] Email Ana about the budget\n- [ ] Book the room\n- [ ] call the bank',
            'source': 'rules',
        }
        res = self.client.post('/api/ai-suggestions/write/', {
            'action': 'title', 'text': 'Launch plan for the new website and the blog. Then more.',
        }, format='json')
        assert res.json()['data']['result'] == 'Launch plan for the new website and the'
