"""Project cards: each project in the list says how many tasks it has, how
many are done or overdue, and who is working on it (whoever has tasks in it,
most tasks first). Tasks in the Trash don't count, and the people list carries
names and pictures, never email addresses."""
from datetime import timedelta

import pytest
from django.db import connection
from django.test.utils import CaptureQueriesContext
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.projects.models import Project, Task
from apps.workspaces.models import Workspace, WorkspaceMember


def make_user(name):
    return User.objects.create_user(username=f'{name}@cards.test', email=f'{name}@cards.test', password='Test1234x',
                                    first_name=name.title(), last_name='Card')


def rows(res):
    data = res.data
    if isinstance(data, dict) and 'data' in data:
        data = data['data']
    if isinstance(data, dict) and 'results' in data:
        data = data['results']
    return data


@pytest.mark.django_db
class TestProjectCards:

    def setup_method(self):
        self.client = APIClient()
        self.owner = make_user('owner')
        self.ann = make_user('ann')
        self.ben = make_user('ben')
        self.outsider = make_user('outsider')
        self.ws = Workspace.objects.create(name='Cards WS', created_by=self.owner)
        for user, role in ((self.owner, 'owner'), (self.ann, 'developer'), (self.ben, 'developer')):
            WorkspaceMember.objects.create(workspace=self.ws, user=user, role=role)
        self.project = Project.objects.create(name='Website', workspace=self.ws, created_by=self.owner)
        now = timezone.now()
        add = lambda **kw: Task.objects.create(project=self.project, created_by=self.owner, title=kw.pop('title', 'Task'), **kw)
        add(assignee=self.ann, status='done')
        add(assignee=self.ann, status='in_progress', due_date=now + timedelta(days=3))
        add(assignee=self.ann, status='todo')
        add(assignee=self.ben, status='todo', due_date=now - timedelta(days=1))   # overdue
        add(status='done', due_date=now - timedelta(days=5))                      # done: not overdue
        trashed = add(assignee=self.outsider, status='todo', due_date=now - timedelta(days=2))
        trashed.trashed_at = now
        trashed.save(update_fields=['trashed_at'])

    def card(self, user=None, project=None):
        self.client.force_authenticate(user=user or self.owner)
        res = self.client.get(f'/api/projects/?workspace={self.ws.id}')
        assert res.status_code == 200, res.data
        target = (project or self.project).id
        return next(p for p in rows(res) if p['id'] == target)

    def test_counts(self):
        card = self.card()
        assert card['task_count'] == 5
        assert card['done_count'] == 2
        assert card['overdue_count'] == 1

    def test_people_most_tasks_first(self):
        card = self.card()
        assert [p['id'] for p in card['people']] == [self.ann.id, self.ben.id]
        assert [p['tasks'] for p in card['people']] == [3, 1]
        assert card['people_count'] == 2
        assert card['people'][0]['first_name'] == 'Ann'

    def test_people_carry_no_email_or_username(self):
        for person in self.card()['people']:
            assert set(person) == {'id', 'first_name', 'last_name', 'avatar_url', 'tasks'}
            assert '@' not in str(person)

    def test_trashed_tasks_left_out(self):
        card = self.card()
        assert self.outsider.id not in [p['id'] for p in card['people']]
        assert card['task_count'] == 5

    def test_members_see_the_same_card(self):
        card = self.card(user=self.ben)
        assert card['task_count'] == 5 and card['people_count'] == 2

    def test_empty_project(self):
        empty = Project.objects.create(name='Empty', workspace=self.ws, created_by=self.owner)
        card = self.card(project=empty)
        assert (card['task_count'], card['done_count'], card['overdue_count']) == (0, 0, 0)
        assert card['people'] == [] and card['people_count'] == 0

    def test_only_first_eight_faces(self):
        crowd = Project.objects.create(name='Crowd', workspace=self.ws, created_by=self.owner)
        for i in range(10):
            person = make_user(f'p{i}')
            WorkspaceMember.objects.create(workspace=self.ws, user=person, role='developer')
            Task.objects.create(project=crowd, created_by=self.owner, title=f'T{i}', assignee=person)
        card = self.card(project=crowd)
        assert len(card['people']) == 8
        assert card['people_count'] == 10

    def test_new_project_comes_back_with_zero_counts(self):
        self.client.force_authenticate(user=self.owner)
        res = self.client.post('/api/projects/', {'name': 'Fresh', 'workspace': self.ws.id}, format='json')
        assert res.status_code == 201, res.data
        data = res.data['data']
        assert data['task_count'] == 0 and data['people'] == []

    def test_list_queries_dont_grow_with_projects(self):
        self.client.force_authenticate(user=self.owner)
        with CaptureQueriesContext(connection) as one:
            self.client.get(f'/api/projects/?workspace={self.ws.id}')
        for i in range(5):
            extra = Project.objects.create(name=f'More {i}', workspace=self.ws, created_by=self.owner)
            Task.objects.create(project=extra, created_by=self.owner, title='x', assignee=self.ben)
        with CaptureQueriesContext(connection) as six:
            res = self.client.get(f'/api/projects/?workspace={self.ws.id}')
        assert len(rows(res)) == 6
        assert len(six.captured_queries) <= len(one.captured_queries) + 1

    def test_outsiders_dont_see_it(self):
        self.client.force_authenticate(user=self.outsider)
        res = self.client.get(f'/api/projects/?workspace={self.ws.id}')
        assert res.status_code in (200, 403)
        if res.status_code == 200:
            assert all(p['id'] != self.project.id for p in rows(res))
