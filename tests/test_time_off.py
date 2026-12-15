"""
Time off is shared with the workspace: everyone sees who is away, members
ask for themselves, owners/admins approve or decline, guests only look,
outsiders get nothing. Admins hear about new requests and people hear about
decisions through notifications that open the Time Off page.
"""
from datetime import date, timedelta

import pytest
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.hr.models import LeaveRequest
from apps.notifications.models import Notification
from apps.workspaces.models import Workspace, WorkspaceMember


def make_user(name):
    return User.objects.create_user(
        username=f'{name}@test.com', email=f'{name}@test.com', password='Test1234x',
        first_name=name.capitalize(), last_name='Tester',
    )


def days_from_now(n):
    return (date.today() + timedelta(days=n)).isoformat()


@pytest.mark.django_db
class TestTimeOff:

    def setup_method(self):
        self.owner = make_user('owner')
        self.admin = make_user('admin')
        self.dev = make_user('dev')
        self.guest = make_user('guest')
        self.outsider = make_user('outsider')
        self.ws = Workspace.objects.create(name='Team', created_by=self.owner)
        for user, role in [(self.owner, 'owner'), (self.admin, 'manager'),
                           (self.dev, 'developer'), (self.guest, 'viewer')]:
            WorkspaceMember.objects.create(workspace=self.ws, user=user, role=role)
        other = Workspace.objects.create(name='Elsewhere', created_by=self.outsider)
        WorkspaceMember.objects.create(workspace=other, user=self.outsider, role='owner')

    def client_for(self, user):
        client = APIClient()
        client.force_authenticate(user=user)
        return client

    def ask(self, user=None, **extra):
        body = {'workspace': self.ws.id, 'leave_type': 'vacation',
                'start_date': days_from_now(10), 'end_date': days_from_now(12),
                'reason': 'Family visit', **extra}
        return self.client_for(user or self.dev).post('/api/leave-requests/', body, format='json')

    # ── asking ──────────────────────────────────────────────────────────

    def test_member_asks_and_admins_are_told(self):
        res = self.ask()
        assert res.status_code == 201, res.content
        leave = res.json()['data']
        assert leave['requester'] == self.dev.id
        assert leave['requester_name'] == 'Dev Tester'
        assert leave['status'] == 'pending'
        assert leave['days'] == 3

        told = Notification.objects.filter(category='time_off')
        assert set(told.values_list('recipient_id', flat=True)) == {self.owner.id, self.admin.id}
        note = told.get(recipient=self.owner)
        assert note.actor_id == self.dev.id
        assert note.verb == 'asked for vacation'
        assert note.deep_link == f"/leaves?request={leave['id']}&ws={self.ws.id}"

    def test_everyone_in_the_workspace_sees_who_is_away_but_not_why(self):
        self.ask()
        seen_by_guest = self.client_for(self.guest).get(f'/api/leave-requests/?workspace={self.ws.id}').json()['data']
        assert len(seen_by_guest) == 1
        assert seen_by_guest[0]['requester_name'] == 'Dev Tester'
        assert seen_by_guest[0]['reason'] is None  # private

        seen_by_owner = self.client_for(self.owner).get(f'/api/leave-requests/?workspace={self.ws.id}').json()['data']
        assert seen_by_owner[0]['reason'] == 'Family visit'
        seen_by_self = self.client_for(self.dev).get('/api/leave-requests/').json()['data']
        assert seen_by_self[0]['reason'] == 'Family visit'

    def test_outsiders_and_guests_cannot_ask(self):
        assert self.ask(self.guest).status_code == 403
        assert self.ask(self.outsider).status_code == 404
        assert self.client_for(self.outsider).get('/api/leave-requests/').json()['data'] == []

    def test_dates_are_checked(self):
        res = self.ask(start_date=days_from_now(5), end_date=days_from_now(3))
        assert res.status_code == 400 and 'end_date' in res.json()
        res = self.ask(start_date=days_from_now(5), end_date=days_from_now(6), half_day=True)
        assert res.status_code == 400 and 'half_day' in res.json()

    def test_half_day_counts_as_half(self):
        res = self.ask(start_date=days_from_now(4), end_date=days_from_now(4), half_day=True)
        assert res.status_code == 201
        assert res.json()['data']['days'] == 0.5

    def test_overlapping_time_off_is_refused(self):
        assert self.ask().status_code == 201
        res = self.ask(start_date=days_from_now(12), end_date=days_from_now(14))
        assert res.status_code == 400
        assert 'You already have time off' in res.json()['start_date'][0]

    def test_only_admins_add_time_off_for_someone_else_and_it_is_approved(self):
        res = self.ask(self.dev, requester=self.admin.id)
        assert res.status_code == 403

        res = self.ask(self.owner, requester=self.dev.id, leave_type='sick')
        assert res.status_code == 201
        leave = res.json()['data']
        assert leave['requester'] == self.dev.id and leave['status'] == 'approved'
        assert leave['reviewed_by_name'] == 'Owner Tester'
        note = Notification.objects.get(recipient=self.dev, category='time_off')
        assert note.verb == 'added sick leave for you'

    # ── deciding ────────────────────────────────────────────────────────

    def test_admin_approves_and_the_person_is_told(self):
        leave_id = self.ask().json()['data']['id']
        Notification.objects.all().delete()

        assert self.client_for(self.dev).post(f'/api/leave-requests/{leave_id}/approve/').status_code == 403
        assert self.client_for(self.guest).post(f'/api/leave-requests/{leave_id}/approve/').status_code == 403

        res = self.client_for(self.admin).post(f'/api/leave-requests/{leave_id}/approve/')
        assert res.status_code == 200
        assert res.json()['data']['status'] == 'approved'
        assert res.json()['data']['reviewed_by_name'] == 'Admin Tester'
        note = Notification.objects.get(recipient=self.dev)
        assert note.verb == 'approved your vacation' and note.actor_id == self.admin.id

        again = self.client_for(self.owner).post(f'/api/leave-requests/{leave_id}/decline/')
        assert again.status_code == 400

    def test_decline_keeps_a_private_note(self):
        leave_id = self.ask().json()['data']['id']
        res = self.client_for(self.owner).post(f'/api/leave-requests/{leave_id}/decline/',
                                               {'note': 'Release week, sorry'}, format='json')
        assert res.json()['data']['status'] == 'declined'
        assert Notification.objects.filter(recipient=self.dev, verb='declined your vacation').exists()
        guest_view = self.client_for(self.guest).get(f'/api/leave-requests/{leave_id}/').json()['data']
        assert guest_view['review_note'] is None
        own_view = self.client_for(self.dev).get(f'/api/leave-requests/{leave_id}/').json()['data']
        assert own_view['review_note'] == 'Release week, sorry'

    def test_admins_cannot_approve_their_own_but_the_owner_can(self):
        admin_leave = self.ask(self.admin).json()['data']['id']
        assert self.client_for(self.admin).post(f'/api/leave-requests/{admin_leave}/approve/').status_code == 403
        assert self.client_for(self.owner).post(f'/api/leave-requests/{admin_leave}/approve/').status_code == 200

        owner_leave = self.ask(self.owner).json()['data']['id']
        assert self.client_for(self.owner).post(f'/api/leave-requests/{owner_leave}/approve/').status_code == 200

    # ── changing, cancelling, deleting ─────────────────────────────────

    def test_only_the_person_changes_a_waiting_request(self):
        leave_id = self.ask().json()['data']['id']
        assert self.client_for(self.admin).patch(f'/api/leave-requests/{leave_id}/', {'reason': 'x'},
                                                 format='json').status_code == 403
        res = self.client_for(self.dev).patch(f'/api/leave-requests/{leave_id}/',
                                              {'end_date': days_from_now(15)}, format='json')
        assert res.status_code == 200 and res.json()['data']['days'] == 6

        self.client_for(self.owner).post(f'/api/leave-requests/{leave_id}/approve/')
        res = self.client_for(self.dev).patch(f'/api/leave-requests/{leave_id}/', {'reason': 'y'}, format='json')
        assert res.status_code == 400

    def test_cancelling_approved_time_off_tells_the_approver(self):
        leave_id = self.ask().json()['data']['id']
        self.client_for(self.admin).post(f'/api/leave-requests/{leave_id}/approve/')
        Notification.objects.all().delete()

        assert self.client_for(self.guest).post(f'/api/leave-requests/{leave_id}/cancel/').status_code == 403
        res = self.client_for(self.dev).post(f'/api/leave-requests/{leave_id}/cancel/')
        assert res.status_code == 200 and res.json()['data']['status'] == 'cancelled'
        note = Notification.objects.get(recipient=self.admin)
        assert note.verb == 'cancelled their vacation'

        # Cancelled days are free again.
        assert self.ask().status_code == 201

    def test_approved_time_off_is_kept_unless_an_admin_deletes_it(self):
        leave_id = self.ask().json()['data']['id']
        self.client_for(self.owner).post(f'/api/leave-requests/{leave_id}/approve/')
        assert self.client_for(self.dev).delete(f'/api/leave-requests/{leave_id}/').status_code == 400
        assert self.client_for(self.admin).delete(f'/api/leave-requests/{leave_id}/').status_code == 200
        assert not LeaveRequest.objects.filter(id=leave_id).exists()

        waiting = self.ask().json()['data']['id']
        assert self.client_for(self.dev).delete(f'/api/leave-requests/{waiting}/').status_code == 200
