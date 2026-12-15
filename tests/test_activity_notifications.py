"""
People are told when something happens to them: a task is given to them,
their task is finished or commented on, they are put on a work plan item,
someone joins through their invite. Nobody is told about their own action,
and every notification links to the place where it happened.
"""
from datetime import timedelta

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.notifications.models import Invite, Notification
from apps.projects.models import Project, Task
from apps.workplans.models import WorkPlan
from apps.workspaces.models import Workspace, WorkspaceMember


def make_user(name):
    return User.objects.create_user(
        username=f'{name}@test.com', email=f'{name}@test.com', password='Test1234x',
        first_name=name.capitalize(), last_name='Tester',
    )


@pytest.mark.django_db
class TestActivityNotifications:

    def setup_method(self):
        self.owner = make_user('owner')
        self.dev = make_user('dev')
        self.ws = Workspace.objects.create(name='Team', created_by=self.owner)
        WorkspaceMember.objects.create(workspace=self.ws, user=self.owner, role='owner')
        WorkspaceMember.objects.create(workspace=self.ws, user=self.dev, role='developer')
        self.project = Project.objects.create(name='Website', workspace=self.ws, created_by=self.owner)

    def client_for(self, user):
        client = APIClient()
        client.force_authenticate(user=user)
        return client

    def test_giving_someone_a_task_tells_them_with_a_link_to_it(self):
        res = self.client_for(self.owner).post('/api/tasks/', {
            'title': 'Fix the login page', 'project': self.project.id,
            'assignee': self.dev.id, 'priority': 'high',
        }, format='json')
        assert res.status_code == 201, res.content
        task_id = res.json()['data']['id']

        note = Notification.objects.get(recipient=self.dev)
        assert note.actor_id == self.owner.id
        assert note.category == 'task'
        assert note.verb == 'assigned you "Fix the login page"'
        assert note.description == 'Website'
        assert note.priority == 'high'
        assert note.deep_link == f'/tasks?task={task_id}&ws={self.ws.id}'
        # The person who made the change hears nothing.
        assert not Notification.objects.filter(recipient=self.owner).exists()

    def test_reassigning_tells_the_new_person_only_once(self):
        task = Task.objects.create(title='Write docs', project=self.project, created_by=self.owner)
        owner = self.client_for(self.owner)
        owner.patch(f'/api/tasks/{task.id}/', {'assignee': self.dev.id}, format='json')
        owner.patch(f'/api/tasks/{task.id}/', {'title': 'Write the docs'}, format='json')
        assert Notification.objects.filter(recipient=self.dev).count() == 1

    def test_assigning_yourself_sends_nothing(self):
        self.client_for(self.dev).post('/api/tasks/', {
            'title': 'My own task', 'project': self.project.id, 'assignee': self.dev.id,
        }, format='json')
        assert not Notification.objects.exists()

    def test_finishing_a_task_tells_the_person_who_made_it(self):
        task = Task.objects.create(title='Ship it', project=self.project, created_by=self.owner,
                                   assignee=self.dev)
        self.client_for(self.dev).patch(f'/api/tasks/{task.id}/', {'status': 'done'}, format='json')
        note = Notification.objects.get(recipient=self.owner)
        assert note.verb == 'finished "Ship it"' and note.actor_id == self.dev.id

    def test_comments_reach_the_assignee_and_creator_but_not_the_writer(self):
        task = Task.objects.create(title='Review copy', project=self.project, created_by=self.owner,
                                   assignee=self.dev)
        res = self.client_for(self.owner).post('/api/comments/', {'task': task.id, 'content': 'Looks good!'},
                                               format='json')
        assert res.status_code == 201, res.content
        note = Notification.objects.get(recipient=self.dev)
        assert note.category == 'comment'
        assert note.verb == 'commented on "Review copy"'
        assert note.description == '"Looks good!"'
        assert not Notification.objects.filter(recipient=self.owner).exists()

    def test_work_plan_item_assignment_links_to_the_plan(self):
        plan = WorkPlan.objects.create(workspace=self.ws, name='December', created_by=self.owner)
        res = self.client_for(self.owner).post('/api/work-plan-items/', {
            'plan': plan.id, 'title': 'Pricing page', 'assignee': self.dev.id,
        }, format='json')
        assert res.status_code == 201, res.content
        note = Notification.objects.get(recipient=self.dev)
        assert note.deep_link == f'/sprints?plan={plan.id}&ws={self.ws.id}'
        assert note.description == 'December'

    def test_joining_through_an_invite_tells_the_inviter(self):
        newcomer = make_user('newcomer')
        invite = Invite.objects.create(workspace=self.ws, invited_by=self.owner, role='developer',
                                       token='tok-123', expires_at=timezone.now() + timedelta(days=3))
        res = self.client_for(newcomer).post('/api/invites/join_by_token/', {'token': invite.token}, format='json')
        assert res.status_code == 200, res.content
        note = Notification.objects.get(recipient=self.owner)
        assert note.verb == 'joined Team' and note.actor_id == newcomer.id
        assert note.deep_link == f'/team?ws={self.ws.id}'

    def test_notification_list_and_mark_read(self):
        task = Task.objects.create(title='Ship it', project=self.project, created_by=self.owner)
        self.client_for(self.owner).patch(f'/api/tasks/{task.id}/', {'assignee': self.dev.id}, format='json')
        dev = self.client_for(self.dev)
        items = dev.get('/api/notifications/').json()
        items = items.get('data', items) if isinstance(items, dict) else items
        assert len(items) == 1
        item = items[0]
        assert item['unread'] is True and item['actor_name'] == 'Owner Tester'
        assert item['deep_link'].startswith('/tasks?task=')
        dev.post(f"/api/notifications/{item['id']}/mark_read/")
        assert Notification.objects.get(id=item['id']).unread is False
