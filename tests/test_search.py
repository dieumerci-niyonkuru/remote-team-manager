"""
Search: finds tasks, projects, people, notes, wiki pages, files, messages and
channels, but only what the person could open by browsing; plain-words
shortcuts ("my tasks", "overdue"); and the AI helper, which only links real
things and says plainly when it falls back to keyword matches.
"""
import json
from datetime import timedelta
from unittest import mock

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.chat.models import ChatRoom, Message
from apps.communications.models import FileAttachment
from apps.notes.models import Note
from apps.projects.models import Project, Task
from apps.wiki.models import WikiArticle
from apps.workspaces.models import Workspace, WorkspaceMember


def make_user(name, first, last='Tester'):
    return User.objects.create_user(
        username=f'{name}@test.com', email=f'{name}@test.com', password='Test1234x',
        first_name=first, last_name=last,
    )


@pytest.mark.django_db
class TestSearch:

    def setup_method(self):
        self.owner = make_user('owner', 'Olivia', 'Owner')
        self.dev = make_user('dev', 'Devon', 'Builder')
        self.outsider = make_user('outsider', 'Oscar', 'Elsewhere')
        self.ws = Workspace.objects.create(name='Team', created_by=self.owner)
        WorkspaceMember.objects.create(workspace=self.ws, user=self.owner, role='owner')
        WorkspaceMember.objects.create(workspace=self.ws, user=self.dev, role='developer')
        self.other = Workspace.objects.create(name='Elsewhere', created_by=self.outsider)
        WorkspaceMember.objects.create(workspace=self.other, user=self.outsider, role='owner')

        self.project = Project.objects.create(name='Website launch', description='New site', workspace=self.ws, created_by=self.owner)
        now = timezone.now()
        self.late = Task.objects.create(project=self.project, title='Write launch email', assignee=self.dev,
                                        due_date=now - timedelta(days=2), created_by=self.owner)
        self.mine = Task.objects.create(project=self.project, title='Fix signup bug', assignee=self.dev,
                                        due_date=now + timedelta(days=3), created_by=self.owner)
        Task.objects.create(project=self.project, title='Old launch idea', status='done', created_by=self.owner)
        hidden = Project.objects.create(name='Secret launch', workspace=self.other, created_by=self.outsider)
        Task.objects.create(project=hidden, title='Secret launch task', created_by=self.outsider)

        self.channel = ChatRoom.objects.create(name='launch-room', workspace=self.ws, room_type='group')
        self.channel.participants.add(self.owner, self.dev)
        self.msg = Message.objects.create(room=self.channel, sender=self.owner, content='The launch budget is ready')
        private = ChatRoom.objects.create(name='owners-only', workspace=self.ws, room_type='group')
        private.participants.add(self.owner)
        Message.objects.create(room=private, sender=self.owner, content='launch salary numbers')
        dm = ChatRoom.objects.create(room_type='private', name='DM: owner & dev')
        dm.participants.add(self.owner, self.dev)
        Message.objects.create(room=dm, sender=self.owner, content='Can you check the launch photos?')

        WikiArticle.objects.create(workspace=self.ws, title='Launch checklist', content='Steps before launch', author=self.owner)
        Note.objects.create(workspace=self.ws, owner=self.owner, title='Launch thoughts', content='private launch notes')
        Note.objects.create(workspace=self.ws, owner=self.owner, title='Launch plan', content='shared', is_shared=True)
        Note.objects.create(workspace=self.ws, owner=self.dev, title='Launch trash', content='x', trashed_at=timezone.now())
        FileAttachment.objects.create(content_type='workspace', object_id=self.ws.id, file='attachments/launch.csv',
                                      filename='launch-budget.csv', file_size=2048, uploaded_by=self.owner)
        FileAttachment.objects.create(content_type='workspace', object_id=self.other.id, file='attachments/s.csv',
                                      filename='launch-secret.csv', uploaded_by=self.outsider)

    def client_for(self, user):
        client = APIClient()
        client.force_authenticate(user=user)
        return client

    def search(self, user, q, **params):
        res = self.client_for(user).get('/api/search/', {'q': q, **params})
        assert res.status_code == 200, res.content
        return res.json()['data']

    @staticmethod
    def titles(data, kind):
        return [item['title'] for item in data[kind]]

    def test_finds_every_kind_but_only_what_you_can_open(self):
        data = self.search(self.dev, 'launch', workspace=self.ws.id)
        assert self.titles(data, 'tasks')[0] == 'Write launch email'  # open work before done work
        assert 'Secret launch task' not in self.titles(data, 'tasks')
        assert self.titles(data, 'projects') == ['Website launch']
        assert self.titles(data, 'wiki') == ['Launch checklist']
        assert self.titles(data, 'notes') == ['Launch plan']  # not the owner's private note, not trash
        assert self.titles(data, 'files') == ['launch-budget.csv']
        assert self.titles(data, 'channels') == ['#launch-room']
        msgs = {m['snippet']: m for m in data['messages']}
        assert set(msgs) == {'The launch budget is ready', 'Can you check the launch photos?'}  # not owners-only
        assert msgs['Can you check the launch photos?']['subtitle'] == 'Direct message with Olivia Owner'
        assert msgs['The launch budget is ready']['url'] == f'/chat?channel={self.channel.id}&message={self.msg.id}&ws={self.ws.id}'
        task = data['tasks'][0]
        assert task['url'] == f'/tasks?task={self.late.id}&ws={self.ws.id}'
        assert task['assignee_name'] == 'Devon Builder' and task['status_label'] == 'To do'

    def test_every_word_has_to_match(self):
        data = self.search(self.owner, 'launch email', workspace=self.ws.id)
        assert self.titles(data, 'tasks') == ['Write launch email']
        people = self.search(self.owner, 'devon builder', workspace=self.ws.id)['people']
        assert [p['title'] for p in people] == ['Devon Builder']
        assert people[0]['subtitle'] == 'Member · dev@test.com'
        assert people[0]['url'] == f'/team?member={self.dev.id}&ws={self.ws.id}'

    def test_my_tasks_and_overdue_shortcuts(self):
        mine = self.search(self.dev, 'my tasks', workspace=self.ws.id)['tasks']
        assert [t['title'] for t in mine] == ['Write launch email', 'Fix signup bug']
        assert {t['reason'] for t in mine} == {'Assigned to you'}
        late = self.search(self.owner, 'overdue', workspace=self.ws.id)['tasks']
        assert [(t['title'], t['reason']) for t in late] == [('Write launch email', 'Overdue')]
        assert self.search(self.owner, 'my tasks', workspace=self.ws.id)['tasks'] == []

    def test_workspace_must_be_yours(self):
        res = self.client_for(self.dev).get('/api/search/', {'q': 'launch', 'workspace': self.other.id})
        assert res.status_code == 404 and res.json()['detail'] == 'Workspace not found.'
        # Without a workspace it searches all of yours, still never the outsider's.
        data = self.search(self.dev, 'secret')
        assert all(not v for v in data.values())

    def test_types_and_limit(self):
        data = self.search(self.owner, 'launch', workspace=self.ws.id, types='tasks', limit=1)
        assert len(data['tasks']) == 1 and data['projects'] == [] and data['notes'] == []
        assert self.search(self.owner, '  ')['tasks'] == []

    def ask(self, user, q, **extra):
        body = {'q': q, 'workspace': self.ws.id, **extra}
        return self.client_for(user).post('/api/search/ask/', json.dumps(body), content_type='application/json')

    def test_ask_without_ai_says_so_and_returns_keyword_matches(self, settings):
        settings.GEMINI_API_KEY = ''
        pages = [{'to': '/time-tracker', 'label': 'Time Tracker', 'desc': 'Track your time'},
                 {'to': 'javascript:alert(1)', 'label': 'Bad'}, {'to': '//evil.example', 'label': 'Evil'}]
        res = self.ask(self.dev, 'where is the launch checklist', pages=pages)
        assert res.status_code == 200, res.content
        data = res.json()['data']
        assert data['ai'] is False and 'isn’t set up' in data['notice']
        assert 'Launch checklist' in [i['title'] for i in data['items']]
        res = self.ask(self.dev, 'track time', pages=pages)
        assert [i['url'] for i in res.json()['data']['items'] if i['type'] == 'page'] == ['/time-tracker']

    def test_ask_links_only_real_things(self, settings):
        settings.GEMINI_API_KEY = 'test-key'
        reply = json.dumps({'answer': '**Devon** has the late launch email.',
                            'refs': [f'task:{self.late.id}', 'task:999999', 'page:/admin', 'page:/time-tracker']})
        with mock.patch('apps.ai.views.call_gemini', return_value=reply) as gemini:
            res = self.ask(self.owner, 'what is late?', pages=[{'to': '/time-tracker', 'label': 'Time Tracker', 'desc': ''}])
        data = res.json()['data']
        assert data['ai'] is True and data['answer'] == 'Devon has the late launch email.'
        assert [(i['type'], i['id']) for i in data['items']] == [('task', self.late.id), ('page', '/time-tracker')]
        prompt = gemini.call_args[0][0]
        assert 'Write launch email' in prompt and 'Secret launch' not in prompt
        assert 'Fix signup bug' in prompt  # due soon, so questions about dates can be answered

    def test_ask_falls_back_when_ai_fails(self, settings):
        settings.GEMINI_API_KEY = 'test-key'
        with mock.patch('apps.ai.views.call_gemini', side_effect=RuntimeError('down')):
            data = self.ask(self.dev, 'launch budget').json()['data']
        assert data['ai'] is False and 'couldn’t answer' in data['notice']
        assert data['items'], 'keyword matches are still returned'

    def test_ask_checks_the_question(self):
        assert self.ask(self.dev, '   ').status_code == 400
        assert self.ask(self.dev, 'x' * 301).status_code == 400
        res = self.client_for(self.dev).post('/api/search/ask/', {'q': 'hi', 'workspace': self.other.id}, format='json')
        assert res.status_code == 404
