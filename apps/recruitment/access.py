"""Who may do what with candidates.

Workspace owners and admins act as HR managers. Anyone else needs a place on
the workspace's hiring team; ordinary members see no candidates at all,
because applications hold personal data.
"""
from rest_framework.exceptions import NotFound, PermissionDenied

from apps.workspaces.models import Workspace, WorkspaceMember

from .models import HiringTeamMember

ROLE_LABEL = {'hr_manager': 'HR manager', 'recruiter': 'Recruiter', 'verifier': 'Verification officer',
              'panel': 'Interview panel'}

CAN = {
    'view': {'hr_manager', 'recruiter', 'verifier', 'panel'},
    'note': {'hr_manager', 'recruiter', 'verifier', 'panel'},
    'import': {'hr_manager', 'recruiter'},
    'edit_candidate': {'hr_manager', 'recruiter'},
    'move': {'hr_manager', 'recruiter'},
    'schedule': {'hr_manager', 'recruiter'},  # book, change and cancel interviews
    'decide': {'hr_manager'},          # selected and hired
    'verify': {'hr_manager', 'verifier'},
    'vacancy': {'hr_manager'},         # vacancies, criteria (and approving them), forms, channels
    'record_result': {'hr_manager', 'recruiter', 'panel'},  # assessment and interview results
}

DENIED = {
    'view': 'Only the hiring team can see candidates. Ask an owner or admin to add you.',
    'note': 'Only the hiring team can add notes.',
    'import': 'Only HR managers and recruiters can add candidates.',
    'edit_candidate': 'Only HR managers and recruiters can correct candidate details.',
    'move': 'Only HR managers and recruiters can move candidates.',
    'schedule': 'Only HR managers and recruiters can book or change interviews.',
    'decide': 'Only an HR manager can select or hire a candidate.',
    'verify': 'Only HR managers and verification officers can record verification results.',
    'vacancy': 'Only HR managers can create or change vacancies and their criteria.',
    'record_result': 'Only HR managers, recruiters and the interview panel can record assessment and interview results.',
}


def role_in(user, workspace):
    """The person's recruitment role in this workspace, or None."""
    member = WorkspaceMember.objects.filter(workspace=workspace, user=user).first()
    if not member:
        return None
    if member.role in ('owner', 'manager'):
        return 'hr_manager'
    team = HiringTeamMember.objects.filter(workspace=workspace, user=user).first()
    return team.role if team else None


def is_workspace_admin(user, workspace):
    return WorkspaceMember.objects.filter(workspace=workspace, user=user, role__in=('owner', 'manager')).exists()


def workspace_for(user, workspace_id):
    """A workspace the person belongs to, or 404 (never reveal others exist)."""
    try:
        ws = Workspace.objects.get(id=int(workspace_id), members=user)
    except (TypeError, ValueError, Workspace.DoesNotExist):
        raise NotFound('Workspace not found.')
    return ws


def require(user, workspace, action):
    role = role_in(user, workspace)
    if role is None and not WorkspaceMember.objects.filter(workspace=workspace, user=user).exists():
        raise NotFound('Not found.')
    if role not in CAN[action]:
        raise PermissionDenied(DENIED[action])
    return role
