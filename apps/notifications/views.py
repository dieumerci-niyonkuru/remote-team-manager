import re
from datetime import timedelta
from django.utils import timezone
from .models import Notification, Invite
from .serializers import NotificationSerializer, InviteSerializer
from rest_framework import viewsets, permissions, mixins, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django.db.models import Q
from . import invites as inv


class NotificationViewSet(viewsets.GenericViewSet,
                          mixins.ListModelMixin,
                          mixins.RetrieveModelMixin,
                          mixins.DestroyModelMixin):
    serializer_class = NotificationSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return self.request.user.notifications.all()

    @action(detail=False, methods=['post'])
    def mark_all_read(self, request):
        request.user.notifications.update(unread=False)
        return Response({'status': 'ok'})

    @action(detail=True, methods=['post'])
    def mark_read(self, request, pk=None):
        notif = self.get_object()
        notif.unread = False
        notif.save()
        return Response({'data': {'id': notif.id}, 'message': 'Notification marked as read'})


class InviteViewSet(mixins.ListModelMixin,
                    mixins.RetrieveModelMixin,
                    mixins.DestroyModelMixin,
                    viewsets.GenericViewSet):
    """Invitations. There's deliberately no plain create or update: invites
    are only made through generate_link / send (which check who may invite
    and which role they may give), and never edited afterwards, so nobody
    can raise their own role or mint a token for someone else's workspace."""
    serializer_class = InviteSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        from apps.workspaces.models import WorkspaceMember
        user = self.request.user
        admin_of = WorkspaceMember.objects.filter(user=user, role__in=('owner', 'manager')).values('workspace_id')
        return Invite.objects.filter(
            Q(email__iexact=user.email) | Q(workspace_id__in=admin_of)
        ).select_related('workspace', 'invited_by')

    @staticmethod
    def _error(err):
        body = {'detail': err.message}
        if err.code:
            body['code'] = err.code
        return Response(body, status=err.status)

    def _workspace(self, request, wid):
        from apps.workspaces.models import Workspace
        try:
            return Workspace.objects.get(id=int(wid), members=request.user)
        except (TypeError, ValueError, Workspace.DoesNotExist):
            return None

    def destroy(self, request, *args, **kwargs):
        invite = self.get_object()
        if inv.is_admin(request.user, invite.workspace):
            invite.delete()
            return Response({'message': 'Invitation cancelled. Its link doesn’t work any more.'})
        if invite.email and invite.email.lower() == (request.user.email or '').lower():
            invite.delete()
            return Response({'message': 'Invitation declined.'})
        return Response({'detail': 'Only owners and admins can cancel invitations.'}, status=status.HTTP_403_FORBIDDEN)

    @action(detail=False, methods=['get'])
    def received(self, request):
        """Invitations sent to my email that I can still accept."""
        from apps.workspaces.models import WorkspaceMember
        mine = WorkspaceMember.objects.filter(user=request.user).values('workspace_id')
        invites = (Invite.objects.filter(email__iexact=request.user.email, accepted=False, expires_at__gt=timezone.now())
                   .exclude(workspace_id__in=mine).select_related('workspace', 'invited_by').order_by('-created_at'))
        return Response({'data': [inv.for_invitee(i, request) for i in invites]})

    @action(detail=False, methods=['get'])
    def sent(self, request):
        """A workspace's invitations, for its owners and admins: what's still
        open, and the last 30 days of used or expired ones."""
        ws = self._workspace(request, request.query_params.get('workspace'))
        if ws is None:
            return Response({'detail': 'Workspace not found.'}, status=status.HTTP_404_NOT_FOUND)
        if not inv.is_admin(request.user, ws):
            return Response({'detail': 'Only owners and admins can see this workspace’s invitations.',
                             'code': 'NOT_ADMIN'}, status=status.HTTP_403_FORBIDDEN)
        since = timezone.now() - timedelta(days=30)
        invites = (Invite.objects.filter(workspace=ws).filter(Q(created_at__gte=since) | Q(expires_at__gt=timezone.now()))
                   .select_related('invited_by').prefetch_related('joins__user').order_by('-created_at')[:200])
        return Response({'data': [inv.for_admins(i, request) for i in invites], 'email_ready': inv.email_ready()})

    @action(detail=False, methods=['post'])
    def generate_link(self, request):
        """One invitation: a shareable link, or for one email address."""
        ws = self._workspace(request, request.data.get('workspace'))
        if ws is None:
            return Response({'detail': 'Workspace not found.'}, status=status.HTTP_404_NOT_FOUND)
        try:
            invite, url = inv.create_invite(
                request, ws, role=request.data.get('role') or 'developer', email=request.data.get('email') or '',
                expires_days=request.data.get('expires_days', 7), max_uses=request.data.get('max_uses'),
                note=request.data.get('note') or '',
            )
        except inv.InviteError as err:
            return self._error(err)
        data = inv.for_admins(invite, request)
        message = (f'Invitation for {invite.email} created.' if invite.email else 'Invite link created.')
        return Response({'data': data, 'message': message}, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=['post'])
    def send(self, request):
        """Invite several email addresses at once."""
        ws = self._workspace(request, request.data.get('workspace'))
        if ws is None:
            return Response({'detail': 'Workspace not found.'}, status=status.HTTP_404_NOT_FOUND)
        raw = request.data.get('emails') or []
        if isinstance(raw, str):
            raw = re.split(r'[\s,;]+', raw)
        emails = []
        for e in raw:
            e = str(e).strip().lower()
            if e and e not in emails:
                emails.append(e)
        if not emails:
            return Response({'detail': 'Add at least one email address.'}, status=status.HTTP_400_BAD_REQUEST)
        if len(emails) > 50:
            return Response({'detail': 'Invite up to 50 people at a time.'}, status=status.HTTP_400_BAD_REQUEST)
        sent, skipped = [], []
        for email in emails:
            try:
                invite, _ = inv.create_invite(
                    request, ws, role=request.data.get('role') or 'developer', email=email,
                    expires_days=request.data.get('expires_days', 7), note=request.data.get('note') or '',
                )
                sent.append(inv.for_admins(invite, request))
            except inv.InviteError as err:
                if err.status == 403:
                    return self._error(err)
                skipped.append({'email': email, 'reason': err.message})
        n = len(sent)
        message = f'Invited {n} {"person" if n == 1 else "people"}.' if n else 'Nobody was invited.'
        if n and not inv.email_ready():
            message += ' Email isn’t set up on this server, so copy their links and send them yourself.'
        return Response({'data': {'sent': sent, 'skipped': skipped}, 'email_ready': inv.email_ready(), 'message': message},
                        status=status.HTTP_201_CREATED if n else status.HTTP_400_BAD_REQUEST)

    @action(detail=False, methods=['get'], permission_classes=[permissions.AllowAny])
    def preview(self, request):
        """What an invitation is for, before signing in or joining."""
        token = (request.query_params.get('token') or '').strip()
        invite = Invite.objects.select_related('workspace', 'invited_by').filter(token=token).first() if token else None
        if invite is None:
            return Response({'detail': 'This invitation link isn’t valid. Check that you copied all of it, '
                                       'or ask whoever invited you for a new one.'}, status=status.HTTP_404_NOT_FOUND)
        return Response({'data': inv.preview(invite, request)})

    def _joined(self, request, invite):
        try:
            member, joined_now = inv.join(invite, request.user)
        except inv.InviteError as err:
            return self._error(err)
        from apps.workspaces.serializers import WorkspaceSerializer
        ws = invite.workspace
        return Response({
            'data': {
                'workspace': WorkspaceSerializer(ws, context={'request': request}).data,
                'workspace_id': ws.id, 'workspace_name': ws.name,
                'role': member.role, 'role_label': inv.ROLE_LABEL.get(member.role, 'Member'),
                'already_member': not joined_now,
            },
            'message': f'Welcome to {ws.name}!' if joined_now else f'You’re already in {ws.name}.',
        })

    @action(detail=False, methods=['post'])
    def join_by_token(self, request):
        """Join with an invitation link's token."""
        token = str(request.data.get('token') or '').strip()
        if '/join/' in token:  # a whole link was pasted
            token = token.rstrip('/').rsplit('/join/', 1)[-1].split('?')[0]
        if not token:
            return Response({'detail': 'Paste the invitation link first.'}, status=status.HTTP_400_BAD_REQUEST)
        invite = Invite.objects.select_related('workspace', 'invited_by').filter(token=token).first()
        if invite is None:
            return Response({'detail': 'This invitation link isn’t valid. Ask for a new one.'}, status=status.HTTP_404_NOT_FOUND)
        return self._joined(request, invite)

    @action(detail=True, methods=['post'])
    def accept(self, request, pk=None):
        """Accept an invitation from my list."""
        return self._joined(request, self.get_object())

    @action(detail=True, methods=['post'])
    def reject(self, request, pk=None):
        invite = self.get_object()
        if not invite.email or invite.email.lower() != (request.user.email or '').lower():
            return Response({'detail': 'Only the person invited can decline.'}, status=status.HTTP_403_FORBIDDEN)
        invite.delete()
        return Response({'message': 'Invitation declined.'})
