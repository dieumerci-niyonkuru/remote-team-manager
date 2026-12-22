"""Interviews: booked from a candidate's page with interviewers from the
hiring team, then the interviewers record what they found.

Only the hiring team may see candidates, so interviews stay off the workspace
calendar (which every member sees). Interviewers get a notification instead.
A rating informs the decision; nobody is moved or rejected because of it.
"""
from datetime import timedelta, timezone as dt_timezone
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from django.db import transaction
from django.db.models import Prefetch
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import User
from apps.notifications.models import create_and_push_notification
from apps.workspaces.models import WorkspaceMember

from . import access
from .models import HiringTeamMember, Interview
from .views import AUTH, STAGE_LABEL, bad, full_name, get_candidate, log

MODE_LABEL = dict(Interview.MODES)
STATUS_LABEL = dict(Interview.STATUS)
# Booking an interview moves a candidate who is still being looked at to
# "Interview scheduled"; later stages are left as they are.
BEFORE_INTERVIEW = {'received', 'processing', 'assessed', 'verification', 'review', 'shortlisted'}
CLOSED = {'rejected': 'This candidate was rejected. Move them back to HR review before booking an interview.',
          'hired': 'This candidate is already hired.'}
FEEDBACK_ROLES = {'hr_manager', 'recruiter'}  # besides the interviewers themselves


def panel_choices(ws):
    """Who may sit on an interview: the workspace's owners and admins and its
    hiring team, while they are still in the workspace. {user id: user}."""
    team = set(HiringTeamMember.objects.filter(workspace=ws).values_list('user_id', flat=True))
    return {m.user_id: m.user for m in WorkspaceMember.objects.filter(workspace=ws).select_related('user')
            if m.role in ('owner', 'manager') or m.user_id in team}


def names(people):
    listed = [full_name(p) for p in people]
    if len(listed) < 2:
        return listed[0] if listed else 'nobody'
    return ', '.join(listed[:-1]) + ' and ' + listed[-1]


def zone_of(request):
    """The time zone of the person booking (their browser sends its name), so
    the log and notifications read like the page they booked on."""
    name = str(request.data.get('tz') or '').strip()[:64]
    try:
        return ZoneInfo(name) if name else None
    except (ZoneInfoNotFoundError, ValueError):
        return None


def when_text(moment, zone=None):
    """A time for the activity log and notifications, with its zone named."""
    local = timezone.localtime(moment, zone) if zone else timezone.localtime(moment)
    return local.strftime('%a %d %b %Y, %H:%M ') + (local.tzname() or '')


def iso(moment):
    return moment.isoformat() if moment else None


def interview_row(i, user=None):
    people = list(i.interviewers.all())
    return {'id': i.id, 'candidate': i.candidate_id, 'title': i.title, 'starts_at': i.starts_at.isoformat(),
            'ends_at': (i.starts_at + timedelta(minutes=i.duration)).isoformat(), 'duration': i.duration,
            'mode': i.mode, 'mode_label': MODE_LABEL[i.mode], 'place': i.place,
            'interviewers': [{'id': p.id, 'name': full_name(p)} for p in people],
            'status': i.status, 'status_label': STATUS_LABEL[i.status], 'rating': i.rating, 'feedback': i.feedback,
            'feedback_by': full_name(i.feedback_by), 'feedback_at': iso(i.feedback_at),
            'booked_by': full_name(i.created_by), 'created_at': i.created_at.isoformat(),
            'mine': bool(user and any(p.id == user.id for p in people))}


def interviews_of(candidate, user):
    qs = candidate.interviews.select_related('created_by', 'feedback_by').prefetch_related(
        Prefetch('interviewers', queryset=User.objects.order_by('first_name', 'last_name')))
    return [interview_row(i, user) for i in qs.order_by('-starts_at')]


def choices_row(ws):
    people = sorted(panel_choices(ws).values(), key=lambda p: full_name(p).lower())
    return [{'id': p.id, 'name': full_name(p)} for p in people]


def clean(data, ws, partial=False):
    """The interview's details from a request, checked. When `partial`, only
    the fields sent change. Returns (fields, interviewers or None)."""
    given = (lambda k: k in data) if partial else (lambda k: True)  # noqa: E731
    out = {}
    if given('title'):
        out['title'] = ' '.join(str(data.get('title') or '').split())[:120] or 'Interview'
    if given('starts_at'):
        raw = str(data.get('starts_at') or '').strip()
        try:
            moment = parse_datetime(raw) if raw else None
        except ValueError:
            moment = None
        if moment is None:
            raise ValueError('Choose the date and time of the interview.')
        if timezone.is_naive(moment):
            moment = moment.replace(tzinfo=dt_timezone.utc)
        now = timezone.now()
        if not now - timedelta(days=366) <= moment <= now + timedelta(days=366):
            raise ValueError('Choose a date within a year of today.')
        out['starts_at'] = moment
    if given('duration'):
        try:
            minutes = int(data.get('duration') or 45)
        except (TypeError, ValueError):
            raise ValueError('Give the length in minutes.')
        if not 10 <= minutes <= 480:
            raise ValueError('An interview lasts from 10 minutes to 8 hours.')
        out['duration'] = minutes
    if given('mode'):
        mode = data.get('mode') or 'video'
        if mode not in MODE_LABEL:
            raise ValueError('Choose a video call, a phone call or in person.')
        out['mode'] = mode
    if given('place'):
        out['place'] = str(data.get('place') or '').strip()[:300]
    people = None
    if given('interviewers'):
        raw = data.get('interviewers')
        if not isinstance(raw, list) or not raw:
            raise ValueError('Choose at least one interviewer from the hiring team.')
        try:
            ids = {int(x) for x in raw}
        except (TypeError, ValueError):
            raise ValueError('Choose interviewers from the hiring team.')
        if len(ids) > 10:
            raise ValueError('Choose at most 10 interviewers.')
        team = panel_choices(ws)
        if ids - set(team):
            raise ValueError('Interviewers must be on the hiring team, because only the hiring team may see candidates.')
        people = sorted((team[i] for i in ids), key=lambda p: full_name(p).lower())
    return out, people


def tell(request, i, people, verb):
    """A notification for each interviewer except the person acting."""
    zone = zone_of(request)
    for person in people:
        if person.id == request.user.id:
            continue
        create_and_push_notification(
            recipient=person, actor=request.user, verb=verb.format(name=i.candidate.name), category='hiring',
            description=f'{i.title} for {i.candidate.vacancy.title} · {when_text(i.starts_at, zone)}',
            deep_link=f'/recruitment/candidates/{i.candidate_id}')


class CandidateInterviewsView(APIView):
    """POST: book an interview for this candidate."""
    permission_classes = AUTH

    def post(self, request, pk):
        c = get_candidate(request, pk, 'schedule')
        if c.stage in CLOSED:
            return bad(CLOSED[c.stage])
        try:
            fields, people = clean(request.data, c.workspace)
        except ValueError as e:
            return bad(str(e))
        with transaction.atomic():
            i = Interview.objects.create(workspace=c.workspace, candidate=c, created_by=request.user, **fields)
            i.interviewers.set(people)
            if c.stage in BEFORE_INTERVIEW:
                old = STAGE_LABEL[c.stage]
                c.stage, c.stage_changed_at = 'interview', timezone.now()
                c.save(update_fields=['stage', 'stage_changed_at', 'updated_at'])
                log(request, c.workspace, 'stage', f'{old} → {STAGE_LABEL["interview"]} (an interview was booked)', candidate=c)
            log(request, c.workspace, 'interview',
                f'Interview booked: {i.title}, {when_text(i.starts_at, zone_of(request))}, {MODE_LABEL[i.mode].lower()}, with {names(people)}',
                candidate=c)
        tell(request, i, people, 'added you to an interview with {name}')
        return Response({'data': interview_row(i, request.user), 'stage': c.stage,
                         'message': 'Interview booked. The interviewers have been told.'}, status=201)


class InterviewView(APIView):
    """PATCH with `action`:
    - "feedback": the interviewers (or HR) record whether it was held, a 1–5 rating and what they found;
    - "cancel": HR managers and recruiters call it off;
    - anything else: HR managers and recruiters change the time, place or interviewers."""
    permission_classes = AUTH

    def patch(self, request, pk):
        i = get_object_or_404(Interview.objects.select_related('candidate__vacancy', 'workspace'), pk=pk,
                              workspace__members=request.user)
        role = access.require(request.user, i.workspace, 'view')
        action = request.data.get('action')
        if action == 'feedback':
            return self.feedback(request, i, role)
        access.require(request.user, i.workspace, 'schedule')
        if i.status != 'scheduled':
            return bad('Only a scheduled interview can be changed or cancelled.')
        if action == 'cancel':
            reason = str(request.data.get('reason') or '').strip()[:300]
            i.status = 'cancelled'
            i.save(update_fields=['status', 'updated_at'])
            log(request, i.workspace, 'interview', f'Interview cancelled: {i.title}, {when_text(i.starts_at, zone_of(request))}'
                + (f'. Reason: {reason}' if reason else ''), candidate=i.candidate)
            tell(request, i, list(i.interviewers.all()), 'cancelled the interview with {name}')
            return Response({'data': interview_row(i, request.user), 'message': 'Interview cancelled. The interviewers have been told.'})
        try:
            fields, people = clean(request.data, i.workspace, partial=True)
        except ValueError as e:
            return bad(str(e))
        before = set(i.interviewers.all())
        moved = any(k in fields and fields[k] != getattr(i, k) for k in ('starts_at', 'duration', 'mode', 'place'))
        with transaction.atomic():
            for k, value in fields.items():
                setattr(i, k, value)
            i.save()
            if people is not None:
                i.interviewers.set(people)
        after = set(i.interviewers.all())
        log(request, i.workspace, 'interview',
            f'Interview changed: {i.title}, {when_text(i.starts_at, zone_of(request))}, with {names(sorted(after, key=full_name))}',
            candidate=i.candidate)
        tell(request, i, after - before, 'added you to an interview with {name}')
        tell(request, i, before - after, 'took you off the interview with {name}')
        if moved:
            tell(request, i, after & before, 'changed the time or place of the interview with {name}')
        return Response({'data': interview_row(i, request.user), 'message': 'Saved. The interviewers have been told.'})

    def feedback(self, request, i, role):
        if role not in FEEDBACK_ROLES and not i.interviewers.filter(id=request.user.id).exists():
            return bad('Only this interview’s interviewers, recruiters and HR managers can record what happened.', 403)
        if i.status == 'cancelled':
            return bad('This interview was cancelled.')
        outcome = request.data.get('status')
        if outcome not in ('done', 'no_show'):
            return bad('Say whether the interview took place.')
        text = str(request.data.get('feedback') or '').strip()[:5000]
        rating = None
        if outcome == 'done':
            if len(text) < 10:
                return bad('Write what you found (at least a short sentence). It stays on the candidate’s record.')
            raw = request.data.get('rating')
            if raw not in (None, ''):
                try:
                    rating = int(raw)
                except (TypeError, ValueError):
                    rating = 0
                if not 1 <= rating <= 5:
                    return bad('Give a rating from 1 to 5, or leave it out.')
        i.status, i.rating, i.feedback = outcome, rating, text
        i.feedback_by, i.feedback_at = request.user, timezone.now()
        i.save(update_fields=['status', 'rating', 'feedback', 'feedback_by', 'feedback_at', 'updated_at'])
        if outcome == 'done':
            detail = f'Interview held: {i.title}.' + (f' Rating {rating} out of 5.' if rating else '') + f' {text}'
        else:
            detail = f'Interview: {i.title}: {i.candidate.name} did not come.' + (f' {text}' if text else '')
        log(request, i.workspace, 'interview', detail, candidate=i.candidate)
        return Response({'data': interview_row(i, request.user), 'message': 'Recorded.'})


class InterviewListView(APIView):
    """GET ?workspace=: the hiring team's interviews still to come, and those
    already past that are waiting for feedback."""
    permission_classes = AUTH

    def get(self, request):
        ws = access.workspace_for(request.user, request.query_params.get('workspace'))
        access.require(request.user, ws, 'view')
        now = timezone.now()
        qs = (Interview.objects.filter(workspace=ws, status='scheduled').select_related('candidate__vacancy', 'created_by', 'feedback_by')
              .prefetch_related(Prefetch('interviewers', queryset=User.objects.order_by('first_name', 'last_name'))))

        def rows(items):
            return [dict(interview_row(i, request.user), candidate_name=i.candidate.name, vacancy=i.candidate.vacancy_id,
                         vacancy_title=i.candidate.vacancy.title) for i in items]
        return Response({'data': {
            'upcoming': rows(qs.filter(starts_at__gte=now).order_by('starts_at')[:20]),
            'needs_feedback': rows(qs.filter(starts_at__lt=now).order_by('-starts_at')[:20]),
        }})

