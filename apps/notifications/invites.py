"""Invitations: creating them, describing them, and joining through them.

Used by the invites API (apps.notifications.views.InviteViewSet) and by the
older workspace endpoints (WorkspaceViewSet.invite / accept_invite), so every
way in follows the same rules:

- Only owners and admins invite, and only owners can invite an owner.
- An email invitation is for that person: they join with that email, once.
- A link without an email can be shared: anyone with it can join until it
  expires, or until `max_uses` people have joined if a limit was set.
"""
import logging
import re
import secrets
from contextlib import nullcontext
from datetime import timedelta

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.db import connection, transaction
from django.db.models import F
from django.utils import timezone

from .models import Invite, InviteUse, create_and_push_notification, notify_member_joined

logger = logging.getLogger(__name__)

ROLE_MAP = {'member': 'developer', 'admin': 'manager', 'guest': 'viewer', 'owner': 'owner',
            'manager': 'manager', 'developer': 'developer', 'viewer': 'viewer'}
ROLE_LABEL = {'owner': 'Owner', 'manager': 'Admin', 'developer': 'Member', 'viewer': 'Guest'}
ROLE_ABOUT = {
    'owner': 'can do everything, including deleting the workspace',
    'manager': 'can manage people, projects and settings',
    'developer': 'can create and edit projects, tasks and documents',
    'viewer': 'can see the work and comment, but not change it',
}
EXPIRY_CHOICES = (1, 7, 30)


class InviteError(Exception):
    def __init__(self, message, status=400, code=''):
        super().__init__(message)
        self.message, self.status, self.code = message, status, code


def full_name(user):
    return ((user.get_full_name() or '').strip() or user.username) if user else ''


def avatar_url(user, request):
    if not user or not getattr(user, 'avatar', None):
        return None
    return request.build_absolute_uri(user.avatar.url) if request else user.avatar.url


def workspace_logo(workspace, request):
    logo = getattr(workspace, 'logo', None)
    if not logo:
        return None
    return request.build_absolute_uri(logo.url) if request else logo.url


def mask_email(email):
    name, _, domain = (email or '').partition('@')
    if not domain:
        return email
    return f'{name[:1]}{"•" * max(2, min(len(name) - 1, 6))}@{domain}'


def membership(user, workspace):
    from apps.workspaces.models import WorkspaceMember
    if not user or not user.is_authenticated:
        return None
    return WorkspaceMember.objects.filter(workspace=workspace, user=user).first()


def is_admin(user, workspace):
    m = membership(user, workspace)
    return bool(m and m.role in ('owner', 'manager'))


def join_url(request, token):
    """The link on the site the request came from. Browsers leave Origin off
    same-site GET requests, so the Referer's origin is used next."""
    origin = (request.headers.get('Origin') if request else '') or ''
    if not re.match(r'^https?://[^/\s]+$', origin) and request:
        found = re.match(r'^(https?://[^/\s?#]+)', request.headers.get('Referer') or '')
        origin = found.group(1) if found else ''
    if not re.match(r'^https?://[^/\s]+$', origin):
        origin = (getattr(settings, 'FRONTEND_URL', '') or (request.build_absolute_uri('/') if request else '')).rstrip('/')
    return f'{origin}/join/{token}'


def state(invite, now=None):
    """'active', 'expired' or 'used'."""
    now = now or timezone.now()
    if invite.accepted or (invite.max_uses and invite.uses >= invite.max_uses):
        return 'used'
    if invite.expires_at <= now:
        return 'expired'
    return 'active'


def email_ready():
    backend = getattr(settings, 'EMAIL_BACKEND', '')
    return not any(word in backend for word in ('console', 'dummy', 'filebased'))


# ─── Creating ─────────────────────────────────────────────────────────────

def create_invite(request, workspace, *, role='developer', email='', expires_days=7, max_uses=None, note=''):
    """Make one invitation as request.user. Raises InviteError."""
    from apps.workspaces.models import WorkspaceMember

    me = membership(request.user, workspace)
    if not me:
        raise InviteError('Workspace not found.', 404)
    if me.role not in ('owner', 'manager'):
        raise InviteError('Only owners and admins can invite people to this workspace.', 403, 'NOT_ADMIN')
    role = ROLE_MAP.get(str(role or '').lower())
    if not role:
        raise InviteError('Choose a role: Admin, Member or Guest.')
    if role == 'owner' and me.role != 'owner':
        raise InviteError('Only an owner can invite someone as an owner.', 403)
    try:
        expires_days = int(expires_days)
    except (TypeError, ValueError):
        expires_days = 7
    expires_days = max(1, min(expires_days, 30))
    note = str(note or '').strip()
    if len(note) > 300:
        raise InviteError('Keep the welcome note under 300 characters.')

    email = str(email or '').strip().lower()
    if email:
        try:
            validate_email(email)
        except ValidationError:
            raise InviteError(f'“{email}” isn’t a valid email address.')
        if WorkspaceMember.objects.filter(workspace=workspace, user__email__iexact=email).exists():
            raise InviteError(f'{email} is already in this workspace.', code='ALREADY_MEMBER')
        max_uses = 1
        # Inviting the same person again replaces their old invitation.
        Invite.objects.filter(workspace=workspace, email__iexact=email, accepted=False).delete()
    elif max_uses not in (None, ''):
        try:
            max_uses = int(max_uses)
        except (TypeError, ValueError):
            raise InviteError('The limit has to be a number of people.')
        if not 1 <= max_uses <= 500:
            raise InviteError('Set the limit between 1 and 500 people, or leave it empty for no limit.')
    else:
        max_uses = None

    invite = Invite.objects.create(
        workspace=workspace, email=email, invited_by=request.user, role=role,
        token=secrets.token_urlsafe(32), note=note, max_uses=max_uses,
        expires_at=timezone.now() + timedelta(days=expires_days),
    )
    url = join_url(request, invite.token)
    if email:
        from .tasks import send_invite_email
        send_invite_email(invite.id, url)
        _tell_existing_user(invite, request.user)
    return invite, url


def _tell_existing_user(invite, inviter):
    """Someone who already has an account also sees the invitation in the app."""
    from apps.accounts.models import User
    user = User.objects.filter(email__iexact=invite.email).first()
    if not user or user.id == inviter.id:
        return
    create_and_push_notification(
        recipient=user, actor=inviter,
        verb=f'invited you to join {invite.workspace.name}',
        description=f'As {ROLE_LABEL.get(invite.role, "a member")}. ' + (invite.note[:120] if invite.note else 'Open it to accept.'),
        category='invite',
        deep_link=f'/join/{invite.token}',
    )


# ─── Joining ──────────────────────────────────────────────────────────────

def join(invite, user):
    """Add `user` to the invitation's workspace. Returns (member, joined_now).
    Raises InviteError when the invitation can't be used by this person."""
    from apps.workspaces.models import WorkspaceMember

    # On Postgres the invitation row is locked so two people can't both take
    # the last place on a limited link. SQLite can't lock rows, and a
    # transaction that reads and then writes fails at once ("database is
    # locked") when another request is writing, so there each step runs on
    # its own and simply waits its turn.
    sqlite = connection.vendor == 'sqlite'
    with (nullcontext() if sqlite else transaction.atomic()):
        rows = Invite.objects.select_related('workspace', 'invited_by')
        invite = (rows if sqlite else rows.select_for_update()).get(pk=invite.pk)
        existing = WorkspaceMember.objects.filter(workspace=invite.workspace, user=user).first()
        if existing:
            return existing, False
        st = state(invite)
        if st == 'expired':
            raise InviteError(f'This invitation expired on {invite.expires_at:%d %B %Y}. '
                              f'Ask {full_name(invite.invited_by)} for a new one.', 410, 'EXPIRED')
        if st == 'used':
            if invite.email:
                raise InviteError('This invitation has already been used.', 410, 'USED')
            raise InviteError(f'This link has reached its limit of {invite.max_uses} people. '
                              f'Ask {full_name(invite.invited_by)} for a new one.', 410, 'FULL')
        if invite.email and invite.email.lower() != (user.email or '').lower():
            raise InviteError(f'This invitation was sent to {mask_email(invite.email)}. '
                              'Sign in with that email to accept it.', 403, 'WRONG_EMAIL')
        member = WorkspaceMember.objects.create(workspace=invite.workspace, user=user, role=invite.role)
        # Everyone is in the workspace-wide channels (like #general) from day one.
        from apps.chat.models import ChatRoom
        for room in ChatRoom.objects.filter(workspace=invite.workspace, room_type='workspace'):
            room.participants.add(user)
        InviteUse.objects.get_or_create(invite=invite, user=user)
        Invite.objects.filter(pk=invite.pk).update(uses=F('uses') + 1)
        invite.uses += 1
        if invite.email or (invite.max_uses and invite.uses >= invite.max_uses):
            Invite.objects.filter(pk=invite.pk).update(accepted=True)
            invite.accepted = True

    notify_member_joined(invite, user)
    try:
        from apps.automation.engine import fire_trigger
        fire_trigger('member_joined', invite.workspace, actor=user,
                     description=f'{full_name(user)} joined {invite.workspace.name}.')
    except Exception:
        logger.exception('member_joined automations failed')
    return member, True


# ─── Describing ───────────────────────────────────────────────────────────

def state_label(invite):
    st = state(invite)
    if st == 'expired':
        return 'Expired'
    if st == 'used':
        return 'Accepted' if invite.email else 'Limit reached'
    return 'Waiting' if invite.email else 'Active'


def for_admins(invite, request):
    """An invitation as the workspace's owners and admins see it."""
    st = state(invite)
    joined = [
        {'id': j.user_id, 'name': full_name(j.user), 'avatar_url': avatar_url(j.user, request),
         'joined_at': j.joined_at.isoformat()}
        for j in invite.joins.all()
    ]
    return {
        'id': invite.id, 'kind': 'email' if invite.email else 'link', 'email': invite.email,
        'role': invite.role, 'role_label': ROLE_LABEL.get(invite.role, 'Member'),
        'note': invite.note, 'state': st, 'state_label': state_label(invite),
        'uses': invite.uses, 'max_uses': invite.max_uses,
        'created_at': invite.created_at.isoformat(), 'expires_at': invite.expires_at.isoformat(),
        'invited_by_name': full_name(invite.invited_by),
        'join_url': join_url(request, invite.token) if st == 'active' else '',
        'joined': joined,
    }


def for_invitee(invite, request):
    """An invitation as the invited person sees it in their list."""
    ws = invite.workspace
    return {
        'id': invite.id, 'token': invite.token,
        'workspace_id': ws.id, 'workspace_name': ws.name, 'workspace_logo_url': workspace_logo(ws, request),
        'role': invite.role, 'role_label': ROLE_LABEL.get(invite.role, 'Member'),
        'note': invite.note,
        'invited_by_name': full_name(invite.invited_by), 'invited_by_avatar_url': avatar_url(invite.invited_by, request),
        'created_at': invite.created_at.isoformat(), 'expires_at': invite.expires_at.isoformat(),
    }


def preview(invite, request):
    """What the join page shows before anyone signs in or joins."""
    from apps.accounts.models import User
    from apps.workspaces.models import WorkspaceMember

    ws = invite.workspace
    st = state(invite)
    members = WorkspaceMember.objects.filter(workspace=ws).select_related('user').order_by('joined_at')
    faces = [{'name': (m.user.first_name or m.user.username.split('@')[0]), 'avatar_url': avatar_url(m.user, request)}
             for m in members[:5]]
    inviter = invite.invited_by
    message = ''
    if st == 'expired':
        message = f'This invitation expired on {invite.expires_at:%d %B %Y}. Ask {full_name(inviter)} for a new one.'
    elif st == 'used':
        message = ('This invitation has already been used.' if invite.email
                   else f'This link has reached its limit of {invite.max_uses} people. Ask {full_name(inviter)} for a new one.')
    me = None
    user = getattr(request, 'user', None)
    if user and user.is_authenticated:
        me = {
            'is_member': WorkspaceMember.objects.filter(workspace=ws, user=user).exists(),
            'email_matches': (not invite.email) or invite.email.lower() == (user.email or '').lower(),
        }
    return {
        'state': st, 'message': message,
        'workspace': {
            'id': ws.id, 'name': ws.name, 'description': ws.description or '',
            'logo_url': workspace_logo(ws, request), 'member_count': members.count(), 'members': faces,
        },
        'invited_by': {'name': full_name(inviter), 'avatar_url': avatar_url(inviter, request)},
        'role': invite.role, 'role_label': ROLE_LABEL.get(invite.role, 'Member'),
        'role_about': ROLE_ABOUT.get(invite.role, ''),
        'email': invite.email,
        'account_exists': bool(invite.email) and User.objects.filter(email__iexact=invite.email).exists(),
        'note': invite.note,
        'expires_at': invite.expires_at.isoformat(),
        'me': me,
    }
