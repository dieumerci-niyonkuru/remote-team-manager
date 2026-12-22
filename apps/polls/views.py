"""Polls API: /api/polls/.

Everyone in a workspace sees its polls and can vote, guests included; guests
can't start one. The person who asked, or a workspace owner or manager, can
close or delete a poll. Only the person who asked can change it, and only the
closing time once someone has voted, so nobody's vote ends up under a
different question.

Anonymous polls never say who voted, not even to the person who asked.
Hidden results show only how many people have voted until the poll closes.
"""
import logging
from datetime import timedelta, timezone as dt_timezone

from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.workspaces.models import WorkspaceMember
from .models import Poll, PollOption, PollVote

logger = logging.getLogger(__name__)

AUTH = [permissions.IsAuthenticated]
MANAGERS = {'owner', 'manager'}
MAX_LIST = 200
MAX_OPTIONS = 10
MAX_NOTIFY = 500
GUESTS_CANT_ASK = 'Guests can vote, but only members can start a poll.'
NOT_YOURS = 'Only the person who asked, or a workspace owner or manager, can do that.'
CLOSED = 'This poll is closed.'


def bad(message, field='detail', code=status.HTTP_400_BAD_REQUEST):
    return Response({field: message}, status=code)


def member_of(workspace_id, user):
    try:
        wid = int(workspace_id)
    except (TypeError, ValueError):
        return None
    return WorkspaceMember.objects.filter(workspace_id=wid, user=user).first()


def avatar(user, request):
    if not getattr(user, 'avatar', None):
        return None
    try:
        return request.build_absolute_uri(user.avatar.url)
    except ValueError:
        return None


def can_manage(poll, member):
    return poll.created_by_id == member.user_id or member.role in MANAGERS


def rows(polls, request, member):
    """Each poll as the page shows it, with what this person may see."""
    polls = list(polls)
    votes = {}
    for v in (PollVote.objects.filter(poll__in=polls).select_related('user')
              .order_by('created_at', 'id')):
        votes.setdefault(v.poll_id, []).append(v)
    me = request.user.id
    out = []
    for poll in polls:
        cast = votes.get(poll.id, [])
        closed = poll.is_closed
        hidden = poll.hide_results and not closed
        options = []
        for o in poll.options.all():
            on_this = [v for v in cast if v.option_id == o.id]
            options.append({
                'id': o.id,
                'text': o.text,
                'votes': None if hidden else len(on_this),
                'voters': [] if (hidden or poll.anonymous) else [
                    {'id': v.user_id, 'name': v.user.full_name, 'avatar': avatar(v.user, request)} for v in on_this
                ],
            })
        ended = poll.ended_at
        out.append({
            'id': poll.id,
            'workspace': poll.workspace_id,
            'question': poll.question,
            'details': poll.details,
            'anonymous': poll.anonymous,
            'multiple': poll.multiple,
            'hide_results': poll.hide_results,
            'closes_at': poll.closes_at,
            'is_closed': closed,
            'ended_at': ended,
            'closed_by_name': poll.closed_by.full_name if poll.closed_by_id else None,
            'created_by': poll.created_by_id,
            'created_by_name': poll.created_by.full_name,
            'created_by_avatar': avatar(poll.created_by, request),
            'created_at': poll.created_at,
            'is_mine': poll.created_by_id == me,
            'can_manage': can_manage(poll, member),
            'can_edit': poll.created_by_id == me and not closed,
            'my_votes': [v.option_id for v in cast if v.user_id == me],
            'voter_count': len({v.user_id for v in cast}),
            'results_hidden': hidden,
            'options': options,
        })
    return out


def one(poll, request, member):
    return rows([poll], request, member)[0]


def with_parts(qs):
    return qs.select_related('created_by', 'closed_by').prefetch_related('options')


def clean_text(value, limit, label, required=False):
    text = str(value or '').strip()
    if required and not text:
        return None, f'Write the {label}.'
    if len(text) > limit:
        return None, f'Keep the {label} under {limit} characters.'
    return text, None


def clean_options(value):
    if not isinstance(value, list):
        return None, 'Add at least two options.'
    texts, seen = [], set()
    for item in value:
        text = str(item or '').strip()
        if not text:
            continue
        if len(text) > 120:
            return None, 'Keep each option under 120 characters.'
        if text.casefold() in seen:
            return None, f'“{text}” is listed twice. Each option must be different.'
        seen.add(text.casefold())
        texts.append(text)
    if len(texts) < 2:
        return None, 'Add at least two options.'
    if len(texts) > MAX_OPTIONS:
        return None, f'A poll can have up to {MAX_OPTIONS} options.'
    return texts, None


def clean_closes_at(value):
    if value in (None, ''):
        return None, None
    moment = parse_datetime(str(value))
    if moment is None:
        return None, 'Pick a closing date and time.'
    if timezone.is_naive(moment):
        moment = moment.replace(tzinfo=dt_timezone.utc)
    now = timezone.now()
    if moment <= now + timedelta(minutes=1):
        return None, 'Pick a closing time in the future.'
    if moment > now + timedelta(days=366):
        return None, 'Pick a closing time within a year.'
    return moment, None


def flag(data, name):
    value = data.get(name, False)
    if isinstance(value, str):
        return value.strip().lower() in ('1', 'true', 'yes', 'on')
    return bool(value)


def link(poll):
    return f'/polls?poll={poll.id}&ws={poll.workspace_id}'


def log_activity(poll, user, action):
    try:
        from apps.workspaces.models import ActivityFeed
        ActivityFeed.objects.create(workspace=poll.workspace, actor=user, action=action,
                                    object_type='poll', object_id=poll.id, object_name=poll.question[:255])
    except Exception:
        logger.exception('Could not log poll activity')


def tell(people, actor, verb, description, poll):
    try:
        from apps.notifications.models import create_and_push_notification
        for person in people:
            if person.id == actor.id:
                continue
            create_and_push_notification(recipient=person, actor=actor, verb=verb, description=description,
                                         category='poll', deep_link=link(poll))
    except Exception:
        logger.exception('Could not send poll notifications')


def result_line(poll):
    counts = [(o.text, o.votes.count()) for o in poll.options.all()]
    top = max((n for _, n in counts), default=0)
    if not top:
        return 'Nobody voted.'
    leaders = [text for text, n in counts if n == top]
    votes = 'vote' if top == 1 else 'votes'
    if len(leaders) == 1:
        return f'Most votes: {leaders[0]} ({top} {votes}).'
    return f'Tied at {top} {votes}: {", ".join(leaders[:-1])} and {leaders[-1]}.'


def poll_for(request, pk):
    """The poll and the person's membership of its workspace (404 for outsiders)."""
    poll = get_object_or_404(with_parts(Poll.objects.all()), pk=pk)
    member = member_of(poll.workspace_id, request.user)
    if not member:
        return None, None
    return poll, member


class PollListView(APIView):
    permission_classes = AUTH

    def get(self, request):
        member = member_of(request.query_params.get('workspace'), request.user)
        if not member:
            return bad('Workspace not found.', code=status.HTTP_404_NOT_FOUND)
        polls = with_parts(Poll.objects.filter(workspace_id=member.workspace_id))[:MAX_LIST]
        return Response({'data': rows(polls, request, member),
                         'can_ask': member.role != 'viewer'})

    def post(self, request):
        data = request.data
        member = member_of(data.get('workspace'), request.user)
        if not member:
            return bad('Workspace not found.', code=status.HTTP_404_NOT_FOUND)
        if member.role == 'viewer':
            return bad(GUESTS_CANT_ASK, code=status.HTTP_403_FORBIDDEN)
        question, err = clean_text(data.get('question'), 200, 'question', required=True)
        if err:
            return bad(err, 'question')
        details, err = clean_text(data.get('details'), 1000, 'details')
        if err:
            return bad(err, 'details')
        options, err = clean_options(data.get('options'))
        if err:
            return bad(err, 'options')
        closes_at, err = clean_closes_at(data.get('closes_at'))
        if err:
            return bad(err, 'closes_at')
        with transaction.atomic():
            poll = Poll.objects.create(
                workspace_id=member.workspace_id, created_by=request.user, question=question, details=details,
                anonymous=flag(data, 'anonymous'), multiple=flag(data, 'multiple'),
                hide_results=flag(data, 'hide_results'), closes_at=closes_at,
            )
            PollOption.objects.bulk_create(PollOption(poll=poll, text=t, position=i) for i, t in enumerate(options))
        log_activity(poll, request.user, 'created')
        notify = data.get('notify', True)
        if notify is True or (isinstance(notify, str) and notify.lower() in ('1', 'true', 'yes', 'on')):
            people = [m.user for m in WorkspaceMember.objects.filter(workspace_id=poll.workspace_id)
                      .exclude(user=request.user).select_related('user')[:MAX_NOTIFY]]
            tell(people, request.user, f'asked the team: “{question[:80]}”', 'Vote in Polls.', poll)
        poll = with_parts(Poll.objects.filter(pk=poll.pk)).get()
        return Response({'data': one(poll, request, member),
                         'message': 'Poll posted. Everyone in the workspace can vote now.'},
                        status=status.HTTP_201_CREATED)


class PollView(APIView):
    permission_classes = AUTH

    def get(self, request, pk):
        poll, member = poll_for(request, pk)
        if not poll:
            return bad('Poll not found.', code=status.HTTP_404_NOT_FOUND)
        return Response({'data': one(poll, request, member)})

    def patch(self, request, pk):
        poll, member = poll_for(request, pk)
        if not poll:
            return bad('Poll not found.', code=status.HTTP_404_NOT_FOUND)
        if poll.created_by_id != request.user.id:
            return bad('Only the person who asked can change this poll.', code=status.HTTP_403_FORBIDDEN)
        if poll.is_closed:
            return bad(CLOSED)
        data = request.data
        wording = [k for k in ('question', 'details', 'options') if k in data]
        if wording and poll.votes.exists():
            return bad('People have already voted, so the question and options stay as they are. '
                       'You can still change the closing time.')
        fields = []
        if 'question' in data:
            poll.question, err = clean_text(data.get('question'), 200, 'question', required=True)
            if err:
                return bad(err, 'question')
            fields.append('question')
        if 'details' in data:
            poll.details, err = clean_text(data.get('details'), 1000, 'details')
            if err:
                return bad(err, 'details')
            fields.append('details')
        options = None
        if 'options' in data:
            options, err = clean_options(data.get('options'))
            if err:
                return bad(err, 'options')
        if 'closes_at' in data:
            poll.closes_at, err = clean_closes_at(data.get('closes_at'))
            if err:
                return bad(err, 'closes_at')
            fields.append('closes_at')
        for name in ('anonymous', 'multiple', 'hide_results'):
            if name in data:
                if poll.votes.exists():
                    return bad('People have already voted, so how the poll works stays as it is.')
                setattr(poll, name, flag(data, name))
                fields.append(name)
        with transaction.atomic():
            if fields:
                poll.save(update_fields=fields + ['updated_at'])
            if options is not None:
                poll.options.all().delete()
                PollOption.objects.bulk_create(PollOption(poll=poll, text=t, position=i) for i, t in enumerate(options))
        poll = with_parts(Poll.objects.filter(pk=poll.pk)).get()
        return Response({'data': one(poll, request, member), 'message': 'Poll updated.'})

    def delete(self, request, pk):
        poll, member = poll_for(request, pk)
        if not poll:
            return bad('Poll not found.', code=status.HTTP_404_NOT_FOUND)
        if not can_manage(poll, member):
            return bad(NOT_YOURS, code=status.HTTP_403_FORBIDDEN)
        log_activity(poll, request.user, 'deleted')
        poll.delete()
        return Response({'data': None, 'message': 'Poll deleted.'})


class PollVoteView(APIView):
    """Sets this person's choice to exactly the options sent; none takes the vote back."""
    permission_classes = AUTH

    def post(self, request, pk):
        poll, member = poll_for(request, pk)
        if not poll:
            return bad('Poll not found.', code=status.HTTP_404_NOT_FOUND)
        if poll.is_closed:
            return bad(CLOSED)
        raw = request.data.get('options')
        if not isinstance(raw, list):
            return bad('Choose an option.', 'options')
        try:
            chosen = list(dict.fromkeys(int(x) for x in raw))
        except (TypeError, ValueError):
            return bad('Choose from this poll’s options.', 'options')
        valid = {o.id for o in poll.options.all()}
        if any(x not in valid for x in chosen):
            return bad('Choose from this poll’s options.', 'options')
        if len(chosen) > 1 and not poll.multiple:
            return bad('This poll takes one choice.', 'options')
        with transaction.atomic():
            Poll.objects.select_for_update().filter(pk=poll.pk).first()
            PollVote.objects.filter(poll=poll, user=request.user).delete()
            PollVote.objects.bulk_create([PollVote(poll=poll, option_id=x, user=request.user) for x in chosen])
        message = 'Vote saved.' if chosen else 'Your vote is taken back.'
        if chosen and poll.anonymous:
            message = 'Vote saved. Nobody can see who voted for what.'
        return Response({'data': one(poll, request, member), 'message': message})


class PollCloseView(APIView):
    permission_classes = AUTH

    def post(self, request, pk):
        poll, member = poll_for(request, pk)
        if not poll:
            return bad('Poll not found.', code=status.HTTP_404_NOT_FOUND)
        if not can_manage(poll, member):
            return bad(NOT_YOURS, code=status.HTTP_403_FORBIDDEN)
        if poll.is_closed:
            return bad('This poll is already closed.')
        poll.closed_at = timezone.now()
        poll.closed_by = request.user
        poll.save(update_fields=['closed_at', 'closed_by', 'updated_at'])
        log_activity(poll, request.user, 'closed')
        voters = {v.user_id: v.user for v in poll.votes.select_related('user')}
        voters.setdefault(poll.created_by_id, poll.created_by)
        tell(voters.values(), request.user, f'closed the poll “{poll.question[:80]}”', result_line(poll), poll)
        poll = with_parts(Poll.objects.filter(pk=poll.pk)).get()
        return Response({'data': one(poll, request, member), 'message': 'Poll closed. The results are final.'})
