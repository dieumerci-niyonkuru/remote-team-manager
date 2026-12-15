"""
Notepad: notes are private to the person who wrote them, can be shared with
the workspace to read (only the owner edits), go to a trash before they're
deleted for good, and guests can keep notes but can't share them.
"""
from datetime import timedelta

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.notes.models import Note
from apps.workspaces.models import Workspace, WorkspaceMember


def make_user(name):
    return User.objects.create_user(
        username=f'{name}@test.com', email=f'{name}@test.com', password='Test1234x',
        first_name=name.capitalize(), last_name='Writer',
    )


@pytest.mark.django_db
class TestNotepad:

    def setup_method(self):
        self.owner = make_user('owner')
        self.dev = make_user('dev')
        self.guest = make_user('guest')
        self.outsider = make_user('outsider')
        self.ws = Workspace.objects.create(name='Team', created_by=self.owner)
        for user, role in [(self.owner, 'owner'), (self.dev, 'developer'), (self.guest, 'viewer')]:
            WorkspaceMember.objects.create(workspace=self.ws, user=user, role=role)
        other = Workspace.objects.create(name='Elsewhere', created_by=self.outsider)
        WorkspaceMember.objects.create(workspace=other, user=self.outsider, role='owner')

    def client_for(self, user):
        client = APIClient()
        client.force_authenticate(user=user)
        return client

    def write(self, user=None, **fields):
        body = {'workspace': self.ws.id, 'title': 'Launch plan', 'content': '# Launch\n- [x] Draft\n- [ ] Review', **fields}
        return self.client_for(user or self.dev).post('/api/notes/', body, format='json')

    def listing(self, user, **params):
        res = self.client_for(user).get('/api/notes/', {'workspace': self.ws.id, **params})
        assert res.status_code == 200, res.content
        return res.json()['data']

    def test_a_new_note_is_private(self):
        res = self.write(tags=['#Plans', 'plans', ' launch '])
        assert res.status_code == 201, res.content
        note = res.json()['data']
        assert note['is_mine'] is True and note['is_shared'] is False
        assert note['tags'] == ['Plans', 'launch']  # cleaned and deduped
        assert (note['checklist_done'], note['checklist_total']) == (1, 2)
        assert [n['title'] for n in self.listing(self.dev)] == ['Launch plan']
        assert self.listing(self.owner) == []
        assert self.listing(self.owner, scope='shared') == []
        # Not even the workspace owner can open someone's private note.
        assert self.client_for(self.owner).get(f"/api/notes/{note['id']}/").status_code == 404

    def test_shared_notes_are_read_only_for_others(self):
        note = self.write(is_shared=True).json()['data']
        shared = self.listing(self.owner, scope='shared')
        assert [n['id'] for n in shared] == [note['id']]
        assert shared[0]['is_mine'] is False and shared[0]['owner_name'] == 'Dev Writer'
        owner = self.client_for(self.owner)
        res = owner.patch(f"/api/notes/{note['id']}/", {'title': 'Mine now'}, format='json')
        assert res.status_code == 403
        assert 'Make a copy' in res.json()['detail']
        assert owner.post(f"/api/notes/{note['id']}/trash/").status_code == 403
        assert owner.delete(f"/api/notes/{note['id']}/").status_code == 403
        # ...but they can copy it into their own notes and change the copy.
        copy = owner.post(f"/api/notes/{note['id']}/duplicate/").json()['data']
        assert copy['title'] == 'Launch plan (copy)' and copy['is_mine'] and not copy['is_shared']
        assert owner.patch(f"/api/notes/{copy['id']}/", {'title': 'My plan'}, format='json').status_code == 200
        assert Note.objects.get(pk=note['id']).title == 'Launch plan'

    def test_sharing_and_unsharing_says_what_changed(self):
        note = self.write().json()['data']
        client = self.client_for(self.dev)
        res = client.patch(f"/api/notes/{note['id']}/", {'is_shared': True}, format='json')
        assert 'everyone in the workspace' in res.json()['message']
        res = client.patch(f"/api/notes/{note['id']}/", {'is_shared': False}, format='json')
        assert 'only you' in res.json()['message']
        res = client.patch(f"/api/notes/{note['id']}/", {'content': 'Edited'}, format='json')
        assert 'message' not in res.json()

    def test_guests_keep_private_notes_but_cant_share(self):
        assert self.write(user=self.guest).status_code == 201
        res = self.write(user=self.guest, is_shared=True)
        assert res.status_code == 403
        assert "can’t share" in res.json()['detail']
        note = Note.objects.get(owner=self.guest)
        res = self.client_for(self.guest).patch(f'/api/notes/{note.id}/', {'is_shared': True}, format='json')
        assert res.status_code == 403
        assert Note.objects.get(pk=note.id).is_shared is False

    def test_outsiders_see_nothing(self):
        note = self.write(is_shared=True).json()['data']
        outsider = self.client_for(self.outsider)
        assert outsider.get('/api/notes/', {'workspace': self.ws.id}).status_code == 404
        assert outsider.get(f"/api/notes/{note['id']}/").status_code == 404
        assert outsider.post(f"/api/notes/{note['id']}/duplicate/").status_code == 404
        res = outsider.post('/api/notes/', {'workspace': self.ws.id, 'title': 'Sneaky'}, format='json')
        assert res.status_code == 404
        assert self.client_for(self.dev).get('/api/notes/').status_code == 400  # workspace is required

    def test_a_note_stays_in_its_workspace(self):
        note = self.write().json()['data']
        other = Workspace.objects.get(name='Elsewhere')
        self.client_for(self.dev).patch(f"/api/notes/{note['id']}/", {'workspace': other.id, 'title': 'Moved?'}, format='json')
        moved = Note.objects.get(pk=note['id'])
        assert moved.workspace_id == self.ws.id and moved.title == 'Moved?'

    def test_trash_restore_and_delete_for_good(self):
        note = self.write(is_shared=True).json()['data']
        client = self.client_for(self.dev)
        res = client.post(f"/api/notes/{note['id']}/trash/")
        assert res.status_code == 200 and '30 days' in res.json()['message']
        assert self.listing(self.dev) == []
        assert [n['id'] for n in self.listing(self.dev, scope='trash')] == [note['id']]
        # A shared note in the trash disappears for everyone else.
        assert self.listing(self.owner, scope='shared') == []
        assert client.patch(f"/api/notes/{note['id']}/", {'title': 'x'}, format='json').status_code == 400
        client.post(f"/api/notes/{note['id']}/restore/")
        assert [n['id'] for n in self.listing(self.dev)] == [note['id']]
        client.post(f"/api/notes/{note['id']}/trash/")
        res = client.post('/api/notes/empty_trash/', {'workspace': self.ws.id}, format='json')
        assert res.json()['data'] == {'deleted': 1}
        assert not Note.objects.filter(pk=note['id']).exists()

    def test_old_trash_is_cleared_after_30_days(self):
        old = Note.objects.create(workspace=self.ws, owner=self.dev, title='Old',
                                  trashed_at=timezone.now() - timedelta(days=31))
        recent = Note.objects.create(workspace=self.ws, owner=self.dev, title='Recent',
                                     trashed_at=timezone.now() - timedelta(days=2))
        assert [n['id'] for n in self.listing(self.dev, scope='trash')] == [recent.id]
        assert not Note.objects.filter(pk=old.id).exists()

    def test_search_tags_and_pinned_first(self):
        self.write(title='Groceries', content='milk', tags=['home'])
        self.write(title='Sprint notes', content='Ship the search box', tags=['work'])
        pinned = self.write(title='Read me first', content='', is_pinned=True).json()['data']
        assert self.listing(self.dev)[0]['id'] == pinned['id']
        assert [n['title'] for n in self.listing(self.dev, q='search')] == ['Sprint notes']
        assert [n['title'] for n in self.listing(self.dev, tag='HOME')] == ['Groceries']

    def test_text_is_kept_exactly(self):
        content = '    indented code\n- [ ] '
        note = self.write(content=content).json()['data']
        assert note['content'] == content
        res = self.client_for(self.dev).patch(f"/api/notes/{note['id']}/", {'content': 'Hello \n\n'}, format='json')
        assert Note.objects.get(pk=note['id']).content == 'Hello \n\n'

    def test_limits(self):
        res = self.write(content='x' * 100_001)
        assert res.status_code == 400 and 'too long' in res.json()['content'][0]
        res = self.write(tags=[f'tag{i}' for i in range(11)])
        assert res.status_code == 400 and 'Up to 10 tags' in res.json()['tags'][0]
        res = self.write(title='y' * 201)
        assert res.status_code == 400
        res = self.client_for(self.dev).post('/api/notes/', {'title': 'No workspace'}, format='json')
        assert res.status_code == 400
