"""
Surveys: several questions for the team, answered once per person. Everyone
in the workspace can answer, members ask. Anonymous answers are kept apart
from the people who gave them and only shown once enough people answered.
Results are for the asker and owners/managers unless the survey shares them.
"""
from datetime import timedelta

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.notifications.models import Notification
from apps.surveys.models import Survey, SurveyParticipant, SurveyResponse
from apps.workspaces.models import ActivityFeed, Workspace, WorkspaceMember

QUESTIONS = [
    {'text': 'How are you feeling about work this week?', 'kind': 'rating'},
    {'text': 'How likely are you to recommend working here?', 'kind': 'scale'},
    {'text': 'How often do you get useful feedback?', 'kind': 'choice', 'choices': ['Weekly', 'Monthly', 'Rarely']},
    {'text': 'What is one thing we could improve?', 'kind': 'text', 'required': False},
]


def make_user(name):
    return User.objects.create_user(
        username=f'{name}@test.com', email=f'{name}@test.com', password='Test1234x',
        first_name=name.capitalize(), last_name='Asker',
    )


@pytest.mark.django_db
class TestSurveys:

    def setup_method(self):
        self.owner = make_user('owner')
        self.manager = make_user('manager')
        self.dev = make_user('dev')
        self.dev2 = make_user('devtwo')
        self.dev3 = make_user('devthree')
        self.guest = make_user('guest')
        self.outsider = make_user('outsider')
        self.ws = Workspace.objects.create(name='Team', created_by=self.owner)
        for user, role in [(self.owner, 'owner'), (self.manager, 'manager'), (self.dev, 'developer'),
                           (self.dev2, 'developer'), (self.dev3, 'developer'), (self.guest, 'viewer')]:
            WorkspaceMember.objects.create(workspace=self.ws, user=user, role=role)
        other = Workspace.objects.create(name='Elsewhere', created_by=self.outsider)
        WorkspaceMember.objects.create(workspace=other, user=self.outsider, role='owner')

    def client_for(self, user):
        client = APIClient()
        client.force_authenticate(user=user)
        return client

    def ask(self, user=None, **fields):
        body = {'workspace': self.ws.id, 'title': 'Weekly pulse', 'questions': QUESTIONS, **fields}
        return self.client_for(user or self.dev).post('/api/surveys/', body, format='json')

    def sent(self, user=None, **fields):
        res = self.ask(user, **fields)
        assert res.status_code == 201, res.content
        return res.json()['data']

    def answer(self, user, survey, rating=4, scale=8, choice='Weekly', text='More demos', **extra):
        q = {x['kind']: str(x['id']) for x in survey['questions']}
        answers = {q['rating']: rating, q['scale']: scale, q['choice']: choice, q['text']: text, **extra}
        return self.client_for(user).post(f"/api/surveys/{survey['id']}/respond/", {'answers': answers}, format='json')

    def seen_by(self, user, survey):
        res = self.client_for(user).get(f"/api/surveys/{survey['id']}/")
        assert res.status_code == 200, res.content
        return res.json()['data']

    def result(self, data, kind):
        qid = next(q['id'] for q in data['questions'] if q['kind'] == kind)
        return next(r for r in data['results'] if r['id'] == qid)

    def test_members_ask_everyone_answers_and_outsiders_see_nothing(self):
        survey = self.sent(description='Two minutes, once a week.')
        assert survey['anonymous'] is True and survey['share_results'] is False
        assert [q['kind'] for q in survey['questions']] == ['rating', 'scale', 'choice', 'text']
        assert survey['questions'][3]['required'] is False and survey['team_size'] == 6
        assert ActivityFeed.objects.filter(workspace=self.ws, object_type='survey', action='created').exists()

        told = Notification.objects.filter(category='survey')
        assert told.count() == 5 and not told.filter(recipient=self.dev).exists()
        note = told.first()
        assert note.verb == 'asked you to answer “Weekly pulse”'
        assert note.description == '4 questions. Your answers are anonymous.'
        assert note.deep_link == f"/surveys?survey={survey['id']}&ws={self.ws.id}"

        Notification.objects.all().delete()
        self.sent(title='Quiet one', notify=False)
        assert not Notification.objects.exists()

        listing = self.client_for(self.guest).get('/api/surveys/', {'workspace': self.ws.id}).json()
        assert listing['can_ask'] is False and len(listing['data']) == 2
        assert self.ask(self.guest).status_code == 403
        assert self.answer(self.guest, survey).status_code == 200

        assert self.client_for(self.outsider).get('/api/surveys/', {'workspace': self.ws.id}).status_code == 404
        assert self.client_for(self.outsider).get(f"/api/surveys/{survey['id']}/").status_code == 404
        assert self.answer(self.outsider, survey).status_code == 404

    def test_questions_are_checked(self):
        assert self.ask(title=' ').json()['title'] == 'Write the title.'
        assert self.ask(questions=[]).json()['questions'] == 'Add at least one question.'
        assert self.ask(questions=[{'text': ' ', 'kind': 'text'}]).json()['questions'] == 'Write question 1.'
        assert self.ask(questions=[{'text': 'Hi?', 'kind': 'essay'}]).json()['questions'] == \
            'Question 1: choose what kind of answer it takes.'
        assert self.ask(questions=[{'text': 'Pick', 'kind': 'choice', 'choices': ['Only one', ' ']}]).json()['questions'] == \
            'Question 1: add at least two choices.'
        assert 'listed twice' in self.ask(questions=[{'text': 'Pick', 'kind': 'choice', 'choices': ['A', 'a']}]).json()['questions']
        assert self.ask(questions=[{'text': f'Q{i}', 'kind': 'text'} for i in range(31)]).json()['questions'] == \
            'A survey can have up to 30 questions.'
        past = (timezone.now() - timedelta(hours=1)).isoformat()
        assert self.ask(closes_at=past).json()['closes_at'] == 'Pick a closing time in the future.'
        assert not Survey.objects.exists()

    def test_answers_are_checked(self):
        survey = self.sent()
        q = {x['kind']: str(x['id']) for x in survey['questions']}
        res = self.client_for(self.dev2).post(f"/api/surveys/{survey['id']}/respond/",
                                              {'answers': {q['scale']: 7, q['choice']: 'Weekly'}}, format='json')
        assert res.json()['answers'] == 'Answer question 1: “How are you feeling about work this week?”.'
        assert self.answer(self.dev2, survey, rating=6).json()['answers'] == 'Question 1: pick a number from 1 to 5.'
        assert self.answer(self.dev2, survey, rating='4.5').json()['answers'] == 'Question 1: pick a number from 1 to 5.'
        assert self.answer(self.dev2, survey, scale=11).json()['answers'] == 'Question 2: pick a number from 0 to 10.'
        assert self.answer(self.dev2, survey, choice='Daily').json()['answers'] == 'Question 3: pick one of its choices.'
        assert self.answer(self.dev2, survey, text='x' * 2001).status_code == 400
        assert not SurveyParticipant.objects.exists()
        # The written answer is optional.
        res = self.answer(self.dev2, survey, text='')
        assert res.status_code == 200 and res.json()['message'] == 'Thank you. Your answers are anonymous.'
        assert res.json()['data']['answered'] is True and res.json()['data']['response_count'] == 1

    def test_anonymous_answers_are_kept_apart_from_the_people_who_gave_them(self):
        survey = self.sent()
        self.answer(self.dev2, survey, rating=5, text='more demos')
        self.answer(self.dev3, survey, rating=3, text='Clearer goals')
        stored = SurveyResponse.objects.filter(survey_id=survey['id'])
        assert stored.count() == 2 and all(r.user_id is None and r.submitted_at is None for r in stored)
        assert SurveyParticipant.objects.filter(survey_id=survey['id']).count() == 2

        again = self.answer(self.dev2, survey, rating=1)
        assert again.status_code == 400 and 'can’t be changed' in again.json()['detail']

        # Two answers aren't enough to show anything, even to the asker.
        seen = self.seen_by(self.dev, survey)
        assert seen['can_see_results'] is True and seen['results'] is None
        assert seen['results_note'].startswith('Results show once 3 people have answered') and '1 more answer is needed' in seen['results_note']

        self.answer(self.guest, survey, rating=4, text='Better coffee')
        seen = self.seen_by(self.dev, survey)
        rating = self.result(seen, 'rating')
        assert rating['average'] == 4.0 and rating['count'] == 3
        assert [s['count'] for s in rating['spread']] == [0, 0, 1, 1, 1]
        # Written answers have no names and come in alphabetical order, not the order they were sent.
        assert self.result(seen, 'text')['answers'] == [{'text': 'Better coffee'}, {'text': 'Clearer goals'}, {'text': 'more demos'}]
        assert 'by_person' not in rating and 'respondents' not in seen
        assert self.seen_by(self.dev2, survey)['my_answers'] is None

    def test_results_are_for_the_asker_and_managers_unless_shared(self):
        private = self.sent(title='Manager feedback', anonymous=False)
        self.answer(self.dev2, private)
        for user, allowed in [(self.dev, True), (self.owner, True), (self.manager, True), (self.dev2, False), (self.guest, False)]:
            seen = self.seen_by(user, private)
            assert seen['can_see_results'] is allowed, user
            assert (seen['results'] is not None) is allowed

        shared = self.sent(title='Team lunch', anonymous=False, share_results=True)
        assert self.seen_by(self.dev2, shared)['can_see_results'] is False   # not before answering
        assert self.answer(self.dev2, shared).json()['data']['can_see_results'] is True
        assert self.seen_by(self.guest, shared)['can_see_results'] is False
        self.client_for(self.dev).post(f"/api/surveys/{shared['id']}/close/")
        assert self.seen_by(self.guest, shared)['can_see_results'] is True    # everyone, once closed

    def test_named_surveys_show_who_answered_and_answers_can_change(self):
        survey = self.sent(anonymous=False)
        self.answer(self.dev2, survey, scale=10, text='Pair more')
        self.answer(self.dev3, survey, scale=9)
        res = self.answer(self.guest, survey, scale=5)
        assert res.json()['data']['can_change_answers'] is True
        res = self.answer(self.guest, survey, scale=6, choice='Rarely')
        assert res.json()['message'] == 'Your answers are updated.'
        assert SurveyResponse.objects.filter(survey_id=survey['id']).count() == 3
        mine = self.seen_by(self.guest, survey)['my_answers']
        assert mine[str(self.result_id(survey, 'scale'))] == 6

        seen = self.seen_by(self.manager, survey)
        scale = self.result(seen, 'scale')
        assert (scale['high'], scale['middle'], scale['low'], scale['net']) == (2, 0, 1, 33)
        assert [p['name'] for p in seen['respondents']] == ['Devtwo Asker', 'Devthree Asker', 'Guest Asker']
        assert {p['name']: p['value'] for p in self.result(seen, 'choice')['by_person']}['Guest Asker'] == 'Rarely'
        assert self.result(seen, 'text')['answers'][0] == {'text': 'Pair more', 'name': 'Devtwo Asker', 'avatar': None}
        choice = self.result(seen, 'choice')
        assert choice['choices'] == [{'text': 'Weekly', 'count': 2}, {'text': 'Monthly', 'count': 0}, {'text': 'Rarely', 'count': 1}]

    def result_id(self, survey, kind):
        return next(q['id'] for q in survey['questions'] if q['kind'] == kind)

    def test_closing_reopening_and_the_closing_time(self):
        shared = self.sent(share_results=True)
        for user in (self.dev2, self.dev3, self.guest):
            self.answer(user, shared)
        assert self.client_for(self.dev2).post(f"/api/surveys/{shared['id']}/close/").status_code == 403
        Notification.objects.all().delete()
        res = self.client_for(self.dev).post(f"/api/surveys/{shared['id']}/close/")
        assert res.status_code == 200 and res.json()['data']['is_closed'] and res.json()['data']['closed_by_name'] == 'Dev Asker'
        told = Notification.objects.filter(category='survey')
        assert sorted(n.recipient.username for n in told) == ['devthree@test.com', 'devtwo@test.com', 'guest@test.com']
        assert told.first().description == 'The results are ready to see.'
        assert self.answer(self.manager, shared).json()['detail'] == 'This survey is closed.'

        # A private survey closed by a manager only tells the asker.
        private = self.sent(title='Private', notify=False)
        Notification.objects.all().delete()
        self.client_for(self.manager).post(f"/api/surveys/{private['id']}/close/")
        assert [n.recipient for n in Notification.objects.all()] == [self.dev]

        res = self.client_for(self.owner).post(f"/api/surveys/{private['id']}/reopen/")
        assert res.status_code == 200 and res.json()['data']['is_closed'] is False
        assert self.client_for(self.owner).post(f"/api/surveys/{private['id']}/reopen/").json()['detail'] == 'This survey is still open.'

        timed = self.sent(title='Timed', notify=False, closes_at=(timezone.now() + timedelta(hours=3)).isoformat())
        Survey.objects.filter(pk=timed['id']).update(closes_at=timezone.now() - timedelta(minutes=1))
        assert self.seen_by(self.dev2, timed)['is_closed'] is True
        assert self.answer(self.dev2, timed).json()['detail'] == 'This survey is closed.'
        reopened = self.client_for(self.dev).post(f"/api/surveys/{timed['id']}/reopen/").json()['data']
        assert reopened['is_closed'] is False and reopened['closes_at'] is None

    def test_changing_and_deleting(self):
        survey = self.sent(anonymous=False)
        url = f"/api/surveys/{survey['id']}/"
        assert self.client_for(self.manager).patch(url, {'title': 'Mine now'}, format='json').status_code == 403
        res = self.client_for(self.dev).patch(url, {'title': 'Fortnightly pulse', 'questions': QUESTIONS[:2]}, format='json')
        assert res.status_code == 200 and res.json()['data']['title'] == 'Fortnightly pulse'
        survey = res.json()['data']
        assert len(survey['questions']) == 2

        q = {x['kind']: str(x['id']) for x in survey['questions']}
        self.client_for(self.dev2).post(f"/api/surveys/{survey['id']}/respond/",
                                        {'answers': {q['rating']: 4, q['scale']: 7}}, format='json')
        res = self.client_for(self.dev).patch(url, {'questions': QUESTIONS}, format='json')
        assert res.status_code == 400 and 'already answered' in res.json()['detail']
        res = self.client_for(self.dev).patch(url, {'share_results': True}, format='json')
        assert res.status_code == 400 and 'can’t be shared' in res.json()['detail']
        later = (timezone.now() + timedelta(days=2)).isoformat()
        assert self.client_for(self.dev).patch(url, {'closes_at': later}, format='json').json()['data']['closes_at']

        assert self.client_for(self.dev2).delete(url).status_code == 403
        res = self.client_for(self.owner).delete(url)
        assert res.status_code == 200 and not Survey.objects.exists() and not SurveyResponse.objects.exists()
