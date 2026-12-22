"""Team Structure: job titles, departments and who reports to whom, saved on
the workspace membership, with the rules for who may change what."""
import pytest
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.workspaces.models import Workspace, WorkspaceMember


def make_user(name):
    return User.objects.create_user(username=f'{name}@ts.test', email=f'{name}@ts.test', password='Test1234x',
                                    first_name=name.title(), last_name='Tester')


@pytest.mark.django_db
class TestTeamStructure:

    def setup_method(self):
        self.client = APIClient()
        self.owner = make_user('owner')
        self.admin = make_user('admin')
        self.admin2 = make_user('admintwo')
        self.dev = make_user('dev')
        self.guest = make_user('guest')
        self.outsider = make_user('outsider')
        self.ws = Workspace.objects.create(name='Structure WS', created_by=self.owner)
        for user, role in ((self.owner, 'owner'), (self.admin, 'manager'), (self.admin2, 'manager'),
                           (self.dev, 'developer'), (self.guest, 'viewer')):
            WorkspaceMember.objects.create(workspace=self.ws, user=user, role=role)
        other = Workspace.objects.create(name='Other WS', created_by=self.outsider)
        WorkspaceMember.objects.create(workspace=other, user=self.outsider, role='owner')

    def as_(self, user):
        self.client.force_authenticate(user=user)
        return self.client

    def url(self, user):
        return f'/api/workspaces/{self.ws.id}/members/{user.id}/'

    def row(self, user):
        return WorkspaceMember.objects.get(workspace=self.ws, user=user)

    # ── Reading ──────────────────────────────────────────────────────────
    def test_members_list_has_the_structure_fields(self):
        m = self.row(self.dev)
        m.job_title, m.department, m.reports_to = 'Backend developer', 'Engineering', self.admin
        m.save()
        res = self.as_(self.guest).get(f'/api/workspaces/{self.ws.id}/members/')
        assert res.status_code == 200
        dev = next(x for x in res.data['data'] if x['user']['id'] == self.dev.id)
        assert dev['job_title'] == 'Backend developer'
        assert dev['department'] == 'Engineering'
        assert dev['reports_to'] == self.admin.id

    # ── Arranging ────────────────────────────────────────────────────────
    def test_owner_sets_title_department_and_manager(self):
        res = self.as_(self.owner).patch(self.url(self.dev), {
            'job_title': '  Backend   developer ', 'department': 'Engineering', 'reports_to': self.admin.id}, format='json')
        assert res.status_code == 200, res.data
        m = self.row(self.dev)
        assert (m.job_title, m.department, m.reports_to_id) == ('Backend developer', 'Engineering', self.admin.id)
        assert res.data['data']['reports_to'] == self.admin.id

    def test_admin_can_arrange_people(self):
        res = self.as_(self.admin).patch(self.url(self.guest), {'department': 'Sales', 'reports_to': self.admin.id}, format='json')
        assert res.status_code == 200, res.data
        assert self.row(self.guest).reports_to_id == self.admin.id

    def test_clearing_the_manager(self):
        WorkspaceMember.objects.filter(workspace=self.ws, user=self.dev).update(reports_to=self.admin)
        res = self.as_(self.owner).patch(self.url(self.dev), {'reports_to': None}, format='json')
        assert res.status_code == 200
        assert self.row(self.dev).reports_to_id is None

    def test_member_sets_own_job_title(self):
        res = self.as_(self.dev).patch(self.url(self.dev), {'job_title': 'Frontend developer', 'department': ''}, format='json')
        assert res.status_code == 200, res.data
        assert self.row(self.dev).job_title == 'Frontend developer'

    def test_member_cannot_change_own_department_or_manager(self):
        res = self.as_(self.dev).patch(self.url(self.dev), {'department': 'Design'}, format='json')
        assert res.status_code == 403
        res = self.as_(self.dev).patch(self.url(self.dev), {'reports_to': self.owner.id}, format='json')
        assert res.status_code == 403
        assert self.row(self.dev).department == '' and self.row(self.dev).reports_to_id is None

    def test_member_cannot_edit_someone_else(self):
        res = self.as_(self.dev).patch(self.url(self.guest), {'job_title': 'Intern'}, format='json')
        assert res.status_code == 403
        assert self.row(self.guest).job_title == ''

    def test_outsider_cannot_see_or_edit(self):
        res = self.as_(self.outsider).patch(self.url(self.dev), {'job_title': 'Hacked'}, format='json')
        assert res.status_code == 404
        assert self.row(self.dev).job_title == ''

    def test_manager_must_be_in_the_workspace(self):
        res = self.as_(self.owner).patch(self.url(self.dev), {'reports_to': self.outsider.id}, format='json')
        assert res.status_code == 400
        res = self.as_(self.owner).patch(self.url(self.dev), {'reports_to': 'abc'}, format='json')
        assert res.status_code == 400

    def test_nobody_reports_to_themselves(self):
        res = self.as_(self.owner).patch(self.url(self.dev), {'reports_to': self.dev.id}, format='json')
        assert res.status_code == 400

    def test_no_loops(self):
        # dev -> admin -> owner; owner can't then report to dev.
        WorkspaceMember.objects.filter(workspace=self.ws, user=self.dev).update(reports_to=self.admin)
        WorkspaceMember.objects.filter(workspace=self.ws, user=self.admin).update(reports_to=self.owner)
        res = self.as_(self.owner).patch(self.url(self.owner), {'reports_to': self.dev.id}, format='json')
        assert res.status_code == 400
        assert 'loop' in res.data['error']
        assert self.row(self.owner).reports_to_id is None

    def test_long_values_are_refused(self):
        res = self.as_(self.owner).patch(self.url(self.dev), {'job_title': 'x' * 121}, format='json')
        assert res.status_code == 400
        res = self.as_(self.owner).patch(self.url(self.dev), {'department': 'y' * 81}, format='json')
        assert res.status_code == 400

    # ── Roles ────────────────────────────────────────────────────────────
    def test_owner_changes_a_role_with_the_names_people_see(self):
        res = self.as_(self.owner).patch(self.url(self.dev), {'role': 'admin'}, format='json')
        assert res.status_code == 200
        assert self.row(self.dev).role == 'manager'
        res = self.as_(self.owner).patch(self.url(self.dev), {'role': 'guest'}, format='json')
        assert self.row(self.dev).role == 'viewer'

    def test_unknown_or_owner_role_is_refused(self):
        for bad in ('superboss', '', 'owner'):
            res = self.as_(self.owner).patch(self.url(self.dev), {'role': bad}, format='json')
            assert res.status_code == 400, bad
        assert self.row(self.dev).role == 'developer'

    def test_owner_role_cannot_be_changed(self):
        res = self.as_(self.owner).patch(self.url(self.owner), {'role': 'manager'}, format='json')
        assert res.status_code == 400
        assert self.row(self.owner).role == 'owner'

    def test_admin_cannot_change_roles(self):
        res = self.as_(self.admin).patch(self.url(self.dev), {'role': 'manager'}, format='json')
        assert res.status_code == 403
        assert self.row(self.dev).role == 'developer'

    def test_nobody_changes_their_own_role(self):
        res = self.as_(self.dev).patch(self.url(self.dev), {'role': 'manager'}, format='json')
        assert res.status_code == 403
        assert self.row(self.dev).role == 'developer'

    # ── Removing ─────────────────────────────────────────────────────────
    def test_admin_removes_a_member_and_their_reports_move_up(self):
        WorkspaceMember.objects.filter(workspace=self.ws, user=self.dev).update(reports_to=self.admin)
        WorkspaceMember.objects.filter(workspace=self.ws, user=self.guest).update(reports_to=self.dev)
        res = self.as_(self.admin).delete(self.url(self.dev))
        assert res.status_code == 200
        assert not WorkspaceMember.objects.filter(workspace=self.ws, user=self.dev).exists()
        assert self.row(self.guest).reports_to_id == self.admin.id

    def test_admin_cannot_remove_another_admin(self):
        res = self.as_(self.admin).delete(self.url(self.admin2))
        assert res.status_code == 403
        assert WorkspaceMember.objects.filter(workspace=self.ws, user=self.admin2).exists()

    def test_owner_removes_an_admin(self):
        res = self.as_(self.owner).delete(self.url(self.admin2))
        assert res.status_code == 200

    def test_member_cannot_remove_people(self):
        res = self.as_(self.dev).delete(self.url(self.guest))
        assert res.status_code == 403
        assert WorkspaceMember.objects.filter(workspace=self.ws, user=self.guest).exists()

    def test_nobody_removes_themselves_here(self):
        res = self.as_(self.admin).delete(self.url(self.admin))
        assert res.status_code == 400

    # ── Adding directly ──────────────────────────────────────────────────
    def test_adding_checks_the_role(self):
        newbie = make_user('newbie')
        res = self.as_(self.owner).post(f'/api/workspaces/{self.ws.id}/members/', {'email': 'NEWBIE@ts.test', 'role': 'superboss'}, format='json')
        assert res.status_code == 400
        res = self.as_(self.owner).post(f'/api/workspaces/{self.ws.id}/members/', {'email': 'NEWBIE@ts.test', 'role': 'admin'}, format='json')
        assert res.status_code == 201, res.data
        assert self.row(newbie).role == 'manager'

    def test_adding_is_for_owners(self):
        make_user('another')
        res = self.as_(self.admin).post(f'/api/workspaces/{self.ws.id}/members/', {'email': 'another@ts.test', 'role': 'member'}, format='json')
        assert res.status_code == 403
