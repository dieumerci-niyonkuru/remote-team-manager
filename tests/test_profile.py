"""
Your profile: a picture you can set, change or remove, a headline, bio,
location and time zone. Nobody can take another account's email address, and
the sign-in name can't be changed from the profile form.
"""
import io
import os

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image
from rest_framework.test import APIClient

from apps.accounts import serializers as account_serializers
from apps.accounts.models import User


def make_user(name):
    return User.objects.create_user(
        username=f'{name}@test.com', email=f'{name}@test.com', password='Test1234x',
        first_name=name.capitalize(), last_name='Person',
    )


def picture(name='me.png', size=(64, 64), color=(25, 118, 210)):
    buf = io.BytesIO()
    Image.new('RGB', size, color).save(buf, format='PNG')
    return SimpleUploadedFile(name, buf.getvalue(), content_type='image/png')


@pytest.mark.django_db
class TestProfile:

    def setup_method(self):
        self.amina = make_user('amina')
        self.brian = make_user('brian')

    def client_for(self, user):
        c = APIClient()
        c.force_authenticate(user=user)
        return c

    def test_profile_picture_can_be_set_changed_and_removed(self, settings, tmp_path):
        settings.MEDIA_ROOT = str(tmp_path)
        me = self.client_for(self.amina)

        res = me.patch('/api/auth/me/', {'avatar': picture()}, format='multipart')
        assert res.status_code == 200, res.data
        assert res.data['avatar_url']
        self.amina.refresh_from_db()
        first = self.amina.avatar.path
        assert os.path.exists(first)

        # A new picture replaces the old one, and the old file is deleted.
        res = me.patch('/api/auth/me/', {'avatar': picture('new.png', color=(13, 71, 161))}, format='multipart')
        assert res.status_code == 200, res.data
        self.amina.refresh_from_db()
        second = self.amina.avatar.path
        assert second != first
        assert not os.path.exists(first)
        assert os.path.exists(second)

        # Removing it clears the picture and its file.
        res = me.patch('/api/auth/me/', {'remove_avatar': True}, format='json')
        assert res.status_code == 200, res.data
        assert res.data['avatar_url'] is None
        self.amina.refresh_from_db()
        assert not self.amina.avatar
        assert not os.path.exists(second)

    def test_a_picture_must_be_an_image_under_the_size_limit(self, settings, tmp_path, monkeypatch):
        settings.MEDIA_ROOT = str(tmp_path)
        me = self.client_for(self.amina)
        not_a_picture = SimpleUploadedFile('notes.png', b'just some text', content_type='image/png')
        assert me.patch('/api/auth/me/', {'avatar': not_a_picture}, format='multipart').status_code == 400

        monkeypatch.setattr(account_serializers, 'AVATAR_MAX_BYTES', 100)
        res = me.patch('/api/auth/me/', {'avatar': picture(size=(200, 200))}, format='multipart')
        assert res.status_code == 400
        assert 'under 5 MB' in str(res.data['avatar'][0])
        self.amina.refresh_from_db()
        assert not self.amina.avatar

    def test_nobody_can_take_another_accounts_email(self):
        brian = self.client_for(self.brian)
        res = brian.patch('/api/auth/me/', {'email': 'AMINA@test.com'}, format='json')
        assert res.status_code == 400
        assert res.data['email'] == ['Another account already uses this email.']
        self.brian.refresh_from_db()
        assert self.brian.email == 'brian@test.com'

        # Amina still signs in, whatever letter case she types.
        res = APIClient().post('/api/auth/login/', {'email': 'Amina@Test.com', 'password': 'Test1234x'}, format='json')
        assert res.status_code == 200, res.data

        # Keeping your own address (in any case) is fine.
        assert brian.patch('/api/auth/me/', {'email': 'brian@test.com', 'first_name': 'Bri'}, format='json').status_code == 200

    def test_sign_in_name_cannot_be_changed_from_the_profile(self):
        brian = self.client_for(self.brian)
        res = brian.patch('/api/auth/me/', {'username': 'amina@test.com', 'headline': 'Designer'}, format='json')
        assert res.status_code == 200
        self.brian.refresh_from_db()
        assert self.brian.username == 'brian@test.com'
        assert self.brian.headline == 'Designer'

    def test_sign_up_refuses_an_email_that_differs_only_in_case(self):
        res = APIClient().post('/api/auth/register/', {
            'email': 'Amina@TEST.com', 'password': 'Another1234x!', 'password2': 'Another1234x!',
            'first_name': 'Copy', 'last_name': 'Cat',
        }, format='json')
        assert res.status_code == 400
        assert User.objects.filter(email__iexact='amina@test.com').count() == 1
