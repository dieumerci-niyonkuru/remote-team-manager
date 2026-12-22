"""Surveys API: /api/surveys/.

Everyone in a workspace can answer its surveys, guests included; members
start them. Results are for the person who asked and workspace owners and
managers, and for everyone else only when the survey shares them, after
they have answered or once it has closed.

Anonymous surveys keep answers apart from the people who gave them, show
results only once MIN_ANONYMOUS people have answered (so nobody can be
singled out) and list written answers in alphabetical order, not the order
they came in. Named surveys can be answered again to change the answers.
"""
import logging
from datetime import timedelta, timezone as dt_timezone

from django.db import IntegrityError, transaction
from django.db.models import Count
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.workspaces.models import WorkspaceMember
from .models import Survey, SurveyParticipant, SurveyQuestion, SurveyResponse

logger = logging.getLogger(__name__)

AUTH = [permissions.IsAuthenticated]
MANAGERS = {'owner', 'manager'}
KINDS = {k for k, _ in SurveyQuestion.KINDS}
MAX_LIST = 200
MAX_QUESTIONS = 30
MAX_CHOICES = 10
MAX_ANSWER = 2000
MAX_NOTIFY = 500
MIN_ANONYMOUS = 3
GUESTS_CANT_ASK = 'Guests can answer surveys, but only members can start one.'
NOT_YOURS = 'Only the person who asked, or a workspace owner or manager, can do that.'
CLOSED = 'This survey is closed.'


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


def can_manage(survey, member):
    return survey.created_by_id == member.user_id or member.role in MANAGERS


def can_see_results(survey, member, answered):
    if can_manage(survey, member):
        return True
    return survey.share_results and (answered or survey.is_closed)


def flag(data, name, default=False):
    value = data.get(name, default)
    if isinstance(value, str):
        return value.strip().lower() in ('1', 'true', 'yes', 'on')
    return bool(value)


# ── checking what people send ───────────────────────────────────────────

def clean_text(value, limit, label, required=False):
    text = str(value or '').strip()
    if required and not text:
        return None, f'Write the {label}.'
    if len(text) > limit:
        return None, f'Keep the {label} under {limit} characters.'
    return text, None


def clean_questions(value):
    if not isinstance(value, list) or not value:
        return None, 'Add at least one question.'
    if len(value) > MAX_QUESTIONS:
        return None, f'A survey can have up to {MAX_QUESTIONS} questions.'
    cleaned = []
    for n, item in enumerate(value, start=1):
        if not isinstance(item, dict):
            return None, f'Question {n} is empty.'
        text = str(item.get('text') or '').strip()
        if not text:
            return None, f'Write question {n}.'
        if len(text) > 300:
            return None, f'Keep question {n} under 300 characters.'
        kind = item.get('kind') or 'rating'
        if kind not in KINDS:
            return None, f'Question {n}: choose what kind of answer it takes.'
        choices = []
        if kind == 'choice':
            seen = set()
            for raw in item.get('choices') or []:
                choice = str(raw or '').strip()
                if not choice:
                    continue
                if len(choice) > 100:
                    return None, f'Question {n}: keep each choice under 100 characters.'
                if choice.casefold() in seen:
                    return None, f'Question {n}: “{choice}” is listed twice.'
                seen.add(choice.casefold())
                choices.append(choice)
            if len(choices) < 2:
                return None, f'Question {n}: add at least two choices.'
            if len(choices) > MAX_CHOICES:
                return None, f'Question {n}: up to {MAX_CHOICES} choices.'
        cleaned.append({'text': text, 'kind': kind, 'choices': choices, 'required': flag(item, 'required', True)})
    return cleaned, None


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


def clean_answers(survey, raw):
    if not isinstance(raw, dict):
        return None, 'Answer the questions first.'
    answers = {}
    for n, q in enumerate(survey.questions.all(), start=1):
        value = raw.get(str(q.id))
        if isinstance(value, str):
            value = value.strip()
        if value in (None, ''):
            if q.required:
                return None, f'Answer question {n}: “{q.text[:80]}”.'
            continue
        if q.kind in ('rating', 'scale'):
            low, high = (1, 5) if q.kind == 'rating' else (0, 10)
            try:
                number = int(value)
            except (TypeError, ValueError):
                return None, f'Question {n}: pick a number from {low} to {high}.'
            if str(number) != str(value).strip() or not low <= number <= high:
                return None, f'Question {n}: pick a number from {low} to {high}.'
            answers[str(q.id)] = number
        elif q.kind == 'choice':
            if value not in q.choices:
                return None, f'Question {n}: pick one of its choices.'
            answers[str(q.id)] = value
        else:
            text = str(value)
            if len(text) > MAX_ANSWER:
                return None, f'Question {n}: keep the answer under {MAX_ANSWER} characters.'
            answers[str(q.id)] = text
    if not answers:
        return None, 'Answer at least one question.'
    return answers, None


# ── what the page gets back ─────────────────────────────────────────────

def summary(question, values):
    if question.kind in ('rating', 'scale'):
        low, high = (1, 5) if question.kind == 'rating' else (0, 10)
        numbers = [v for v in values if isinstance(v, int)]
        out = {
            'count': len(numbers),
            'average': round(sum(numbers) / len(numbers), 1) if numbers else None,
            'spread': [{'value': i, 'count': numbers.count(i)} for i in range(low, high + 1)],
        }
        if question.kind == 'scale' and numbers:
            high_n = sum(1 for v in numbers if v >= 9)
            low_n = sum(1 for v in numbers if v <= 6)
            out.update({'high': high_n, 'middle': len(numbers) - high_n - low_n, 'low': low_n,
                        'net': round(100 * (high_n - low_n) / len(numbers))})
        return out
    if question.kind == 'choice':
        picked = [v for v in values if isinstance(v, str)]
        return {'count': len(picked), 'choices': [{'text': c, 'count': picked.count(c)} for c in question.choices]}
    return {'count': len(values)}


def results(survey, request):
    """Per-question results, or None with a reason while too few have answered."""
    responses = list(survey.responses.select_related('user').order_by('submitted_at', 'id'))
    if survey.anonymous and len(responses) < MIN_ANONYMOUS:
        need = MIN_ANONYMOUS - len(responses)
        return None, (f'Results show once {MIN_ANONYMOUS} people have answered, so nobody can be singled out. '
                      f'{need} more {"answer is" if need == 1 else "answers are"} needed.')
    out = []
    for q in survey.questions.all():
        key = str(q.id)
        given = [r for r in responses if key in r.answers]
        row = {'id': q.id, **summary(q, [r.answers[key] for r in given])}
        if q.kind == 'text':
            if survey.anonymous:
                row['answers'] = [{'text': t} for t in sorted((r.answers[key] for r in given), key=str.casefold)]
            else:
                row['answers'] = [{'text': r.answers[key], 'name': r.user.full_name, 'avatar': avatar(r.user, request)}
                                  for r in given]
        elif not survey.anonymous:
            row['by_person'] = [{'name': r.user.full_name, 'value': r.answers[key]} for r in given]
        out.append(row)
    return out, None


def rows(surveys, request, member):
    surveys = list(surveys)
    me = request.user.id
    answered = set(SurveyParticipant.objects.filter(survey__in=surveys, user=request.user)
                   .values_list('survey_id', flat=True))
    team = WorkspaceMember.objects.filter(workspace_id=member.workspace_id).count()
    out = []
    for s in surveys:
        closed = s.is_closed
        done = s.id in answered
        out.append({
            'id': s.id,
            'workspace': s.workspace_id,
            'title': s.title,
            'description': s.description,
            'anonymous': s.anonymous,
            'share_results': s.share_results,
            'closes_at': s.closes_at,
            'is_closed': closed,
            'ended_at': s.ended_at,
            'closed_by_name': s.closed_by.full_name if s.closed_by_id else None,
            'created_by': s.created_by_id,
            'created_by_name': s.created_by.full_name,
            'created_by_avatar': avatar(s.created_by, request),
            'created_at': s.created_at,
            'is_mine': s.created_by_id == me,
            'can_manage': can_manage(s, member),
            'can_edit': s.created_by_id == me and not closed,
            'question_count': len(s.questions.all()),
            'response_count': s.n_responses,
            'team_size': team,
            'answered': done,
            'can_change_answers': done and not s.anonymous and not closed,
            'can_see_results': can_see_results(s, member, done),
        })
    return out


def with_parts(qs):
    return (qs.select_related('created_by', 'closed_by').prefetch_related('questions')
            .annotate(n_responses=Count('responses', distinct=True)))


def detail(survey, request, member):
    row = rows([survey], request, member)[0]
    row['questions'] = [{'id': q.id, 'text': q.text, 'kind': q.kind, 'choices': q.choices, 'required': q.required}
                        for q in survey.questions.all()]
    row['my_answers'] = None
    if row['answered'] and not survey.anonymous:
        mine = survey.responses.filter(user=request.user).first()
        row['my_answers'] = mine.answers if mine else None
    row['results'], row['results_note'] = (None, None)
    if row['can_see_results']:
        row['results'], row['results_note'] = results(survey, request)
        if not survey.anonymous:
            row['respondents'] = [
                {'id': r.user_id, 'name': r.user.full_name, 'avatar': avatar(r.user, request), 'at': r.submitted_at}
                for r in survey.responses.select_related('user').order_by('submitted_at', 'id')
            ]
    return row


def fetch(pk):
    return with_parts(Survey.objects.filter(pk=pk)).get()


def survey_for(request, pk):
    survey = get_object_or_404(with_parts(Survey.objects.all()), pk=pk)
    member = member_of(survey.workspace_id, request.user)
    return (survey, member) if member else (None, None)


def link(survey):
    return f'/surveys?survey={survey.id}&ws={survey.workspace_id}'


def log_activity(survey, user, action):
    try:
        from apps.workspaces.models import ActivityFeed
        ActivityFeed.objects.create(workspace=survey.workspace, actor=user, action=action,
                                    object_type='survey', object_id=survey.id, object_name=survey.title[:255])
    except Exception:
        logger.exception('Could not log survey activity')


def tell(people, actor, verb, description, survey):
    try:
        from apps.notifications.models import create_and_push_notification
        for person in people:
            if person.id == actor.id:
                continue
            create_and_push_notification(recipient=person, actor=actor, verb=verb, description=description,
                                         category='survey', deep_link=link(survey))
    except Exception:
        logger.exception('Could not send survey notifications')


def save_questions(survey, questions):
    SurveyQuestion.objects.bulk_create(
        SurveyQuestion(survey=survey, position=i, text=q['text'], kind=q['kind'], choices=q['choices'],
                       required=q['required'])
        for i, q in enumerate(questions))


# ── views ───────────────────────────────────────────────────────────────

class SurveyListView(APIView):
    permission_classes = AUTH

    def get(self, request):
        member = member_of(request.query_params.get('workspace'), request.user)
        if not member:
            return bad('Workspace not found.', code=status.HTTP_404_NOT_FOUND)
        surveys = with_parts(Survey.objects.filter(workspace_id=member.workspace_id))[:MAX_LIST]
        return Response({'data': rows(surveys, request, member), 'can_ask': member.role != 'viewer'})

    def post(self, request):
        data = request.data
        member = member_of(data.get('workspace'), request.user)
        if not member:
            return bad('Workspace not found.', code=status.HTTP_404_NOT_FOUND)
        if member.role == 'viewer':
            return bad(GUESTS_CANT_ASK, code=status.HTTP_403_FORBIDDEN)
        title, err = clean_text(data.get('title'), 150, 'title', required=True)
        if err:
            return bad(err, 'title')
        description, err = clean_text(data.get('description'), 1000, 'description')
        if err:
            return bad(err, 'description')
        questions, err = clean_questions(data.get('questions'))
        if err:
            return bad(err, 'questions')
        closes_at, err = clean_closes_at(data.get('closes_at'))
        if err:
            return bad(err, 'closes_at')
        with transaction.atomic():
            survey = Survey.objects.create(
                workspace_id=member.workspace_id, created_by=request.user, title=title, description=description,
                anonymous=flag(data, 'anonymous', True), share_results=flag(data, 'share_results'), closes_at=closes_at,
            )
            save_questions(survey, questions)
        log_activity(survey, request.user, 'created')
        if flag(data, 'notify', True):
            people = [m.user for m in WorkspaceMember.objects.filter(workspace_id=survey.workspace_id)
                      .exclude(user=request.user).select_related('user')[:MAX_NOTIFY]]
            count = f'{len(questions)} question{"" if len(questions) == 1 else "s"}'
            note = f'{count}. Your answers are anonymous.' if survey.anonymous else f'{count}.'
            tell(people, request.user, f'asked you to answer “{title[:80]}”', note, survey)
        return Response({'data': detail(fetch(survey.pk), request, member),
                         'message': 'Survey sent. Everyone in the workspace can answer now.'},
                        status=status.HTTP_201_CREATED)


class SurveyView(APIView):
    permission_classes = AUTH

    def get(self, request, pk):
        survey, member = survey_for(request, pk)
        if not survey:
            return bad('Survey not found.', code=status.HTTP_404_NOT_FOUND)
        return Response({'data': detail(survey, request, member)})

    def patch(self, request, pk):
        survey, member = survey_for(request, pk)
        if not survey:
            return bad('Survey not found.', code=status.HTTP_404_NOT_FOUND)
        if survey.created_by_id != request.user.id:
            return bad('Only the person who asked can change this survey.', code=status.HTTP_403_FORBIDDEN)
        if survey.is_closed:
            return bad(CLOSED)
        data = request.data
        answered = survey.n_responses > 0
        if answered and any(k in data for k in ('title', 'description', 'questions', 'anonymous')):
            return bad('People have already answered, so the questions stay as they are. '
                       'You can still change when it closes.')
        if answered and flag(data, 'share_results') and not survey.share_results:
            return bad('People answered thinking only you and the workspace managers would see the results, '
                       'so they can’t be shared with everyone now.')
        fields, questions = [], None
        if 'title' in data:
            survey.title, err = clean_text(data.get('title'), 150, 'title', required=True)
            if err:
                return bad(err, 'title')
            fields.append('title')
        if 'description' in data:
            survey.description, err = clean_text(data.get('description'), 1000, 'description')
            if err:
                return bad(err, 'description')
            fields.append('description')
        if 'questions' in data:
            questions, err = clean_questions(data.get('questions'))
            if err:
                return bad(err, 'questions')
        if 'closes_at' in data:
            survey.closes_at, err = clean_closes_at(data.get('closes_at'))
            if err:
                return bad(err, 'closes_at')
            fields.append('closes_at')
        for name in ('anonymous', 'share_results'):
            if name in data:
                setattr(survey, name, flag(data, name))
                fields.append(name)
        with transaction.atomic():
            if fields:
                survey.save(update_fields=fields + ['updated_at'])
            if questions is not None:
                survey.questions.all().delete()
                save_questions(survey, questions)
        return Response({'data': detail(fetch(survey.pk), request, member), 'message': 'Survey updated.'})

    def delete(self, request, pk):
        survey, member = survey_for(request, pk)
        if not survey:
            return bad('Survey not found.', code=status.HTTP_404_NOT_FOUND)
        if not can_manage(survey, member):
            return bad(NOT_YOURS, code=status.HTTP_403_FORBIDDEN)
        log_activity(survey, request.user, 'deleted')
        survey.delete()
        return Response({'data': None, 'message': 'Survey deleted, with all its answers.'})


class SurveyRespondView(APIView):
    permission_classes = AUTH

    def post(self, request, pk):
        survey, member = survey_for(request, pk)
        if not survey:
            return bad('Survey not found.', code=status.HTTP_404_NOT_FOUND)
        if survey.is_closed:
            return bad(CLOSED)
        answers, err = clean_answers(survey, request.data.get('answers'))
        if err:
            return bad(err, 'answers')
        already = SurveyParticipant.objects.filter(survey=survey, user=request.user).exists()
        if already and survey.anonymous:
            return bad('You’ve already answered. Anonymous answers can’t be changed, because they aren’t linked to you.')
        now = timezone.now()
        if already:
            SurveyResponse.objects.update_or_create(survey=survey, user=request.user,
                                                    defaults={'answers': answers, 'submitted_at': now})
            message = 'Your answers are updated.'
        else:
            try:
                with transaction.atomic():
                    SurveyParticipant.objects.create(survey=survey, user=request.user)
                    SurveyResponse.objects.create(
                        survey=survey, answers=answers,
                        user=None if survey.anonymous else request.user,
                        submitted_at=None if survey.anonymous else now,
                    )
            except IntegrityError:
                return bad('You’ve already answered this survey.')
            message = ('Thank you. Your answers are anonymous.' if survey.anonymous
                       else 'Thank you. Your answers are saved.')
        return Response({'data': detail(fetch(survey.pk), request, member), 'message': message})


class SurveyCloseView(APIView):
    permission_classes = AUTH

    def post(self, request, pk):
        survey, member = survey_for(request, pk)
        if not survey:
            return bad('Survey not found.', code=status.HTTP_404_NOT_FOUND)
        if not can_manage(survey, member):
            return bad(NOT_YOURS, code=status.HTTP_403_FORBIDDEN)
        if survey.is_closed:
            return bad('This survey is already closed.')
        survey.closed_at = timezone.now()
        survey.closed_by = request.user
        survey.save(update_fields=['closed_at', 'closed_by', 'updated_at'])
        log_activity(survey, request.user, 'closed')
        title = survey.title[:80]
        if survey.share_results:
            people = {p.user_id: p.user for p in survey.participants.select_related('user')}
            people.setdefault(survey.created_by_id, survey.created_by)
            tell(people.values(), request.user, f'closed the survey “{title}”', 'The results are ready to see.', survey)
        else:
            tell([survey.created_by], request.user, f'closed your survey “{title}”', 'The results are ready.', survey)
        return Response({'data': detail(fetch(survey.pk), request, member),
                         'message': 'Survey closed. Nobody can answer now.'})


class SurveyReopenView(APIView):
    permission_classes = AUTH

    def post(self, request, pk):
        survey, member = survey_for(request, pk)
        if not survey:
            return bad('Survey not found.', code=status.HTTP_404_NOT_FOUND)
        if not can_manage(survey, member):
            return bad(NOT_YOURS, code=status.HTTP_403_FORBIDDEN)
        if not survey.is_closed:
            return bad('This survey is still open.')
        survey.closed_at = None
        survey.closed_by = None
        if survey.closes_at and survey.closes_at <= timezone.now():
            survey.closes_at = None
        survey.save(update_fields=['closed_at', 'closed_by', 'closes_at', 'updated_at'])
        log_activity(survey, request.user, 'reopened')
        return Response({'data': detail(fetch(survey.pk), request, member),
                         'message': 'Survey reopened. People can answer again.'})
