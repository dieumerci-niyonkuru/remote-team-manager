"""
Game Room: scores are worked out on the server from what the game reports,
impossible results are refused, leaderboards keep each person's best (lowest
for Reaction Time), only members can play, admins can turn the room off,
and taking first place tells the person who had it (unless they opted out,
and not over and over).
"""
from datetime import timedelta

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.games.models import GameScore
from apps.notifications.models import Notification
from apps.workspaces.models import Workspace, WorkspaceMember


def make_user(name):
    return User.objects.create_user(
        username=f'{name}@test.com', email=f'{name}@test.com', password='Test1234x',
        first_name=name.capitalize(), last_name='Player',
    )


@pytest.mark.django_db
class TestGameRoom:

    def setup_method(self):
        self.owner = make_user('owner')
        self.ana = make_user('ana')
        self.ben = make_user('ben')
        self.guest = make_user('guest')
        self.outsider = make_user('outsider')
        self.ws = Workspace.objects.create(name='Team', created_by=self.owner)
        for user, role in [(self.owner, 'owner'), (self.ana, 'developer'), (self.ben, 'developer'), (self.guest, 'viewer')]:
            WorkspaceMember.objects.create(workspace=self.ws, user=user, role=role)
        other = Workspace.objects.create(name='Elsewhere', created_by=self.outsider)
        WorkspaceMember.objects.create(workspace=other, user=self.outsider, role='owner')

    def client_for(self, user):
        client = APIClient()
        client.force_authenticate(user=user)
        return client

    def play(self, user, game, **detail):
        return self.client_for(user).post('/api/games/scores/', {'workspace': self.ws.id, 'game': game, 'detail': detail}, format='json')

    def board(self, user, game, period='week'):
        res = self.client_for(user).get('/api/games/leaderboard/', {'workspace': self.ws.id, 'game': game, 'period': period})
        assert res.status_code == 200, res.content
        return res.json()['data']

    def test_score_is_worked_out_on_the_server(self):
        res = self.play(self.ana, 'memory', moves=12, seconds=40, points=999999)
        assert res.status_code == 201, res.content
        data = res.json()['data']
        assert data['score']['score'] == 1000 - 4 * 20 - 40 * 4  # 760
        assert data['score']['score_text'] == '760 pts'
        assert data['first_time'] is True and res.json()['message'] == 'Your first score is on the board.'
        assert self.play(self.ana, 'reaction', rounds=[250, 300, 200, 350, 400]).json()['data']['score']['score'] == 300
        assert self.play(self.ana, 'typing', wpm=61, accuracy=97, chars=180).json()['data']['score']['score_text'] == '61 WPM'
        assert self.play(self.ana, 'words', correct=1, skipped=0).json()['data']['score']['score_text'] == '1 word'

    def test_impossible_results_are_refused(self):
        assert self.play(self.ana, 'memory', moves=3, seconds=40).status_code == 400
        assert self.play(self.ana, 'math', correct=999, wrong=0).status_code == 400
        assert self.play(self.ana, 'typing', wpm=900, accuracy=100, chars=100).status_code == 400
        res = self.play(self.ana, 'reaction', rounds=[90, 90, 95, 92, 91])
        assert res.status_code == 400 and 'faster than people' in res.json()['detail']
        assert self.play(self.ana, 'reaction', rounds=[200, 210]).status_code == 400
        assert self.play(self.ana, 'chess', moves=1).status_code == 400
        assert GameScore.objects.count() == 0

    def test_personal_best_and_leaderboard(self):
        self.play(self.ana, 'math', correct=10, wrong=2)
        res = self.play(self.ana, 'math', correct=14, wrong=1)
        assert res.json()['data']['personal_best'] is True and res.json()['message'] == 'New personal best!'
        res = self.play(self.ana, 'math', correct=9, wrong=0)
        assert res.json()['message'] == 'Saved. Your best is 14 correct.'
        self.play(self.ben, 'math', correct=14, wrong=0)  # a tie goes to whoever got there first
        board = self.board(self.owner, 'math')
        assert [(e['user_name'], e['score'], e['rank']) for e in board['entries']] == [('Ana Player', 14, 1), ('Ben Player', 14, 2)]
        assert board['me'] is None and board['players'] == 2

    def test_lower_is_better_for_reaction_time(self):
        self.play(self.ana, 'reaction', rounds=[300] * 5)
        self.play(self.ben, 'reaction', rounds=[250] * 5)
        self.play(self.ana, 'reaction', rounds=[400] * 5)
        entries = self.board(self.ana, 'reaction')['entries']
        assert [(e['user_name'], e['score']) for e in entries] == [('Ben Player', 250), ('Ana Player', 300)]

    def test_periods(self):
        self.play(self.ana, 'typing', wpm=50, accuracy=95, chars=150)
        old = GameScore.objects.get(user=self.ana)
        old.created_at = timezone.now() - timedelta(days=40)
        old.save()
        self.play(self.ben, 'typing', wpm=40, accuracy=90, chars=120)
        assert [e['user_name'] for e in self.board(self.ana, 'typing', 'week')['entries']] == ['Ben Player']
        assert [e['user_name'] for e in self.board(self.ana, 'typing', 'all')['entries']] == ['Ana Player', 'Ben Player']

    def test_taking_first_place_tells_the_previous_leader_once(self):
        self.play(self.ana, 'words', correct=8, skipped=1)
        self.play(self.ben, 'words', correct=9, skipped=0)
        notes = Notification.objects.filter(recipient=self.ana, category='game')
        assert notes.count() == 1
        assert notes[0].verb == 'took first place in Word Scramble'
        assert '9 words' in notes[0].description and notes[0].deep_link == f'/games?game=words&ws={self.ws.id}'
        self.play(self.ana, 'words', correct=10, skipped=0)  # Ana takes it back: Ben hears about it
        self.play(self.ben, 'words', correct=11, skipped=0)  # Ana loses it again, but was told recently
        assert Notification.objects.filter(recipient=self.ana, category='game').count() == 1
        assert Notification.objects.filter(recipient=self.ben, category='game').count() == 1
        # Beating yourself or a tie doesn't notify anyone.
        self.play(self.owner, 'words', correct=11, skipped=0)
        assert Notification.objects.filter(recipient=self.ben, category='game').count() == 1

    def test_opting_out_of_top_spot_notices(self):
        res = self.client_for(self.ana).patch('/api/games/prefs/', {'workspace': self.ws.id, 'notify_top_spot': False}, format='json')
        assert res.status_code == 200
        self.play(self.ana, 'math', correct=5, wrong=0)
        self.play(self.ben, 'math', correct=6, wrong=0)
        assert not Notification.objects.filter(recipient=self.ana, category='game').exists()
        summary = self.client_for(self.ana).get('/api/games/summary/', {'workspace': self.ws.id}).json()['data']
        assert summary['prefs'] == {'notify_top_spot': False}

    def test_summary(self):
        self.play(self.ana, 'memory', moves=10, seconds=30)
        self.play(self.guest, 'memory', moves=8, seconds=20)  # guests can play too
        data = self.client_for(self.ana).get('/api/games/summary/', {'workspace': self.ws.id}).json()['data']
        assert data['enabled'] is True and data['can_manage'] is False
        memory = next(g for g in data['games'] if g['key'] == 'memory')
        assert memory['leader']['user_name'] == 'Guest Player'
        assert memory['my_best'] == 840 and memory['my_week_rank'] == 2 and memory['plays_this_week'] == 2
        assert [r['user_name'] for r in data['recent']] == ['Guest Player', 'Ana Player']

    def test_people_who_left_drop_off_the_board(self):
        self.play(self.ben, 'math', correct=20, wrong=0)
        WorkspaceMember.objects.filter(workspace=self.ws, user=self.ben).delete()
        assert self.board(self.ana, 'math')['entries'] == []

    def test_outsiders_cant_play_or_look(self):
        assert self.play(self.outsider, 'math', correct=5, wrong=0).status_code == 404
        client = self.client_for(self.outsider)
        assert client.get('/api/games/summary/', {'workspace': self.ws.id}).status_code == 404
        assert client.get('/api/games/leaderboard/', {'workspace': self.ws.id, 'game': 'math'}).status_code == 404

    def test_admins_can_turn_the_room_off(self):
        self.play(self.ana, 'math', correct=5, wrong=0)
        res = self.client_for(self.ana).patch('/api/games/settings/', {'workspace': self.ws.id, 'enabled': False}, format='json')
        assert res.status_code == 403
        res = self.client_for(self.owner).patch('/api/games/settings/', {'workspace': self.ws.id, 'enabled': False}, format='json')
        assert res.status_code == 200 and 'Scores are kept' in res.json()['message']
        assert self.play(self.ana, 'math', correct=6, wrong=0).status_code == 403
        assert self.client_for(self.ana).get('/api/games/leaderboard/', {'workspace': self.ws.id, 'game': 'math'}).status_code == 403
        summary = self.client_for(self.ana).get('/api/games/summary/', {'workspace': self.ws.id}).json()['data']
        assert summary['enabled'] is False and summary['games'] == []
        self.client_for(self.owner).patch('/api/games/settings/', {'workspace': self.ws.id, 'enabled': True}, format='json')
        assert self.board(self.ana, 'math')['entries'][0]['score'] == 5
