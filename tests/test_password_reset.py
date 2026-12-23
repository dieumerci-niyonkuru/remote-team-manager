"""Forgot password: asking for a link (/api/auth/password-reset/) and choosing
a new password with it (/api/auth/password-reset/confirm/)."""
import re

import pytest
from django.contrib.auth.tokens import default_token_generator
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode
from rest_framework.test import APIClient

from apps.accounts.models import User

ASK = '/api/auth/password-reset/'
CONFIRM = '/api/auth/password-reset/confirm/'
LOGIN = '/api/auth/login/'


def make_user(email='reset.person@pr.test', password='Original-pass-42'):
    return User.objects.create_user(username=email, email=email, password=password,
                                    first_name='Reset', last_name='Person')


def link_parts(user):
    return urlsafe_base64_encode(force_bytes(user.pk)), default_token_generator.make_token(user)


@pytest.mark.django_db
class TestAskForLink:

    def setup_method(self):
        self.client = APIClient()

    def test_sends_a_link_to_the_reset_page(self, mailoutbox, settings):
        settings.FRONTEND_URL = 'https://app.example.test'
        user = make_user()
        res = self.client.post(ASK, {'email': user.email}, format='json')
        assert res.status_code == 200
        assert len(mailoutbox) == 1
        mail = mailoutbox[0]
        assert mail.to == [user.email]
        assert 'RemoTeam' in mail.subject
        match = re.search(r'https://app\.example\.test/reset-password/([^/\s]+)/([^/\s]+)/', mail.body)
        assert match, mail.body
        uid, token = match.groups()
        assert default_token_generator.check_token(user, token)
        assert uid == urlsafe_base64_encode(force_bytes(user.pk))

    def test_email_is_matched_whatever_the_case(self, mailoutbox):
        user = make_user('mixed.case@pr.test')
        res = self.client.post(ASK, {'email': '  Mixed.Case@PR.test '}, format='json')
        assert res.status_code == 200
        assert len(mailoutbox) == 1
        assert mailoutbox[0].to == [user.email]

    def test_same_answer_when_no_account_has_that_email(self, mailoutbox):
        make_user()
        known = self.client.post(ASK, {'email': 'reset.person@pr.test'}, format='json')
        unknown = self.client.post(ASK, {'email': 'nobody@pr.test'}, format='json')
        assert unknown.status_code == known.status_code == 200
        assert unknown.data == known.data
        assert len(mailoutbox) == 1

    def test_no_email_for_a_deactivated_account(self, mailoutbox):
        user = make_user()
        user.is_active = False
        user.save(update_fields=['is_active'])
        res = self.client.post(ASK, {'email': user.email}, format='json')
        assert res.status_code == 200
        assert mailoutbox == []

    def test_blank_email_sends_nothing(self, mailoutbox):
        make_user()
        res = self.client.post(ASK, {'email': '   '}, format='json')
        assert res.status_code == 200
        assert mailoutbox == []


@pytest.mark.django_db
class TestChooseNewPassword:

    def setup_method(self):
        self.client = APIClient()
        self.user = make_user()

    def test_new_password_works_and_old_one_stops(self):
        uid, token = link_parts(self.user)
        res = self.client.post(CONFIRM, {'uid': uid, 'token': token, 'new_password': 'Fresh-river-2026'}, format='json')
        assert res.status_code == 200, res.data
        self.user.refresh_from_db()
        assert self.user.check_password('Fresh-river-2026')
        assert not self.user.check_password('Original-pass-42')
        login = self.client.post(LOGIN, {'email': self.user.email, 'password': 'Fresh-river-2026'}, format='json')
        assert login.status_code == 200

    def test_a_link_works_only_once(self):
        uid, token = link_parts(self.user)
        first = self.client.post(CONFIRM, {'uid': uid, 'token': token, 'new_password': 'Fresh-river-2026'}, format='json')
        assert first.status_code == 200
        again = self.client.post(CONFIRM, {'uid': uid, 'token': token, 'new_password': 'Another-lake-2027'}, format='json')
        assert again.status_code == 400
        assert 'expired' in again.data['error'] or 'used' in again.data['error']
        self.user.refresh_from_db()
        assert self.user.check_password('Fresh-river-2026')

    @pytest.mark.parametrize('weak', ['short1', '12345678901', 'password123'])
    def test_weak_passwords_are_refused_like_at_sign_up(self, weak):
        uid, token = link_parts(self.user)
        res = self.client.post(CONFIRM, {'uid': uid, 'token': token, 'new_password': weak}, format='json')
        assert res.status_code == 400
        assert res.data['error']
        assert isinstance(res.data['new_password'], list) and res.data['new_password']
        self.user.refresh_from_db()
        assert self.user.check_password('Original-pass-42')

    def test_a_refused_password_leaves_the_link_usable(self):
        uid, token = link_parts(self.user)
        weak = self.client.post(CONFIRM, {'uid': uid, 'token': token, 'new_password': 'short1'}, format='json')
        assert weak.status_code == 400
        ok = self.client.post(CONFIRM, {'uid': uid, 'token': token, 'new_password': 'Fresh-river-2026'}, format='json')
        assert ok.status_code == 200

    @pytest.mark.parametrize('uid', ['', 'not-base64!!', urlsafe_base64_encode(b'999999'), urlsafe_base64_encode(b'abc')])
    def test_broken_links_are_refused(self, uid):
        _, token = link_parts(self.user)
        res = self.client.post(CONFIRM, {'uid': uid, 'token': token, 'new_password': 'Fresh-river-2026'}, format='json')
        assert res.status_code == 400
        assert 'not valid' in res.data['error']

    def test_checking_a_good_link_changes_nothing(self):
        uid, token = link_parts(self.user)
        res = self.client.post(CONFIRM, {'uid': uid, 'token': token, 'check_only': True}, format='json')
        assert res.status_code == 200
        assert res.data == {'valid': True}
        self.user.refresh_from_db()
        assert self.user.check_password('Original-pass-42')
        # ...and the link still works afterwards.
        ok = self.client.post(CONFIRM, {'uid': uid, 'token': token, 'new_password': 'Fresh-river-2026'}, format='json')
        assert ok.status_code == 200

    def test_checking_a_used_link_says_so(self):
        uid, token = link_parts(self.user)
        self.client.post(CONFIRM, {'uid': uid, 'token': token, 'new_password': 'Fresh-river-2026'}, format='json')
        res = self.client.post(CONFIRM, {'uid': uid, 'token': token, 'check_only': True}, format='json')
        assert res.status_code == 400
        assert 'expired' in res.data['error'] or 'used' in res.data['error']

    def test_a_token_for_someone_else_is_refused(self):
        other = make_user('other.person@pr.test')
        uid, _ = link_parts(self.user)
        _, other_token = link_parts(other)
        res = self.client.post(CONFIRM, {'uid': uid, 'token': other_token, 'new_password': 'Fresh-river-2026'}, format='json')
        assert res.status_code == 400
        self.user.refresh_from_db()
        assert self.user.check_password('Original-pass-42')
