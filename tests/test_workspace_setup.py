"""
New workspaces: the setup questions are saved, the chosen template creates
real starter projects, tasks and channels, owners and admins can add or
change the workspace picture, and the AI suggestion only ever picks a real
template (and says so when it can't help).
"""
import io
import json
from datetime import timedelta
from unittest import mock

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from django.utils import timezone
from PIL import Image
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.chat.models import ChatRoom
from apps.notifications.models import Invite
from apps.projects.models import Project, Task
from apps.workspaces.models import Workspace, WorkspaceMember


def make_user(name):
    return User.objects.create_user(username=f'{name}@test.com', email=f'{name}@test.com', password='Test1234x',
                                    first_name=name.capitalize(), last_name='Tester')


def picture(name='logo.png', size=(64, 64)):
    buf = io.BytesIO()
    Image.new('RGB', size, '#1976D2').save(buf, 'PNG')
    return SimpleUploadedFile(name, buf.getvalue(), content_type='image/png')


@pytest.mark.django_db
class TestWorkspaceSetup:

    def setup_method(self):
        self.owner = make_user('owner')

    def client_for(self, user):
        client = APIClient()
        client.force_authenticate(user=user)
        return client

    def create(self, user=None, **body):
        payload = {'name': 'Acme', **body}
        return self.client_for(user or self.owner).post('/api/workspaces/', payload, format='json')

    def test_a_template_sets_up_real_work(self):
        res = self.create(name=' Acme Engineering ', template='software', kind='company', team_size='11-50',
                          industry='Software', purposes=['projects', 'chat', 'projects'])
        assert res.status_code == 201, res.content
        data = res.json()['data']
        assert data['name'] == 'Acme Engineering' and data['role'] == 'owner'
        assert data['kind'] == 'company' and data['purposes'] == ['projects', 'chat']
        assert data['setup'] == {'projects': 2, 'tasks': 7, 'channels': ['general', 'dev', 'releases']}
        ws = Workspace.objects.get(id=data['id'])
        assert sorted(Project.objects.filter(workspace=ws).values_list('name', flat=True)) == ['Bugs and fixes', 'Product roadmap']
        tasks = Task.objects.filter(project__workspace=ws)
        assert tasks.count() == 7 and tasks.filter(due_date__isnull=False).count() == 2
        assert tasks.filter(due_date__gt=timezone.now(), due_date__lt=timezone.now() + timedelta(days=6)).count() == 2
        general = ChatRoom.objects.get(workspace=ws, name='general')
        assert general.room_type == 'workspace' and list(general.participants.all()) == [self.owner]
        assert ChatRoom.objects.get(workspace=ws, name='dev').room_type == 'group'

    def test_blank_is_just_a_general_channel(self):
        data = self.create().json()['data']
        assert data['setup'] == {'projects': 0, 'tasks': 0, 'channels': ['general']}

    def test_answers_are_checked(self):
        assert self.create(name='  ').json()['name'] == ['Give the workspace a name.']
        assert self.create(template='nope').status_code == 400
        assert self.create(team_size='lots').status_code == 400
        assert self.create(purposes=['dancing']).status_code == 400
        assert self.create(kind='alien').status_code == 400

    def test_workspace_picture(self, settings, tmp_path):
        settings.MEDIA_ROOT = tmp_path
        res = self.client_for(self.owner).post('/api/workspaces/', {'name': 'Pics', 'logo': picture()}, format='multipart')
        assert res.status_code == 201, res.content
        data = res.json()['data']
        assert data['logo_url'] and data['logo_url'].endswith('.png')
        wid = data['id']
        admin, dev = make_user('admin'), make_user('dev')
        WorkspaceMember.objects.create(workspace_id=wid, user=admin, role='manager')
        WorkspaceMember.objects.create(workspace_id=wid, user=dev, role='developer')
        res = self.client_for(admin).patch(f'/api/workspaces/{wid}/', {'logo': picture('new.png')}, format='multipart')
        assert res.status_code == 200 and res.json()['logo_url'].endswith('.png')
        assert self.client_for(dev).patch(f'/api/workspaces/{wid}/', {'logo': picture()}, format='multipart').status_code == 403
        res = self.client_for(admin).patch(f'/api/workspaces/{wid}/', {'remove_logo': True}, format='json')
        assert res.status_code == 200 and res.json()['logo_url'] is None
        bad = SimpleUploadedFile('x.png', b'not an image', content_type='image/png')
        assert self.client_for(admin).patch(f'/api/workspaces/{wid}/', {'logo': bad}, format='multipart').status_code == 400

    def test_the_template_cannot_change_later(self):
        wid = self.create(template='marketing').json()['data']['id']
        res = self.client_for(self.owner).patch(f'/api/workspaces/{wid}/', {'template': 'software', 'name': 'Renamed'}, format='json')
        assert res.status_code == 200
        ws = Workspace.objects.get(id=wid)
        assert ws.template == 'marketing' and ws.name == 'Renamed'

    def test_template_catalog_recommends_by_answers(self):
        res = self.client_for(self.owner).get('/api/workspaces/templates/', {'kind': 'school', 'purposes': 'school,chat'})
        data = res.json()['data']
        assert len(data['templates']) >= 20 and data['templates'][0]['id'] == 'blank'
        assert data['recommended'][0] == 'group-project'
        software = next(t for t in data['templates'] if t['id'] == 'software')
        assert software['task_count'] == 7 and software['projects'][0] == {'name': 'Product roadmap', 'tasks': 4}

    def test_ai_suggestion(self, settings):
        settings.GEMINI_API_KEY = ''
        res = self.client_for(self.owner).post('/api/workspaces/suggest/', {'kind': 'school', 'purposes': ['school']}, format='json')
        data = res.json()['data']
        assert data['ai'] is False and data['template'] == 'group-project' and 'aren’t set up' in data['notice']
        settings.GEMINI_API_KEY = 'test-key'
        reply = json.dumps({'template': 'classroom', 'name': '**Year 9 Science**', 'description': 'Lessons and homework.', 'reason': 'You teach.'})
        with mock.patch('apps.ai.views.call_gemini', return_value=reply) as gemini:
            data = self.client_for(self.owner).post('/api/workspaces/suggest/', {
                'kind': 'school', 'school_role': 'teacher', 'school': 'Hill School', 'about': 'my science class'}, format='json').json()['data']
        assert data == {'ai': True, 'template': 'classroom', 'name': 'Year 9 Science', 'description': 'Lessons and homework.', 'reason': 'You teach.'}
        assert 'Hill School' in gemini.call_args[0][0]
        with mock.patch('apps.ai.views.call_gemini', return_value=json.dumps({'template': 'made-up', 'name': 'X'})):
            data = self.client_for(self.owner).post('/api/workspaces/suggest/', {'kind': 'startup'}, format='json').json()['data']
        assert data['template'] == 'startup'  # never a template that doesn't exist
        with mock.patch('apps.ai.views.call_gemini', side_effect=RuntimeError('down')):
            data = self.client_for(self.owner).post('/api/workspaces/suggest/', {'kind': 'startup'}, format='json').json()['data']
        assert data['ai'] is False and 'couldn’t answer' in data['notice']

    def test_people_who_join_are_in_general(self):
        wid = self.create(template='team-hub').json()['data']['id']
        invite = Invite.objects.create(workspace_id=wid, invited_by=self.owner, role='developer', token='tok-general',
                                       expires_at=timezone.now() + timedelta(days=1))
        newcomer = make_user('newcomer')
        assert self.client_for(newcomer).post('/api/invites/join_by_token/', {'token': invite.token}, format='json').status_code == 200
        assert newcomer in ChatRoom.objects.get(workspace_id=wid, name='general').participants.all()
        assert newcomer not in ChatRoom.objects.get(workspace_id=wid, name='random').participants.all()
