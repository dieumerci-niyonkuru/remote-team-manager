"""
Work plans are shared by everyone in a workspace: members see them,
owners/managers/developers change them, guests (viewers) only look,
outsiders get nothing, and every change is pushed to the workspace's
websocket group.
"""
from datetime import timedelta

import pytest
from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.workplans.models import WorkPlan, WorkPlanItem
from apps.workspaces.models import ActivityFeed, Workspace, WorkspaceMember


def make_user(name):
    return User.objects.create_user(
        username=f'{name}@test.com', email=f'{name}@test.com', password='Test1234x',
        first_name=name.capitalize(), last_name='Tester',
    )


@pytest.mark.django_db
class TestWorkPlans:

    def setup_method(self):
        self.owner = make_user('owner')
        self.dev = make_user('dev')
        self.dev2 = make_user('devtwo')
        self.guest = make_user('guest')
        self.outsider = make_user('outsider')
        self.ws = Workspace.objects.create(name='Team', created_by=self.owner)
        for user, role in [(self.owner, 'owner'), (self.dev, 'developer'),
                           (self.dev2, 'developer'), (self.guest, 'viewer')]:
            WorkspaceMember.objects.create(workspace=self.ws, user=user, role=role)
        other_ws = Workspace.objects.create(name='Elsewhere', created_by=self.outsider)
        WorkspaceMember.objects.create(workspace=other_ws, user=self.outsider, role='owner')

    def client_for(self, user):
        client = APIClient()
        client.force_authenticate(user=user)
        return client

    def create_plan(self, user=None, **extra):
        body = {'workspace': self.ws.id, 'name': 'December launch', 'duration_days': 7, **extra}
        return self.client_for(user or self.dev).post('/api/work-plans/', body, format='json')

    # ── sharing and access ──────────────────────────────────────────────

    def test_plan_made_by_one_member_is_seen_by_the_others(self):
        res = self.create_plan(self.dev)
        assert res.status_code == 201
        plan = res.json()['data']
        assert plan['created_by_name'] == 'Dev Tester'
        assert plan['status'] == 'planning' and plan['items'] == []

        for viewer in (self.owner, self.dev2, self.guest):
            listed = self.client_for(viewer).get('/api/work-plans/', {'workspace': self.ws.id}).json()['data']
            assert [p['name'] for p in listed] == ['December launch']

    def test_outsiders_cannot_see_or_touch_plans(self):
        plan_id = self.create_plan().json()['data']['id']
        client = self.client_for(self.outsider)
        assert client.get('/api/work-plans/', {'workspace': self.ws.id}).json()['data'] == []
        assert client.get(f'/api/work-plans/{plan_id}/').status_code == 404
        assert client.patch(f'/api/work-plans/{plan_id}/', {'name': 'x'}, format='json').status_code == 404
        assert client.post('/api/work-plan-items/', {'plan': plan_id, 'title': 'x'}, format='json').status_code == 404
        # Nor create a plan in a workspace they're not in.
        res = client.post('/api/work-plans/', {'workspace': self.ws.id, 'name': 'Sneaky'}, format='json')
        assert res.status_code == 404
        assert not WorkPlan.objects.filter(name='Sneaky').exists()

    def test_guests_can_look_but_not_change(self):
        plan_id = self.create_plan().json()['data']['id']
        guest = self.client_for(self.guest)
        assert guest.get(f'/api/work-plans/{plan_id}/').status_code == 200
        assert self.create_plan(self.guest).status_code == 403
        assert guest.patch(f'/api/work-plans/{plan_id}/', {'status': 'active'}, format='json').status_code == 403
        assert guest.post('/api/work-plan-items/', {'plan': plan_id, 'title': 'x'}, format='json').status_code == 403
        assert guest.delete(f'/api/work-plans/{plan_id}/').status_code == 403

    def test_requires_login(self):
        assert APIClient().get('/api/work-plans/').status_code == 401

    # ── plans ───────────────────────────────────────────────────────────

    def test_starting_a_plan_sets_its_dates_and_logs_activity(self):
        plan_id = self.create_plan().json()['data']['id']
        res = self.client_for(self.dev2).patch(f'/api/work-plans/{plan_id}/', {'status': 'active'}, format='json')
        assert res.status_code == 200
        data = res.json()['data']
        today = timezone.localdate()
        assert data['start_date'] == today.isoformat()
        assert data['end_date'] == (today + timedelta(days=7)).isoformat()
        actions = list(ActivityFeed.objects.filter(object_type='work plan').values_list('action', flat=True))
        assert sorted(actions) == ['created', 'started']

    def test_plans_cannot_be_moved_to_another_workspace(self):
        plan_id = self.create_plan().json()['data']['id']
        other = Workspace.objects.get(name='Elsewhere')
        self.client_for(self.dev).patch(f'/api/work-plans/{plan_id}/', {'workspace': other.id}, format='json')
        assert WorkPlan.objects.get(id=plan_id).workspace_id == self.ws.id

    def test_only_the_creator_or_an_admin_can_delete(self):
        plan_id = self.create_plan(self.dev).json()['data']['id']
        assert self.client_for(self.dev2).delete(f'/api/work-plans/{plan_id}/').status_code == 403
        assert self.client_for(self.dev).delete(f'/api/work-plans/{plan_id}/').status_code == 200

        plan_id = self.create_plan(self.dev).json()['data']['id']
        assert self.client_for(self.owner).delete(f'/api/work-plans/{plan_id}/').status_code == 200
        assert not WorkPlan.objects.exists()

    def test_blank_name_is_rejected(self):
        assert self.create_plan(name='   ').status_code == 400

    # ── items ───────────────────────────────────────────────────────────

    def test_items_can_be_added_moved_and_removed(self):
        plan_id = self.create_plan().json()['data']['id']
        client = self.client_for(self.dev)
        first = client.post('/api/work-plan-items/', {
            'plan': plan_id, 'title': 'Write pricing copy', 'size': 'small', 'assignee': self.dev2.id,
        }, format='json')
        assert first.status_code == 201
        item = first.json()['data']
        assert item['assignee_name'] == 'Devtwo Tester' and item['status'] == 'todo' and item['position'] == 0
        second = client.post('/api/work-plan-items/', {'plan': plan_id, 'title': 'Build page'}, format='json').json()['data']
        assert second['position'] == 1

        moved = self.client_for(self.dev2).patch(f"/api/work-plan-items/{item['id']}/", {'status': 'done'}, format='json')
        assert moved.json()['data']['status'] == 'done'

        assert client.delete(f"/api/work-plan-items/{second['id']}/").status_code == 200
        plan = client.get(f'/api/work-plans/{plan_id}/').json()['data']
        assert [(i['title'], i['status']) for i in plan['items']] == [('Write pricing copy', 'done')]

    def test_assignee_must_be_in_the_workspace(self):
        plan_id = self.create_plan().json()['data']['id']
        res = self.client_for(self.dev).post('/api/work-plan-items/', {
            'plan': plan_id, 'title': 'x', 'assignee': self.outsider.id,
        }, format='json')
        assert res.status_code == 400
        res = self.create_plan(items=[{'title': 'y', 'assignee': self.outsider.id}])
        assert res.status_code == 400

    def test_items_cannot_be_moved_into_another_plan(self):
        plan_a = self.create_plan().json()['data']['id']
        plan_b = self.create_plan(name='Other').json()['data']['id']
        item = self.client_for(self.dev).post('/api/work-plan-items/', {'plan': plan_a, 'title': 'x'}, format='json').json()['data']
        self.client_for(self.dev).patch(f"/api/work-plan-items/{item['id']}/", {'plan': plan_b}, format='json')
        assert WorkPlanItem.objects.get(id=item['id']).plan_id == plan_a

    def test_a_plan_can_be_created_with_its_items(self):
        # Used to move plans that were saved in a browser before sharing.
        res = self.create_plan(status='active', items=[
            {'title': 'Old feature', 'kind': 'feature', 'size': 'large', 'status': 'in_progress', 'assignee': self.dev.id},
            {'title': 'Old chore', 'kind': 'upkeep', 'status': 'later'},
        ])
        assert res.status_code == 201
        data = res.json()['data']
        assert [(i['title'], i['position']) for i in data['items']] == [('Old feature', 0), ('Old chore', 1)]
        assert data['start_date'] is not None

    # ── live updates ────────────────────────────────────────────────────

    def test_changes_are_pushed_to_the_workspace_group(self):
        layer = get_channel_layer()
        channel = async_to_sync(layer.new_channel)()
        async_to_sync(layer.group_add)(f'work_plans_{self.ws.id}', channel)

        plan_id = self.create_plan().json()['data']['id']
        event = async_to_sync(layer.receive)(channel)
        assert event['type'] == 'work_plan_update' and event['action'] == 'updated'
        assert event['plan']['name'] == 'December launch'

        self.client_for(self.dev).post('/api/work-plan-items/', {'plan': plan_id, 'title': 'x'}, format='json')
        event = async_to_sync(layer.receive)(channel)
        assert [i['title'] for i in event['plan']['items']] == ['x']

        self.client_for(self.dev).delete(f'/api/work-plans/{plan_id}/')
        event = async_to_sync(layer.receive)(channel)
        assert event == {'type': 'work_plan_update', 'action': 'deleted', 'plan_id': plan_id}
