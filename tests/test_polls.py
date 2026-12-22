"""
Polls: quick team votes shared with the workspace. Everyone in the workspace
sees them and can vote, guests included; only members can ask. Anonymous
polls never say who voted, hidden results stay hidden until the poll closes,
and only the person who asked (or an owner or manager) can close or delete it.
"""
from datetime import timedelta

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.notifications.models import Notification
from apps.polls.models import Poll, PollVote
from apps.workspaces.models import ActivityFeed, Workspace, WorkspaceMember


def make_user(name):
    return User.objects.create_user(
        username=f'{name}@test.com', email=f'{name}@test.com', password='Test1234x',
        first_name=name.capitalize(), last_name='Voter',
    )


@pytest.mark.django_db
class TestPolls:

    def setup_method(self):
        self.owner = make_user('owner')
        self.manager = make_user('manager')
        self.dev = make_user('dev')
        self.dev2 = make_user('devtwo')
        self.guest = make_user('guest')
        self.outsider = make_user('outsider')
        self.ws = Workspace.objects.create(name='Team', created_by=self.owner)
        for user, role in [(self.owner, 'owner'), (self.manager, 'manager'), (self.dev, 'developer'),
                           (self.dev2, 'developer'), (self.guest, 'viewer')]:
            WorkspaceMember.objects.create(workspace=self.ws, user=user, role=role)
        self.other = Workspace.objects.create(name='Elsewhere', created_by=self.outsider)
        WorkspaceMember.objects.create(workspace=self.other, user=self.outsider, role='owner')

    def client_for(self, user):
        client = APIClient()
        client.force_authenticate(user=user)
        return client

    def ask(self, user=None, **fields):
        body = {'workspace': self.ws.id, 'question': 'Where should the retreat be?',
                'options': ['Kigali', 'Musanze', 'Rubavu'], **fields}
        return self.client_for(user or self.dev).post('/api/polls/', body, format='json')

    def posted(self, user=None, **fields):
        res = self.ask(user, **fields)
        assert res.status_code == 201, res.content
        return res.json()['data']

    def vote(self, user, poll, *texts):
        ids = [o['id'] for o in poll['options'] if o['text'] in texts]
        return self.client_for(user).post(f"/api/polls/{poll['id']}/vote/", {'options': ids}, format='json')

    def seen_by(self, user, poll):
        res = self.client_for(user).get(f"/api/polls/{poll['id']}/")
        assert res.status_code == 200, res.content
        return res.json()['data']

    def option(self, poll, text):
        return next(o for o in poll['options'] if o['text'] == text)

    def test_members_ask_guests_vote_and_outsiders_see_nothing(self):
        poll = self.posted(details='Pick one by Friday.')
        assert poll['question'] == 'Where should the retreat be?'
        assert [o['text'] for o in poll['options']] == ['Kigali', 'Musanze', 'Rubavu']
        assert poll['is_mine'] and poll['can_manage'] and poll['can_edit'] and not poll['is_closed']
        assert ActivityFeed.objects.filter(workspace=self.ws, object_type='poll', action='created').exists()

        # Everyone else in the workspace is told, with a link that opens the poll.
        told = Notification.objects.filter(category='poll')
        assert sorted(n.recipient.username for n in told) == [
            'devtwo@test.com', 'guest@test.com', 'manager@test.com', 'owner@test.com']
        note = told.first()
        assert note.verb == 'asked the team: “Where should the retreat be?”'
        assert note.deep_link == f"/polls?poll={poll['id']}&ws={self.ws.id}"

        # Not telling anyone is a choice.
        Notification.objects.all().delete()
        self.posted(question='Pizza on Friday?', options=['Yes', 'No'], notify=False)
        assert not Notification.objects.exists()

        # A guest sees polls and votes, but can't ask.
        listing = self.client_for(self.guest).get('/api/polls/', {'workspace': self.ws.id}).json()
        assert listing['can_ask'] is False and len(listing['data']) == 2
        assert self.ask(self.guest).status_code == 403
        assert self.vote(self.guest, poll, 'Musanze').status_code == 200
        assert self.client_for(self.dev).get('/api/polls/', {'workspace': self.ws.id}).json()['can_ask'] is True

        # Someone from another workspace can't see, vote on or close it.
        assert self.client_for(self.outsider).get('/api/polls/', {'workspace': self.ws.id}).status_code == 404
        assert self.client_for(self.outsider).get(f"/api/polls/{poll['id']}/").status_code == 404
        assert self.vote(self.outsider, poll, 'Kigali').status_code == 404
        assert self.client_for(self.outsider).post(f"/api/polls/{poll['id']}/close/").status_code == 404
        assert self.client_for(self.outsider).get('/api/polls/', {'workspace': self.other.id}).json()['data'] == []

    def test_a_poll_needs_a_question_and_different_options(self):
        assert self.ask(question='  ').json()['question'] == 'Write the question.'
        assert self.ask(options=['Kigali', '  ']).json()['options'] == 'Add at least two options.'
        assert 'listed twice' in self.ask(options=['Kigali', 'kigali ']).json()['options']
        assert self.ask(options=[f'Place {i}' for i in range(11)]).json()['options'] == 'A poll can have up to 10 options.'
        assert self.ask(options=['A' * 121, 'B']).status_code == 400
        past = (timezone.now() - timedelta(hours=1)).isoformat()
        assert self.ask(closes_at=past).json()['closes_at'] == 'Pick a closing time in the future.'
        far = (timezone.now() + timedelta(days=400)).isoformat()
        assert self.ask(closes_at=far).json()['closes_at'] == 'Pick a closing time within a year.'
        assert self.ask(closes_at='next week').json()['closes_at'] == 'Pick a closing date and time.'
        assert not Poll.objects.exists()

    def test_voting_changing_and_taking_back_a_vote(self):
        poll = self.posted()
        res = self.vote(self.dev2, poll, 'Kigali')
        assert res.status_code == 200 and res.json()['message'] == 'Vote saved.'
        seen = res.json()['data']
        assert seen['my_votes'] == [self.option(poll, 'Kigali')['id']] and seen['voter_count'] == 1
        assert self.option(seen, 'Kigali')['votes'] == 1
        assert self.option(seen, 'Kigali')['voters'][0]['name'] == 'Devtwo Voter'

        # One choice only, unless the poll allows several; changing your mind moves the vote.
        assert self.vote(self.dev2, poll, 'Kigali', 'Rubavu').json()['options'] == 'This poll takes one choice.'
        seen = self.vote(self.dev2, poll, 'Rubavu').json()['data']
        assert self.option(seen, 'Kigali')['votes'] == 0 and self.option(seen, 'Rubavu')['votes'] == 1
        assert PollVote.objects.filter(user=self.dev2).count() == 1

        # An option from another poll can't be chosen.
        other = self.posted(question='Pizza?', options=['Yes', 'No'], notify=False)
        res = self.client_for(self.dev2).post(f"/api/polls/{poll['id']}/vote/",
                                              {'options': [other['options'][0]['id']]}, format='json')
        assert res.status_code == 400 and res.json()['options'] == 'Choose from this poll’s options.'

        # Nothing chosen takes the vote back.
        res = self.client_for(self.dev2).post(f"/api/polls/{poll['id']}/vote/", {'options': []}, format='json')
        assert res.json()['message'] == 'Your vote is taken back.'
        assert res.json()['data']['voter_count'] == 0 and res.json()['data']['my_votes'] == []

        several = self.posted(question='Which days work?', options=['Mon', 'Tue', 'Wed'], multiple=True, notify=False)
        seen = self.vote(self.manager, several, 'Mon', 'Wed').json()['data']
        assert len(seen['my_votes']) == 2 and seen['voter_count'] == 1
        assert [o['votes'] for o in seen['options']] == [1, 0, 1]

    def test_anonymous_polls_never_say_who_voted(self):
        poll = self.posted(anonymous=True)
        res = self.vote(self.dev2, poll, 'Musanze')
        assert res.json()['message'] == 'Vote saved. Nobody can see who voted for what.'
        self.vote(self.owner, poll, 'Musanze')
        for user in (self.dev, self.owner, self.dev2):
            seen = self.seen_by(user, poll)
            assert self.option(seen, 'Musanze')['votes'] == 2
            assert all(o['voters'] == [] for o in seen['options'])
        # Each person still sees their own choice.
        assert self.seen_by(self.dev2, poll)['my_votes'] == [self.option(poll, 'Musanze')['id']]
        assert self.seen_by(self.dev, poll)['my_votes'] == []

    def test_hidden_results_show_only_how_many_voted_until_it_closes(self):
        poll = self.posted(hide_results=True)
        self.vote(self.dev2, poll, 'Kigali')
        self.vote(self.guest, poll, 'Kigali')
        self.vote(self.manager, poll, 'Rubavu')
        seen = self.seen_by(self.dev, poll)
        assert seen['results_hidden'] is True and seen['voter_count'] == 3
        assert all(o['votes'] is None and o['voters'] == [] for o in seen['options'])

        Notification.objects.all().delete()
        res = self.client_for(self.dev).post(f"/api/polls/{poll['id']}/close/")
        assert res.status_code == 200 and res.json()['message'] == 'Poll closed. The results are final.'
        seen = res.json()['data']
        assert seen['is_closed'] and not seen['results_hidden'] and seen['closed_by_name'] == 'Dev Voter'
        assert [o['votes'] for o in seen['options']] == [2, 0, 1]

        # Voters are told the result; the person who closed it isn't told about their own action.
        told = Notification.objects.filter(category='poll')
        assert sorted(n.recipient.username for n in told) == ['devtwo@test.com', 'guest@test.com', 'manager@test.com']
        assert told.first().description == 'Most votes: Kigali (2 votes).'
        assert self.vote(self.owner, poll, 'Rubavu').json()['detail'] == 'This poll is closed.'
        assert self.client_for(self.dev).post(f"/api/polls/{poll['id']}/close/").json()['detail'] == \
            'This poll is already closed.'

    def test_a_poll_closes_at_its_closing_time(self):
        poll = self.posted(closes_at=(timezone.now() + timedelta(hours=2)).isoformat())
        self.vote(self.dev2, poll, 'Kigali')
        Poll.objects.filter(pk=poll['id']).update(closes_at=timezone.now() - timedelta(minutes=5))
        seen = self.seen_by(self.dev, poll)
        assert seen['is_closed'] and seen['ended_at'] and seen['closed_by_name'] is None
        assert self.vote(self.guest, poll, 'Rubavu').json()['detail'] == 'This poll is closed.'
        assert self.client_for(self.dev).patch(f"/api/polls/{poll['id']}/", {'question': 'New?'},
                                               format='json').json()['detail'] == 'This poll is closed.'

    def test_only_the_asker_or_an_owner_or_manager_closes_or_deletes(self):
        poll = self.posted()
        assert self.seen_by(self.dev2, poll)['can_manage'] is False
        assert self.seen_by(self.manager, poll)['can_manage'] is True
        assert self.client_for(self.dev2).post(f"/api/polls/{poll['id']}/close/").status_code == 403
        assert self.client_for(self.guest).delete(f"/api/polls/{poll['id']}/").status_code == 403
        assert self.client_for(self.manager).post(f"/api/polls/{poll['id']}/close/").status_code == 200

        second = self.posted(notify=False)
        assert self.client_for(self.dev2).delete(f"/api/polls/{second['id']}/").status_code == 403
        res = self.client_for(self.owner).delete(f"/api/polls/{second['id']}/")
        assert res.status_code == 200 and res.json()['message'] == 'Poll deleted.'
        assert not Poll.objects.filter(pk=second['id']).exists()

    def test_the_wording_can_change_only_before_anyone_votes(self):
        poll = self.posted()
        url = f"/api/polls/{poll['id']}/"
        assert self.client_for(self.manager).patch(url, {'question': 'Retreat?'}, format='json').status_code == 403
        res = self.client_for(self.dev).patch(url, {'question': 'Where should the 2027 retreat be?',
                                                    'options': ['Kigali', 'Huye'], 'multiple': True}, format='json')
        assert res.status_code == 200, res.content
        seen = res.json()['data']
        assert seen['question'] == 'Where should the 2027 retreat be?' and seen['multiple'] is True
        assert [o['text'] for o in seen['options']] == ['Kigali', 'Huye']

        self.vote(self.dev2, seen, 'Huye')
        res = self.client_for(self.dev).patch(url, {'question': 'Something else?'}, format='json')
        assert res.status_code == 400 and 'already voted' in res.json()['detail']
        assert self.client_for(self.dev).patch(url, {'anonymous': True}, format='json').status_code == 400
        later = (timezone.now() + timedelta(days=3)).isoformat()
        res = self.client_for(self.dev).patch(url, {'closes_at': later}, format='json')
        assert res.status_code == 200 and res.json()['data']['closes_at']
        assert self.option(res.json()['data'], 'Huye')['votes'] == 1
