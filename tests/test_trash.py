"""Trash: deleted projects, tasks and wiki pages wait 30 days before they're
deleted for good. Everyone in the workspace sees what's there; the person who
deleted something, or an owner or admin, can restore it or delete it for good."""
from datetime import timedelta

import pytest
from django.core.management import call_command
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.notes.models import Note
from apps.projects.models import Project, Task
from apps.wiki.models import WikiArticle
from apps.workspaces.models import Workspace, WorkspaceMember
from apps.trash.views import GONE, NOT_YOURS, PROJECT_FIRST


def make_user(name):
    return User.objects.create_user(username=f'{name}@trash.test', email=f'{name}@trash.test', password='Test1234x',
                                    first_name=name.title(), last_name='Tester')


def rows(res):
    data = res.data
    if isinstance(data, dict) and 'data' in data:
        data = data['data']
    if isinstance(data, dict) and 'results' in data:
        data = data['results']
    return data


@pytest.mark.django_db
class TestTrash:

    def setup_method(self):
        self.client = APIClient()
        self.owner = make_user('owner')
        self.admin = make_user('admin')
        self.dev = make_user('dev')
        self.dev2 = make_user('devtwo')
        self.outsider = make_user('outsider')
        self.ws = Workspace.objects.create(name='Trash WS', created_by=self.owner)
        for user, role in ((self.owner, 'owner'), (self.admin, 'manager'),
                           (self.dev, 'developer'), (self.dev2, 'developer')):
            WorkspaceMember.objects.create(workspace=self.ws, user=user, role=role)
        self.other = Workspace.objects.create(name='Other WS', created_by=self.outsider)
        WorkspaceMember.objects.create(workspace=self.other, user=self.outsider, role='owner')
        self.project = Project.objects.create(name='Website launch', workspace=self.ws, created_by=self.owner)
        self.task = Task.objects.create(project=self.project, title='Write the copy', created_by=self.owner)

    def as_(self, user):
        self.client.force_authenticate(user=user)
        return self.client

    def trash_list(self, user):
        res = self.as_(user).get(f'/api/trash/?workspace={self.ws.id}')
        assert res.status_code == 200, res.data
        return res.data['data']

    def act(self, user, what, kind, obj_id, workspace=None):
        return self.as_(user).post(f'/api/trash/{what}/', {
            'workspace': workspace or self.ws.id, 'kind': kind, 'id': obj_id}, format='json')

    def page(self, title='Handbook', author=None, parent=None, workspace=None):
        return WikiArticle.objects.create(workspace=workspace or self.ws, title=title, content='Text',
                                          author=author or self.dev, parent=parent)

    def task_ids(self, user):
        return [t['id'] for t in rows(self.as_(user).get(f'/api/tasks/?workspace={self.ws.id}'))]

    # ── Deleting moves things to the Trash ───────────────────────────────
    def test_deleting_a_task_moves_it_to_the_trash(self):
        res = self.as_(self.admin).delete(f'/api/tasks/{self.task.id}/')
        assert res.status_code == 200
        assert 'Trash' in res.data['message']
        assert not Task.objects.filter(pk=self.task.id).exists()
        kept = Task.everything.get(pk=self.task.id)
        assert kept.trashed_at is not None and kept.trashed_by == self.admin
        assert self.task.id not in self.task_ids(self.dev)
        assert self.as_(self.admin).get(f'/api/tasks/{self.task.id}/').status_code == 404

        items = self.trash_list(self.admin)
        assert [(i['kind'], i['id']) for i in items] == [('task', self.task.id)]
        item = items[0]
        assert item['title'] == 'Write the copy'
        assert item['detail'] == 'In Website launch'
        assert item['days_left'] == 30
        assert item['trashed_by'] == {'id': self.admin.id, 'name': 'Admin Tester'}
        assert item['can_restore'] and item['can_delete'] and not item['blocked']
        assert '@' not in str(items)  # names, never email addresses

    def test_restoring_a_task_brings_it_back(self):
        self.as_(self.admin).delete(f'/api/tasks/{self.task.id}/')
        res = self.act(self.admin, 'restore', 'task', self.task.id)
        assert res.status_code == 200, res.data
        task = Task.objects.get(pk=self.task.id)
        assert task.trashed_at is None and task.trashed_by is None
        assert self.task.id in self.task_ids(self.dev)
        assert self.trash_list(self.admin) == []

    def test_days_left_counts_down(self):
        self.as_(self.admin).delete(f'/api/tasks/{self.task.id}/')
        Task.everything.filter(pk=self.task.id).update(trashed_at=timezone.now() - timedelta(days=10, hours=1))
        assert self.trash_list(self.admin)[0]['days_left'] == 20

    # ── Who can do what ──────────────────────────────────────────────────
    def test_members_see_the_trash_but_only_the_deleter_or_an_admin_can_act(self):
        self.as_(self.admin).delete(f'/api/tasks/{self.task.id}/')
        item = self.trash_list(self.dev)[0]
        assert item['id'] == self.task.id
        assert not item['can_restore'] and not item['can_delete']
        res = self.act(self.dev, 'restore', 'task', self.task.id)
        assert res.status_code == 403 and res.data['detail'] == NOT_YOURS
        assert self.act(self.dev, 'delete', 'task', self.task.id).status_code == 403
        assert Task.everything.filter(pk=self.task.id, trashed_at__isnull=False).exists()
        assert self.act(self.owner, 'restore', 'task', self.task.id).status_code == 200

    def test_outsiders_cant_see_or_touch_the_trash(self):
        self.as_(self.admin).delete(f'/api/tasks/{self.task.id}/')
        assert self.as_(self.outsider).get(f'/api/trash/?workspace={self.ws.id}').status_code == 404
        assert self.act(self.outsider, 'restore', 'task', self.task.id).status_code == 404
        # Naming their own workspace doesn't reach this one's things either.
        res = self.act(self.outsider, 'delete', 'task', self.task.id, workspace=self.other.id)
        assert res.status_code == 404 and res.data['detail'] == GONE
        assert Task.everything.filter(pk=self.task.id).exists()

    def test_requests_that_make_no_sense_are_refused(self):
        assert self.act(self.admin, 'restore', 'note', self.task.id).status_code == 400
        assert self.act(self.admin, 'restore', 'task', 'abc').status_code == 400
        res = self.act(self.admin, 'restore', 'task', self.task.id)  # not in the Trash
        assert res.status_code == 404 and res.data['detail'] == GONE
        assert self.as_(self.admin).get('/api/trash/').status_code == 400

    # ── Projects ─────────────────────────────────────────────────────────
    def test_a_deleted_project_takes_its_tasks_and_brings_them_back(self):
        second = Task.objects.create(project=self.project, title='Pick the photos', created_by=self.owner)
        self.as_(self.admin).delete(f'/api/tasks/{self.task.id}/')  # deleted on its own first
        res = self.as_(self.admin).delete(f'/api/projects/{self.project.id}/')
        assert res.status_code == 200, res.data
        assert 'Trash' in res.data['message']
        assert not Project.objects.filter(pk=self.project.id).exists()
        assert not Task.objects.filter(pk=second.id).exists()  # hidden with its project
        assert self.task_ids(self.dev) == []
        ids = [p['id'] for p in rows(self.as_(self.dev).get(f'/api/projects/?workspace={self.ws.id}'))]
        assert self.project.id not in ids

        items = {(i['kind'], i['id']): i for i in self.trash_list(self.admin)}
        assert set(items) == {('project', self.project.id), ('task', self.task.id)}  # not its other tasks
        assert items[('project', self.project.id)]['detail'] == '1 task'
        lone = items[('task', self.task.id)]
        assert lone['blocked'] == PROJECT_FIRST and not lone['can_restore'] and lone['can_delete']
        res = self.act(self.admin, 'restore', 'task', self.task.id)
        assert res.status_code == 400 and res.data['detail'] == PROJECT_FIRST

        assert self.act(self.admin, 'restore', 'project', self.project.id).status_code == 200
        assert self.task_ids(self.dev) == [second.id]  # the task deleted on its own stays in the Trash
        lone = self.trash_list(self.admin)[0]
        assert lone['id'] == self.task.id and lone['can_restore'] and not lone['blocked']

    def test_no_new_tasks_in_a_project_in_the_trash(self):
        self.as_(self.admin).delete(f'/api/projects/{self.project.id}/')
        res = self.as_(self.dev).post('/api/tasks/', {'project': self.project.id, 'title': 'Sneaky'}, format='json')
        assert res.status_code in (400, 403, 404)
        assert not Task.everything.filter(title='Sneaky').exists()

    def test_only_owners_and_admins_delete_projects(self):
        assert self.as_(self.dev).delete(f'/api/projects/{self.project.id}/').status_code == 403
        assert Project.objects.filter(pk=self.project.id).exists()

    # ── Deleting for good ────────────────────────────────────────────────
    def test_delete_for_good(self):
        self.as_(self.admin).delete(f'/api/tasks/{self.task.id}/')
        res = self.act(self.admin, 'delete', 'task', self.task.id)
        assert res.status_code == 200, res.data
        assert not Task.everything.filter(pk=self.task.id).exists()

    def test_deleting_a_project_for_good_deletes_its_tasks(self):
        self.as_(self.owner).delete(f'/api/projects/{self.project.id}/')
        assert self.act(self.owner, 'delete', 'project', self.project.id).status_code == 200
        assert not Project.everything.filter(pk=self.project.id).exists()
        assert not Task.everything.filter(pk=self.task.id).exists()

    def test_emptying_the_trash(self):
        mine = self.page('Mine', author=self.dev)
        theirs = self.page('Theirs', author=self.dev2)
        self.as_(self.dev).delete(f'/api/wiki-articles/{mine.id}/')
        self.as_(self.dev2).delete(f'/api/wiki-articles/{theirs.id}/')
        self.as_(self.admin).delete(f'/api/tasks/{self.task.id}/')

        res = self.as_(self.dev).post('/api/trash/empty/', {'workspace': self.ws.id}, format='json')
        assert res.status_code == 200 and res.data['data']['deleted'] == 1  # only what they deleted
        assert not WikiArticle.everything.filter(pk=mine.id).exists()
        assert WikiArticle.everything.filter(pk=theirs.id).exists()

        res = self.as_(self.owner).post('/api/trash/empty/', {'workspace': self.ws.id}, format='json')
        assert res.status_code == 200 and res.data['data']['deleted'] == 2
        assert self.trash_list(self.owner) == []
        assert not Task.everything.filter(pk=self.task.id).exists()

    # ── After 30 days ────────────────────────────────────────────────────
    def test_things_older_than_30_days_go_for_good_when_the_trash_opens(self):
        self.as_(self.admin).delete(f'/api/tasks/{self.task.id}/')
        Task.everything.filter(pk=self.task.id).update(trashed_at=timezone.now() - timedelta(days=31))
        recent = self.page('Recent')
        self.as_(self.dev).delete(f'/api/wiki-articles/{recent.id}/')
        items = self.trash_list(self.dev)
        assert [(i['kind'], i['id']) for i in items] == [('wiki', recent.id)]
        assert not Task.everything.filter(pk=self.task.id).exists()

    def test_purge_trash_command(self):
        old = timezone.now() - timedelta(days=31)
        self.as_(self.admin).delete(f'/api/tasks/{self.task.id}/')
        Task.everything.filter(pk=self.task.id).update(trashed_at=old)
        note = Note.objects.create(workspace=self.ws, owner=self.dev, title='Old note', trashed_at=old)
        recent = self.page('Recent')
        self.as_(self.dev).delete(f'/api/wiki-articles/{recent.id}/')
        call_command('purge_trash')
        assert not Task.everything.filter(pk=self.task.id).exists()
        assert not Note.objects.filter(pk=note.id).exists()
        assert WikiArticle.everything.filter(pk=recent.id).exists()

    # ── Wiki pages ───────────────────────────────────────────────────────
    def test_the_author_deletes_and_restores_a_wiki_page(self):
        page = self.page('Onboarding', author=self.dev)
        res = self.as_(self.dev).delete(f'/api/wiki-articles/{page.id}/')
        assert res.status_code == 200, res.data
        assert not WikiArticle.objects.filter(pk=page.id).exists()
        assert self.as_(self.dev).get(f'/api/wiki-articles/{page.id}/').status_code == 404
        assert self.act(self.dev2, 'restore', 'wiki', page.id).status_code == 403
        assert self.act(self.dev, 'restore', 'wiki', page.id).status_code == 200
        assert WikiArticle.objects.filter(pk=page.id).exists()

    def test_owners_and_admins_can_delete_any_wiki_page_members_only_their_own(self):
        page = self.page('Policies', author=self.dev)
        assert self.as_(self.dev2).delete(f'/api/wiki-articles/{page.id}/').status_code == 403
        assert WikiArticle.objects.filter(pk=page.id).exists()
        assert self.as_(self.admin).delete(f'/api/wiki-articles/{page.id}/').status_code == 200
        assert WikiArticle.everything.get(pk=page.id).trashed_by == self.admin

    def test_pages_inside_a_deleted_page_move_up(self):
        top = self.page('Top')
        mid = self.page('Mid', parent=top)
        child = self.page('Child', parent=mid)
        self.as_(self.dev).delete(f'/api/wiki-articles/{mid.id}/')
        child.refresh_from_db()
        assert child.parent_id == top.id
        self.as_(self.dev).delete(f'/api/wiki-articles/{top.id}/')
        # Mid's page is in the Trash too, so Mid comes back at the top level.
        assert self.act(self.dev, 'restore', 'wiki', mid.id).status_code == 200
        mid = WikiArticle.objects.get(pk=mid.id)
        assert mid.parent_id is None

    def test_the_wiki_list_can_keep_to_one_workspace(self):
        second = Workspace.objects.create(name='Second WS', created_by=self.dev)
        WorkspaceMember.objects.create(workspace=second, user=self.dev, role='owner')
        here = self.page('Here')
        there = self.page('There', workspace=second)
        everywhere = {a['id'] for a in rows(self.as_(self.dev).get('/api/wiki-articles/'))}
        assert {here.id, there.id} <= everywhere
        only = {a['id'] for a in rows(self.as_(self.dev).get(f'/api/wiki-articles/?workspace={self.ws.id}'))}
        assert here.id in only and there.id not in only
