"""
HR records: every member sees their own workspace's staff directory, but
pay and home address are private to owners/admins and the employee, and
only owners/admins can add or change records or payroll.
"""
from datetime import date

import pytest
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.hr.models import EmployeeProfile, PayrollRecord
from apps.workspaces.models import Workspace, WorkspaceMember


def make_user(name):
    return User.objects.create_user(
        username=f'{name}@test.com', email=f'{name}@test.com', password='Test1234x',
        first_name=name.capitalize(), last_name='Tester',
    )


@pytest.mark.django_db
class TestHRPrivacy:

    def setup_method(self):
        self.owner = make_user('owner')
        self.manager = make_user('manager')
        self.dev = make_user('dev')
        self.guest = make_user('guest')
        self.ws = Workspace.objects.create(name='Team', created_by=self.owner)
        for user, role in [(self.owner, 'owner'), (self.manager, 'manager'),
                           (self.dev, 'developer'), (self.guest, 'viewer')]:
            WorkspaceMember.objects.create(workspace=self.ws, user=user, role=role)
        self.dev_profile = EmployeeProfile.objects.create(
            user=self.dev, workspace=self.ws, employee_id='E-1', position='Engineer',
            salary=90000, hire_date=date(2026, 1, 5), address='1 Private Street')
        self.guest_profile = EmployeeProfile.objects.create(
            user=self.guest, workspace=self.ws, employee_id='E-2', position='Advisor',
            salary=50000, hire_date=date(2026, 2, 1))

        # Someone else's workspace, which this team must never see.
        self.other_owner = make_user('other')
        self.other_ws = Workspace.objects.create(name='Other', created_by=self.other_owner)
        WorkspaceMember.objects.create(workspace=self.other_ws, user=self.other_owner, role='owner')
        WorkspaceMember.objects.create(workspace=self.other_ws, user=self.owner, role='developer')
        EmployeeProfile.objects.create(
            user=self.other_owner, workspace=self.other_ws, employee_id='X-1', position='CEO',
            salary=200000, hire_date=date(2025, 1, 1))

    def client_for(self, user):
        client = APIClient()
        client.force_authenticate(user=user)
        return client

    def directory(self, user, workspace=None):
        params = {'workspace': (workspace or self.ws).id}
        return {e['employee_id']: e for e in self.client_for(user).get('/api/employee-profiles/', params).json()}

    def test_directory_is_limited_to_the_chosen_workspace(self):
        assert set(self.directory(self.owner)) == {'E-1', 'E-2'}
        assert set(self.directory(self.owner, self.other_ws)) == {'X-1'}

    def test_admins_see_pay_and_address(self):
        for admin in (self.owner, self.manager):
            rows = self.directory(admin)
            assert float(rows['E-1']['salary']) == 90000
            assert rows['E-1']['address'] == '1 Private Street'

    def test_members_see_only_their_own_pay(self):
        rows = self.directory(self.dev)
        assert float(rows['E-1']['salary']) == 90000           # their own
        assert rows['E-2']['salary'] is None                   # a colleague's
        rows = self.directory(self.guest)
        assert rows['E-1']['salary'] is None and rows['E-1']['address'] is None
        assert float(rows['E-2']['salary']) == 50000
        # Being a plain member elsewhere doesn't reveal pay there either.
        assert self.directory(self.owner, self.other_ws)['X-1']['salary'] is None

    def test_only_admins_can_add_or_change_records(self):
        newcomer = make_user('newcomer')
        WorkspaceMember.objects.create(workspace=self.ws, user=newcomer, role='developer')
        body = {'user_id': newcomer.id, 'workspace': self.ws.id, 'employee_id': 'E-3',
                'position': 'Designer', 'hire_date': '2026-12-01', 'salary': 1}
        assert self.client_for(self.dev).post('/api/employee-profiles/', body, format='json').status_code == 403
        assert self.client_for(self.dev).patch(
            f'/api/employee-profiles/{self.dev_profile.id}/', {'salary': 999999}, format='json').status_code == 403
        assert self.client_for(self.guest).delete(f'/api/employee-profiles/{self.dev_profile.id}/').status_code == 403
        self.dev_profile.refresh_from_db()
        assert float(self.dev_profile.salary) == 90000

        assert self.client_for(self.manager).post('/api/employee-profiles/', body, format='json').status_code == 201
        res = self.client_for(self.owner).patch(
            f'/api/employee-profiles/{self.dev_profile.id}/', {'position': 'Lead Engineer'}, format='json')
        assert res.status_code == 200 and res.json()['position'] == 'Lead Engineer'

    def test_cannot_add_someone_from_outside_the_workspace(self):
        body = {'user_id': make_user('stranger').id, 'workspace': self.ws.id, 'employee_id': 'E-9',
                'position': 'x', 'hire_date': '2026-12-01'}
        assert self.client_for(self.owner).post('/api/employee-profiles/', body, format='json').status_code == 400

    def test_payroll_records_are_private(self):
        record = PayrollRecord.objects.create(
            employee=self.dev_profile, month=date(2026, 11, 1), gross_salary=7500, deductions=500, net_salary=7000)
        PayrollRecord.objects.create(
            employee=self.guest_profile, month=date(2026, 11, 1), gross_salary=4000, deductions=0, net_salary=4000)

        def ids(user):
            return {r['employee'] for r in self.client_for(user).get('/api/payroll/').json()}
        assert ids(self.owner) == {self.dev_profile.id, self.guest_profile.id}
        assert ids(self.dev) == {self.dev_profile.id}
        assert ids(self.guest) == {self.guest_profile.id}

        body = {'employee': self.guest_profile.id, 'month': '2026-12-01', 'gross_salary': 1}
        assert self.client_for(self.dev).post('/api/payroll/', body, format='json').status_code == 403
        assert self.client_for(self.dev).patch(f'/api/payroll/{record.id}/', {'paid': True}, format='json').status_code == 403
        assert self.client_for(self.owner).post('/api/payroll/', body, format='json').status_code == 201
