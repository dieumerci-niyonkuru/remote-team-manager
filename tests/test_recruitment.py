"""
AI Candidate Screening (TalentVerify AI): only the hiring team sees candidates; each organisation sets
its own criteria, approves them as numbered versions and chooses how people
apply (its own application page and form, Google Forms or Sheets, ZIP upload,
an external link or the API). Each requirement is checked with evidence;
must-haves stay separate from the score; possible problems are flagged,
never declared fraud; people record results and make every decision; and
everything is logged.
"""
import base64
import io
import json
import os
import zipfile
from datetime import timedelta
from zoneinfo import ZoneInfo
from unittest import mock

from types import SimpleNamespace

import pytest
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.events.models import CalendarEvent
from apps.hr.models import JobPosting
from apps.notifications.models import Notification
from apps.recruitment.extract import highest_level
from apps.recruitment.models import Candidate, CandidateDocument, HiringTeamMember, RecruitmentEvent, Vacancy
from apps.workspaces.models import Workspace, WorkspaceMember


def make_user(name):
    return User.objects.create_user(username=f'{name}@test.com', email=f'{name}@test.com', password='Test1234x',
                                    first_name=name.capitalize(), last_name='Tester')


def pdf(lines, producer=None):
    """A small real PDF whose text pypdf can read."""
    esc = lambda s: s.replace('\\', '\\\\').replace('(', '\\(').replace(')', '\\)')  # noqa: E731
    content = 'BT /F1 11 Tf 50 750 Td 14 TL ' + ' '.join(f'({esc(line)}) Tj T*' for line in lines) + ' ET'
    objects = [
        '<< /Type /Catalog /Pages 2 0 R >>',
        '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
        '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
        f'<< /Length {len(content)} >>\nstream\n{content}\nendstream',
        '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
        f'<< /Producer ({producer or "Microsoft Word"}) /CreationDate (D:20240101000000) /ModDate (D:20240101000000) >>',
    ]
    out, offsets = b'%PDF-1.4\n', []
    for i, obj in enumerate(objects, 1):
        offsets.append(len(out))
        out += f'{i} 0 obj\n{obj}\nendobj\n'.encode('latin-1')
    xref = len(out)
    out += f'xref\n0 {len(objects) + 1}\n0000000000 65535 f \n'.encode() + b''.join(f'{o:010d} 00000 n \n'.encode() for o in offsets)
    out += f'trailer\n<< /Size {len(objects) + 1} /Root 1 0 R /Info 6 0 R >>\nstartxref\n{xref}\n%%EOF'.encode()
    return out


def docx(lines):
    body = ''.join(f'<w:p><w:r><w:t>{line}</w:t></w:r></w:p>' for line in lines)
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, 'w') as z:
        z.writestr('word/document.xml', f'<w:document xmlns:w="x"><w:body>{body}</w:body></w:document>')
    return buf.getvalue()


def zip_of(files):
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, 'w', zipfile.ZIP_DEFLATED) as z:
        for name, data in files.items():
            z.writestr(name, data)
    return buf.getvalue()


SHARED_DEGREE = pdf(['University of Kigali', 'This is to certify that Alice Uwase', 'has been awarded the degree of',
                     'Bachelor of Science in Computer Science', 'Graduated 2022'])
ALICE_CV = pdf(['Alice Uwase', 'alice.uwase@mail.com  +250 788 123 456', 'Professional summary',
                'Software developer with 3 years of professional experience building Python and Django apps.',
                'Skills: Python, Django, PostgreSQL'])


def recruitment_zip():
    return zip_of({
        'Software_Engineer/Candidate_001/CV.pdf': ALICE_CV,
        'Software_Engineer/Candidate_001/Degree.pdf': SHARED_DEGREE,
        'Software_Engineer/Candidate_002/Resume.docx': docx([
            'Bob Mugabo', 'bob@mail.com', 'Experience', 'Sales assistant 2019 - 2023', 'Skills: Excel, customer service',
            'Education: Bachelor of Commerce']),
        'Software_Engineer/Candidate_002/Degree.pdf': SHARED_DEGREE,  # the same file as Alice's
        'Software_Engineer/Candidate_003/CV.pdf': pdf([
            'Carol Ineza', 'carol@mail.com', 'Higher National Diploma in Information Technology',
            'Python and Django projects', 'Junior developer 2023 - present']),
        'Software_Engineer/Candidate_003/Certificate.pdf': pdf(['Certificate of completion', 'Awarded to Someone Else',
                                                                'Advanced Python course'], producer='Adobe Photoshop 2024'),
        'Software_Engineer/Applicants.xlsx': b'not really excel',
        'Software_Engineer/tool.exe': b'MZ',
        'Software_Engineer/.DS_Store': b'',
    })


RULES = [
    {'name': "Bachelor's degree", 'category': 'education', 'kind': 'mandatory', 'weight': 25, 'min_level': 'bachelor',
     'keywords': ['Computer Science', 'Information Technology', 'Software Engineering']},
    {'name': 'Python', 'category': 'skill', 'kind': 'mandatory', 'weight': 20},
    {'name': 'Django', 'category': 'skill', 'kind': 'preferred', 'weight': 15},
    {'name': 'Database', 'category': 'skill', 'kind': 'preferred', 'weight': 15, 'keywords': ['PostgreSQL', 'MySQL', 'SQL']},
    {'name': 'Experience', 'category': 'experience', 'kind': 'mandatory', 'weight': 25, 'min_years': 2},
]
ALL_CHANNELS = ['upload', 'sheet', 'portal', 'api']


def result(candidate, name):
    return next(r for r in candidate.assessment if r['name'] == name)


@pytest.mark.parametrize('text, level, recognised', [
    ('Qualification: A0 in Information Technology, College of Science and Technology', 'bachelor', 'Rwanda'),
    ('Advanced Diploma (A1) in Accounting, IPRC Kigali', 'advanced_diploma', ''),
    ('Languages: English A2, French B1. Secondary school in Huye.', None, ''),
    ('Licence en Informatique, Université de Kinshasa', 'bachelor', 'francophone'),
    ('Driving licence category B. Diploma in Business', 'diploma', ''),
    ('Higher National Diploma (HND) in Electrical Engineering', 'advanced_diploma', 'West Africa'),
    ('OND in Computer Science, 2018', 'diploma', 'OND'),
    ('BTS Comptabilité et Gestion, Douala', 'advanced_diploma', 'francophone'),
    ('Maîtrise en Droit, Université de Dakar', 'master', 'Maîtrise'),
    ('KCSE 2015, Alliance High School', 'certificate', 'secondary-school'),
    ('Postgraduate Diploma in Project Management', 'bachelor', 'after a bachelor'),
])
def test_african_qualifications_are_read_at_their_level(text, level, recognised):
    found, evidence = highest_level([SimpleNamespace(id=1, original_name='CV.pdf', text=text)])
    assert found == level
    if recognised:
        assert recognised in evidence['recognised']


@pytest.mark.django_db
class TestRecruitment:

    @pytest.fixture(autouse=True)
    def private_storage(self, settings, tmp_path):
        settings.PRIVATE_MEDIA_ROOT = str(tmp_path / 'private')
        settings.GEMINI_API_KEY = ''
        cache.clear()

    def setup_method(self):
        self.owner = make_user('owner')
        self.dev = make_user('dev')
        self.recruiter = make_user('recruiter')
        self.verifier = make_user('verifier')
        self.outsider = make_user('outsider')
        self.ws = Workspace.objects.create(name='Bank', created_by=self.owner)
        for user, role in [(self.owner, 'owner'), (self.dev, 'developer'), (self.recruiter, 'developer'), (self.verifier, 'developer')]:
            WorkspaceMember.objects.create(workspace=self.ws, user=user, role=role)
        HiringTeamMember.objects.create(workspace=self.ws, user=self.recruiter, role='recruiter')
        HiringTeamMember.objects.create(workspace=self.ws, user=self.verifier, role='verifier')
        other = Workspace.objects.create(name='Other', created_by=self.outsider)
        WorkspaceMember.objects.create(workspace=other, user=self.outsider, role='owner')

    def client_for(self, user):
        client = APIClient()
        client.force_authenticate(user=user)
        return client

    def vacancy(self, rules=RULES, channels=ALL_CHANNELS, approve=True):
        owner = self.client_for(self.owner)
        res = owner.post('/api/recruitment/vacancies/', {'workspace': self.ws.id, 'title': 'Software Engineer',
                                                         'description': 'Build our banking apps.', 'channels': channels}, format='json')
        assert res.status_code == 201, res.content
        vid = res.json()['data']['id']
        if rules:
            res = owner.put(f'/api/recruitment/vacancies/{vid}/requirements/', {'requirements': rules}, format='json')
            assert res.status_code == 200, res.content
            if approve:
                res = owner.post(f'/api/recruitment/vacancies/{vid}/criteria/approve/', {'note': 'Agreed with the CTO'}, format='json')
                assert res.status_code == 200, res.content
        return vid

    def run_upload(self, vid, data, user=None, name='applications.zip'):
        client = self.client_for(user or self.owner)
        res = client.post(f'/api/recruitment/vacancies/{vid}/upload/', {'files': [SimpleUploadedFile(name, data)]}, format='multipart')
        assert res.status_code == 201, res.content
        job = res.json()['data']
        res = client.post(f'/api/recruitment/imports/{job["id"]}/confirm/', {'groups': job['groups']}, format='json')
        assert res.status_code == 200, res.content
        for _ in range(20):
            job = client.post(f'/api/recruitment/imports/{job["id"]}/process/', {'limit': 3}, format='json').json()['data']
            if job['status'] == 'done':
                return job
        raise AssertionError('processing never finished')

    # ─── Access ──────────────────────────────────────────────────────────

    def test_only_the_hiring_team_sees_candidates(self):
        vid = self.vacancy()
        res = self.client_for(self.dev).get('/api/recruitment/vacancies/', {'workspace': self.ws.id})
        assert res.status_code == 403 and 'hiring team' in res.json()['detail']
        assert self.client_for(self.outsider).get(f'/api/recruitment/vacancies/{vid}/').status_code == 404
        assert self.client_for(self.recruiter).get(f'/api/recruitment/vacancies/{vid}/').status_code == 200
        assert self.client_for(self.recruiter).post('/api/recruitment/vacancies/', {'workspace': self.ws.id, 'title': 'X'},
                                                    format='json').status_code == 403
        res = self.client_for(self.owner).post('/api/recruitment/team/', {'workspace': self.ws.id, 'user': self.dev.id,
                                                                          'role': 'panel'}, format='json')
        assert res.status_code == 201
        assert self.client_for(self.dev).get(f'/api/recruitment/vacancies/{vid}/').status_code == 200
        assert self.client_for(self.recruiter).post('/api/recruitment/team/', {'workspace': self.ws.id, 'user': self.dev.id,
                                                                               'role': 'hr_manager'}, format='json').status_code == 403

    # ─── Criteria: drafted, approved, versioned ──────────────────────────

    def test_criteria_are_checked_when_saved(self):
        vid = self.vacancy(rules=None)
        put = lambda rules: self.client_for(self.owner).put(f'/api/recruitment/vacancies/{vid}/requirements/',  # noqa: E731
                                                            {'requirements': rules}, format='json')
        assert put([{'name': 'Python', 'weight': 150}]).status_code == 400
        assert put([{'name': 'CV', 'category': 'document'}]).json()['detail'] == '“CV”: choose which document is required.'
        res = put([{'name': 'Python', 'kind': 'mandatory', 'weight': 60}, {'name': 'Experience', 'category': 'experience', 'weight': 30},
                   {'name': 'Written test', 'category': 'assessment', 'weight': 10, 'pass_mark': 50, 'min_level': 'phd'}])
        assert res.status_code == 200 and 'add up to 100' not in res.json()['message']
        data = res.json()['data']
        assert data[1]['min_years'] == 0 and data[2]['pass_mark'] == 50 and data[2]['min_level'] == ''
        assert data[2]['condition'] == 'Assessment passed with at least 50, recorded by the hiring team.'
        assert len({r['key'] for r in data}) == 3
        assert 'Approve them' in res.json()['message']
        assert self.client_for(self.recruiter).post(f'/api/recruitment/vacancies/{vid}/criteria/approve/').status_code == 403

    def test_candidates_are_assessed_only_against_approved_criteria(self):
        vid = self.vacancy(approve=False)
        self.run_upload(vid, recruitment_zip())
        alice = Candidate.objects.get(email='alice.uwase@mail.com')
        assert alice.band == 'not_assessed' and alice.assessment == [] and alice.criteria_version is None
        owner = self.client_for(self.owner)
        res = owner.post(f'/api/recruitment/vacancies/{vid}/criteria/approve/', {'note': 'First version'}, format='json')
        assert res.status_code == 200 and 'Version 1 approved. 3 candidates re-checked' in res.json()['message']
        alice.refresh_from_db()
        assert alice.criteria_version == 1 and alice.band == 'strong'
        assert owner.post(f'/api/recruitment/vacancies/{vid}/criteria/approve/').json()['detail'] == 'Nothing has changed since version 1.'

    def test_criteria_versions_keep_the_record(self):
        vid = self.vacancy()
        self.run_upload(vid, recruitment_zip())
        owner = self.client_for(self.owner)
        bob = Candidate.objects.get(email='bob@mail.com')
        owner.post(f'/api/recruitment/candidates/{bob.id}/stage/', {'stage': 'rejected', 'reason': 'Missing Python, a must-have'},
                   format='json')
        reqs = owner.get(f'/api/recruitment/vacancies/{vid}/').json()['data']['requirements']
        reqs = [r for r in reqs if r['name'] != 'Database']
        reqs[1]['weight'] = 30
        reqs.append({'name': 'Java', 'category': 'skill', 'kind': 'preferred', 'weight': 5})
        res = owner.put(f'/api/recruitment/vacancies/{vid}/requirements/', {'requirements': reqs}, format='json')
        assert {'Added “Java” (nice-to-have, weight 5).', 'Removed “Database”.', '“Python”: weight 20 → 30.'} <= set(res.json()['changes'])
        alice = Candidate.objects.get(email='alice.uwase@mail.com')
        assert alice.criteria_version == 1 and result(alice, 'Database')  # still the approved version
        detail = owner.get(f'/api/recruitment/vacancies/{vid}/').json()['data']
        assert detail['draft_changed'] is True and detail['approved']['number'] == 1 and 'Removed “Database”.' in detail['changes']

        res = owner.post(f'/api/recruitment/vacancies/{vid}/criteria/approve/', {'note': 'Java added after the CTO review'}, format='json')
        assert res.status_code == 200 and '1 candidates already decided on keep their earlier assessment' in res.json()['message']
        alice.refresh_from_db()
        bob.refresh_from_db()
        assert alice.criteria_version == 2 and result(alice, 'Java')['status'] == 'missing'
        assert not any(r['name'] == 'Database' for r in alice.assessment)
        assert [h['version'] for h in alice.assessment_history] == [1, 2]
        assert bob.criteria_version == 1 and bob.stage == 'rejected'

        versions = owner.get(f'/api/recruitment/vacancies/{vid}/criteria/versions/').json()['data']
        assert [v['number'] for v in versions] == [2, 1]
        assert versions[0]['note'] == 'Java added after the CTO review' and versions[0]['approved_by'] == 'Owner Tester'
        assert versions[0]['candidates'] == 2 and versions[1]['candidates'] == 1
        assert any('Database' in r['name'] for r in versions[1]['requirements'])

        owner.patch(f'/api/recruitment/vacancies/{vid}/', {'shortlist_at': 90}, format='json')
        assert owner.get(f'/api/recruitment/vacancies/{vid}/').json()['data']['changes'] == ['Strong-match threshold 80 → 90.']
        res = owner.post(f'/api/recruitment/vacancies/{vid}/criteria/discard/')
        assert res.status_code == 200 and Vacancy.objects.get(id=vid).shortlist_at == 80
        assert owner.get(f'/api/recruitment/vacancies/{vid}/').json()['data']['draft_changed'] is False
        actions = list(RecruitmentEvent.objects.filter(vacancy_id=vid).values_list('action', flat=True))
        assert actions.count('criteria_approved') == 2 and 'criteria_draft' in actions

    # ─── Reading and assessing ───────────────────────────────────────────

    def test_a_zip_of_candidate_folders_is_read_and_assessed(self, settings):
        vid = self.vacancy()
        client = self.client_for(self.recruiter)
        res = client.post(f'/api/recruitment/vacancies/{vid}/upload/', {'files': [SimpleUploadedFile('apps.zip', recruitment_zip())]},
                          format='multipart')
        assert res.status_code == 201, res.content
        job = res.json()['data']
        names = {g['name']: g for g in job['groups']}
        assert set(names) == {'Candidate 001', 'Candidate 002', 'Candidate 003', 'Applicant list'}
        assert names['Applicant list']['skip'] is True
        assert any('.exe' in p['reason'] for p in job['problems'])
        for f in job['files']:
            assert not f['stored'].startswith('media') and os.path.exists(os.path.join(settings.PRIVATE_MEDIA_ROOT, f['stored']))
        job = self.run_upload(vid, recruitment_zip(), user=self.recruiter)
        assert job['summary']['candidates'] == 3 and job['summary']['documents'] == 6

        alice = Candidate.objects.get(email='alice.uwase@mail.com')
        assert alice.name == 'Alice Uwase' and alice.phone.startswith('+250') and alice.source == 'upload'
        assert alice.meets_mandatory is True and alice.band == 'strong' and alice.score == 100
        python = result(alice, 'Python')
        assert python['status'] == 'meets' and python['evidence'][0]['document'] == 'CV.pdf'
        assert 'Python' in python['evidence'][0]['snippet'] and python['missing'] == ''
        assert python['condition'] == 'The documents show Python.'
        education = result(alice, "Bachelor's degree")
        assert education['status'] == 'meets' and 'Computer Science' in education['note']

        bob = Candidate.objects.get(email='bob@mail.com')
        assert bob.meets_mandatory is False and bob.band == 'missing_mandatory'
        assert result(bob, 'Python')['status'] == 'missing' and result(bob, 'Python')['missing'] == 'Any mention of Python.'
        assert any(f['code'] == 'duplicate_file' for f in bob.risk_flags)  # Alice's degree, again

        carol = Candidate.objects.get(email='carol@mail.com')
        education = result(carol, "Bachelor's degree")
        assert education['status'] == 'missing' and 'diploma' in education['note']
        assert education['missing'].startswith("Proof of a bachelor's degree in Computer Science")
        codes = {f['code'] for f in carol.risk_flags}
        assert {'name_mismatch', 'edited'} <= codes
        # The system never rejects anyone: people decide.
        assert set(Candidate.objects.filter(vacancy_id=vid).values_list('stage', flat=True)) == {'assessed'}
        assert RecruitmentEvent.objects.filter(vacancy_id=vid, action='assessed').exists()

    def test_accepted_equivalent_qualifications(self):
        rules = [dict(RULES[0], equivalents=['Higher National Diploma in Information Technology', 'HND in IT'])] + RULES[1:]
        vid = self.vacancy(rules)
        self.run_upload(vid, recruitment_zip())
        carol = Candidate.objects.get(email='carol@mail.com')
        education = result(carol, "Bachelor's degree")
        assert education['status'] == 'meets' and 'Accepted equivalent' in education['note']
        assert 'Also accepted: Higher National Diploma in Information Technology' in education['condition']

    def test_a_rwandan_a0_meets_a_bachelors_requirement(self):
        vid = self.vacancy()
        self.run_upload(vid, zip_of({'Eric_Nkusi_CV.txt': b'Eric Nkusi\neric@mail.com\nA0 in Computer Science, University of Rwanda'
                                                          b'\nPython developer, 3 years of experience with Django and SQL'}))
        eric = Candidate.objects.get(email='eric@mail.com')
        education = result(eric, "Bachelor's degree")
        assert education['status'] == 'meets' and 'Recognised as: A0' in education['note']
        assert eric.band == 'strong'

    def test_interview_questions_aim_at_gaps(self, settings):
        vid = self.vacancy()
        self.run_upload(vid, recruitment_zip())
        carol = Candidate.objects.get(email='carol@mail.com')
        url = f'/api/recruitment/candidates/{carol.id}/interview-questions/'
        res = self.client_for(self.verifier).post(url)
        data = res.json()['data']
        assert res.status_code == 200 and data['source'] == 'rules'
        whys = ' | '.join(q['why'] for q in data['questions'])
        assert "Bachelor's degree" in whys and 'A document worth a closer look' in whys
        settings.GEMINI_API_KEY = 'test-key'
        reply = json.dumps({'questions': [{'question': '**How** did you use Django?', 'why': 'Django'}, {'nope': 1}]})
        with mock.patch('apps.ai.views.call_gemini', return_value=reply) as gemini:
            data = self.client_for(self.owner).post(url).json()['data']
        assert data == {'questions': [{'question': 'How did you use Django?', 'why': 'Django'}], 'source': 'ai'}
        assert 'never about age' in gemini.call_args[0][1]
        with mock.patch('apps.ai.views.call_gemini', side_effect=RuntimeError('down')):
            assert self.client_for(self.owner).post(url).json()['data']['source'] == 'rules'
        assert self.client_for(self.dev).post(url).status_code == 403

    def test_unsafe_and_unreadable_files(self):
        vid = self.vacancy()
        data = zip_of({'../../evil.txt': b'x', 'inner.zip': zip_of({'a.txt': b'a'}), 'Jane_Doe_CV.txt': b'Jane Doe\nPython developer',
                       'Jane_Doe_Degree.jpg': b'\xff\xd8 not a real picture'})
        res = self.client_for(self.owner).post(f'/api/recruitment/vacancies/{vid}/upload/',
                                               {'files': [SimpleUploadedFile('a.zip', data)]}, format='multipart')
        job = res.json()['data']
        reasons = ' '.join(p['reason'] for p in job['problems'])
        assert 'outside the upload' in reasons and 'ZIP inside a ZIP' in reasons
        assert [g['name'] for g in job['groups']] == ['Jane Doe'] and len(job['groups'][0]['files']) == 2
        self.run_upload(vid, data)
        jane = Candidate.objects.get(name='Jane Doe')
        degree = jane.documents.get(original_name='Jane_Doe_Degree.jpg')
        assert degree.status == 'unreadable' and 'AI reading is not set up' in degree.note
        assert any(f['code'] == 'unreadable' for f in jane.risk_flags)

    def test_channels_are_chosen_per_vacancy(self):
        vid = self.vacancy(channels=['portal'])
        owner = self.client_for(self.owner)
        res = owner.post(f'/api/recruitment/vacancies/{vid}/upload/', {'files': [SimpleUploadedFile('a.zip', recruitment_zip())]},
                         format='multipart')
        assert res.status_code == 400 and 'turned off' in res.json()['detail']
        assert owner.patch(f'/api/recruitment/vacancies/{vid}/', {'channels': ['external']}, format='json').status_code == 400
        assert owner.patch(f'/api/recruitment/vacancies/{vid}/', {'channels': ['google_form'], 'google_form_url': 'https://evil.example/f'},
                           format='json').status_code == 400
        res = owner.patch(f'/api/recruitment/vacancies/{vid}/', {'channels': ['google_form', 'external', 'magic']}, format='json')
        assert res.json()['detail'] == 'Unknown application channel.'
        res = owner.patch(f'/api/recruitment/vacancies/{vid}/', {
            'channels': ['external', 'google_form'], 'external_url': 'https://jobs.example.com/se',
            'google_form_url': 'https://forms.gle/abc123'}, format='json')
        assert res.status_code == 200 and res.json()['data']['channels'] == ['google_form', 'external']
        token = Vacancy.objects.get(id=vid).apply_token
        page = APIClient().get(f'/api/recruitment/apply/{token}/').json()['data']
        assert page['open'] is False and page['external_url'] == 'https://jobs.example.com/se' and page['form'] == []
        owner.patch(f'/api/recruitment/vacancies/{vid}/', {'new_link': True}, format='json')
        assert APIClient().get(f'/api/recruitment/apply/{token}/').status_code == 404

    def test_ai_reads_scans_and_explains_each_requirement(self, settings):
        settings.GEMINI_API_KEY = 'test-key'
        vid = self.vacancy()
        with mock.patch('apps.ai.views.call_gemini', return_value='Diploma\nKwame Mensah\nBachelor of Science in Information Technology'):
            self.run_upload(vid, zip_of({'Kwame_Mensah_Degree.png': b'png bytes', 'Kwame_Mensah_CV.txt': b'Kwame Mensah\nPython'}))
        kwame = Candidate.objects.get(name='Kwame Mensah')
        scan = kwame.documents.get(ext='.png')
        assert scan.status == 'read' and scan.text_source == 'ai_scan'
        owner = self.client_for(self.owner)
        with mock.patch('apps.ai.views.call_gemini', return_value='**The CV shows Python.** Experience is not shown.'):
            res = owner.post(f'/api/recruitment/candidates/{kwame.id}/explain/')
        assert res.status_code == 200 and res.json()['data']['ai_summary'] == 'The CV shows Python. Experience is not shown.'
        python_key = result(kwame, 'Python')['key']
        reply = json.dumps({'summary': 'Python is shown; experience is not.',
                            'requirements': {python_key: 'Python appears in the CV.', 'made-up': 'Ignore me'}})
        owner.patch(f'/api/recruitment/vacancies/{vid}/', {'ai_settings': {'guidance': 'Treat any HND as a diploma.'}}, format='json')
        owner.post(f'/api/recruitment/vacancies/{vid}/criteria/approve/')
        with mock.patch('apps.ai.views.call_gemini', return_value=reply) as gemini:
            res = owner.post(f'/api/recruitment/candidates/{kwame.id}/explain/')
        assert 'Do not recommend hiring or rejecting' in gemini.call_args[0][1]
        assert 'Treat any HND as a diploma.' in gemini.call_args[0][0]
        assert res.json()['data']['ai_explanations'] == {python_key: 'Python appears in the CV.'}
        row = next(r for r in owner.get(f'/api/recruitment/candidates/{kwame.id}/').json()['data']['assessment'] if r['key'] == python_key)
        assert row['ai_explanation'] == 'Python appears in the CV.'

        owner.patch(f'/api/recruitment/vacancies/{vid}/', {'ai_settings': {'summaries': False}}, format='json')
        assert 'approves' in owner.patch(f'/api/recruitment/vacancies/{vid}/', {'ai_settings': {'summaries': False}},
                                         format='json').json()['message']
        owner.post(f'/api/recruitment/vacancies/{vid}/criteria/approve/')
        assert owner.post(f'/api/recruitment/candidates/{kwame.id}/explain/').status_code == 400

        reply = json.dumps({'requirements': [{'name': 'Python', 'category': 'skill', 'kind': 'mandatory', 'weight': 60},
                                             {'name': 'Bad', 'category': 'astrology', 'weight': 40}]})
        owner.patch(f'/api/recruitment/vacancies/{vid}/', {'description': 'We need a Python developer who knows banking systems well.'}, format='json')
        with mock.patch('apps.ai.views.call_gemini', return_value=reply):
            res = owner.post(f'/api/recruitment/vacancies/{vid}/suggest-requirements/')
        assert [s['name'] for s in res.json()['data']] == ['Python']

    # ─── People decide ───────────────────────────────────────────────────

    def test_decisions_need_reasons_and_the_right_role(self):
        vid = self.vacancy()
        self.run_upload(vid, recruitment_zip())
        alice = Candidate.objects.get(email='alice.uwase@mail.com')
        url = f'/api/recruitment/candidates/{alice.id}/stage/'
        assert self.client_for(self.recruiter).post(url, {'stage': 'rejected', 'reason': 'no'}, format='json').status_code == 400
        assert self.client_for(self.recruiter).post(url, {'stage': 'shortlisted'}, format='json').status_code == 200
        assert self.client_for(self.recruiter).post(url, {'stage': 'selected', 'reason': 'Best match for every requirement'},
                                                    format='json').status_code == 403
        assert self.client_for(self.owner).post(url, {'stage': 'hired', 'reason': 'Interview went very well'}, format='json').status_code == 400
        assert self.client_for(self.owner).post(url, {'stage': 'selected', 'reason': 'Best match for every requirement'}, format='json').status_code == 200
        assert self.client_for(self.owner).post(url, {'stage': 'hired', 'reason': 'Accepted the offer on 3 March'}, format='json').status_code == 200
        alice.refresh_from_db()
        assert alice.stage == 'hired' and alice.decision_reason == 'Accepted the offer on 3 March'
        assert alice.events.filter(action='stage').count() == 3
        res = self.client_for(self.owner).post(f'/api/recruitment/vacancies/{vid}/move/',
                                               {'stage': 'rejected', 'reason': 'Missing must-have requirements', 'candidates': [
                                                   c.id for c in Candidate.objects.exclude(id=alice.id)]}, format='json')
        assert res.json()['data']['moved'] == 2

    def test_reviewers_record_results_and_comments(self):
        rules = RULES + [{'name': 'Technical interview', 'category': 'interview', 'kind': 'mandatory', 'weight': 20, 'pass_mark': 60}]
        vid = self.vacancy(rules)
        self.run_upload(vid, recruitment_zip())
        HiringTeamMember.objects.create(workspace=self.ws, user=self.dev, role='panel')
        alice = Candidate.objects.get(email='alice.uwase@mail.com')
        interview = result(alice, 'Technical interview')
        assert interview['status'] == 'awaiting' and alice.meets_mandatory is None and alice.band == 'strong'
        listed = self.client_for(self.owner).get(f'/api/recruitment/vacancies/{vid}/candidates/').json()['data']
        assert [c['meets_mandatory'] for c in listed] == [None, False, False]  # waiting for a result ranks above missing one
        url = f'/api/recruitment/candidates/{alice.id}/reviews/'
        panel = self.client_for(self.dev)
        assert panel.post(url, {'requirement': interview['key'], 'score': 75}, format='json').status_code == 400  # needs a comment
        res = panel.post(url, {'requirement': interview['key'], 'score': 75, 'comment': 'Solved both design questions well.'}, format='json')
        assert res.status_code == 200, res.content
        row = next(r for r in res.json()['data']['assessment'] if r['key'] == interview['key'])
        assert row['status'] == 'meets' and row['review']['score'] == 75 and row['review']['by'] == 'Dev Tester'
        assert row['note'] == 'Result recorded by the hiring team: score 75.'
        assert res.json()['data']['meets_mandatory'] is True
        python_key = result(alice, 'Python')['key']
        assert panel.post(url, {'requirement': python_key, 'status': 'missing', 'comment': 'Could not answer Python basics'},
                          format='json').status_code == 403
        assert panel.post(url, {'requirement': python_key, 'comment': 'Mentioned Python 3.12 features.'}, format='json').status_code == 200

        bob = Candidate.objects.get(email='bob@mail.com')
        bob_url = f'/api/recruitment/candidates/{bob.id}/reviews/'
        recruiter = self.client_for(self.recruiter)
        res = recruiter.post(bob_url, {'requirement': python_key, 'status': 'meets', 'comment': 'Python certificate seen at interview'},
                             format='json')
        row = next(r for r in res.json()['data']['assessment'] if r['key'] == python_key)
        assert row['status'] == 'meets' and row['rule_status'] == 'missing' and row['reviewed'] is True
        res = recruiter.post(bob_url, {'requirement': python_key, 'status': ''}, format='json')
        assert next(r for r in res.json()['data']['assessment'] if r['key'] == python_key)['status'] == 'missing'

        res = panel.post(url, {'requirement': interview['key'], 'score': 40, 'comment': 'Second interview went badly.'}, format='json')
        alice.refresh_from_db()
        assert alice.band == 'missing_mandatory' and alice.meets_mandatory is False
        assert alice.stage == 'assessed'  # the result is recorded; nobody is rejected automatically
        assert alice.events.filter(action='review').count() == 3

    def test_verification_is_recorded_by_the_right_people(self):
        vid = self.vacancy()
        self.run_upload(vid, recruitment_zip())
        alice = Candidate.objects.get(email='alice.uwase@mail.com')
        degree = alice.documents.get(original_name='Degree.pdf')
        edu_key = result(alice, "Bachelor's degree")['key']
        url = f'/api/recruitment/candidates/{alice.id}/verifications/'
        assert self.client_for(self.verifier).post(url, {'claim': 'BSc', 'requirement': 'nope'}, format='json').status_code == 400
        res = self.client_for(self.verifier).post(url, {
            'claim': 'BSc Computer Science, University of Kigali, 2022', 'method': 'institution', 'document': degree.id,
            'requirement': edu_key}, format='json')
        assert res.status_code == 201
        rid = res.json()['data']['id']
        alice.refresh_from_db()
        assert alice.stage == 'verification'
        assert self.client_for(self.recruiter).patch(f'/api/recruitment/verifications/{rid}/', {
            'status': 'verified', 'result_note': 'Registrar confirmed by email'}, format='json').status_code == 403
        assert self.client_for(self.verifier).patch(f'/api/recruitment/verifications/{rid}/', {'status': 'verified'},
                                                    format='json').status_code == 400
        res = self.client_for(self.verifier).patch(f'/api/recruitment/verifications/{rid}/', {
            'status': 'verified', 'result_note': 'Registrar confirmed by email on 3 March'}, format='json')
        assert res.json()['data']['status_label'] == 'Confirmed genuine'
        detail = self.client_for(self.owner).get(f'/api/recruitment/candidates/{alice.id}/').json()['data']
        row = next(r for r in detail['assessment'] if r['key'] == edu_key)
        assert row['verification']['status'] == 'verified' and detail['criteria']['version'] == 1

    def test_documents_are_private(self):
        vid = self.vacancy()
        self.run_upload(vid, recruitment_zip())
        doc = CandidateDocument.objects.filter(candidate__vacancy_id=vid).first()
        assert self.client_for(self.recruiter).get(f'/api/recruitment/documents/{doc.id}/download/').status_code == 200
        assert self.client_for(self.dev).get(f'/api/recruitment/documents/{doc.id}/download/').status_code == 403
        assert self.client_for(self.outsider).get(f'/api/recruitment/documents/{doc.id}/download/').status_code == 404
        assert self.client_for(self.outsider).get(f'/api/recruitment/candidates/{doc.candidate_id}/').status_code == 404
        assert RecruitmentEvent.objects.filter(action='download').count() == 1

    # ─── Other ways to apply ─────────────────────────────────────────────

    def test_the_application_page_and_its_form(self):
        vid = self.vacancy()
        owner = self.client_for(self.owner)
        form = [
            {'label': 'Your CV', 'type': 'file', 'required': True, 'doc_type': 'cv'},
            {'label': 'Do you have a degree?', 'type': 'yes_no', 'required': True},
            {'label': 'Your degree certificate', 'type': 'file', 'required': True, 'doc_type': 'degree',
             'show_if': {'field': 'do_you_have_a_degree', 'value': 'Yes'}},
            {'label': 'Notice period', 'type': 'dropdown', 'options': ['Immediately', '1 month', '3 months'], 'required': True},
            {'label': 'Portfolio', 'type': 'link'},
        ]
        bad_form = form[:2] + [dict(form[2], show_if={'field': 'notice_period', 'value': '1 month'})]
        assert 'earlier dropdown' in owner.put(f'/api/recruitment/vacancies/{vid}/form/', {'fields': bad_form},
                                               format='json').json()['detail']
        res = owner.put(f'/api/recruitment/vacancies/{vid}/form/', {'fields': form}, format='json')
        assert [f['key'] for f in res.json()['data']] == ['your_cv', 'do_you_have_a_degree', 'your_degree_certificate',
                                                          'notice_period', 'portfolio']
        token = Vacancy.objects.get(id=vid).apply_token
        anon = APIClient()
        page = anon.get(f'/api/recruitment/apply/{token}/').json()['data']
        assert page['open'] and page['company'] == 'Bank' and len(page['form']) == 5
        assert page['requirements'][0] == {'name': "Bachelor's degree", 'kind': 'mandatory',
                                           'condition': "A bachelor's degree or higher in Computer Science, Information Technology or Software Engineering."}
        url = f'/api/recruitment/apply/{token}/'

        def apply(answers, files, **extra):
            data = {'name': 'Alice Uwase', 'email': 'alice@mail.com', 'phone': '+250788123456', 'answers': json.dumps(answers), **extra}
            data.update({f'file_{k}': SimpleUploadedFile(n, b) for k, (n, b) in files.items()})
            return anon.post(url, data, format='multipart')

        cv = {'your_cv': ('Alice CV.pdf', ALICE_CV)}
        res = apply({'do_you_have_a_degree': 'Yes', 'notice_period': '1 month'}, cv)
        assert res.json()['detail'] == 'Attach “Your degree certificate”.'
        res = apply({'do_you_have_a_degree': 'No', 'notice_period': 'Never'}, cv)
        assert res.json()['detail'] == 'Choose one of the answers for “Notice period”.'
        res = apply({'do_you_have_a_degree': 'No', 'notice_period': '1 month', 'portfolio': 'not a link'}, cv)
        assert 'web link' in res.json()['detail']
        cache.clear()  # five tries per address in ten minutes
        res = apply({'do_you_have_a_degree': 'Yes', 'notice_period': '1 month'},
                    {**cv, 'your_degree_certificate': ('scan.exe', b'MZ')})
        assert 'PDF, Word' in res.json()['detail']
        res = apply({'do_you_have_a_degree': 'Yes', 'notice_period': '1 month'},
                    {**cv, 'your_degree_certificate': ('Degree.pdf', SHARED_DEGREE)})
        assert res.status_code == 201 and 'Alice' in res.json()['message'] and res.json()['data']['reference'].startswith('TV-')
        alice = Candidate.objects.get(email='alice@mail.com')
        assert alice.source == 'portal' and alice.stage == 'processing'
        assert {'label': 'Notice period', 'key': 'notice_period', 'value': '1 month'} in alice.answers
        assert set(alice.documents.values_list('doc_type', flat=True)) == {'cv', 'degree', 'form'}
        assert apply({'do_you_have_a_degree': 'No', 'notice_period': '1 month'}, cv).json()['detail'].startswith('An application from this email')

        res = owner.post(f'/api/recruitment/vacancies/{vid}/read-pending/', {'limit': 1}, format='json').json()['data']
        assert res == {'pending': 1, 'finished': 0}
        res = owner.post(f'/api/recruitment/vacancies/{vid}/read-pending/', format='json').json()['data']
        assert res == {'pending': 0, 'finished': 1}
        alice.refresh_from_db()
        assert alice.stage == 'assessed' and alice.band == 'strong' and alice.criteria_version == 1

        bot = apply({'do_you_have_a_degree': 'No', 'notice_period': '1 month'}, cv, email='bot@mail.com', website='spam.example')
        assert bot.status_code == 201 and not Candidate.objects.filter(email='bot@mail.com').exists()
        cache.clear()
        for _ in range(5):
            apply({}, {}, email='x@mail.com')
        assert apply({}, {}, email='x@mail.com').status_code == 429
        owner.patch(f'/api/recruitment/vacancies/{vid}/', {'status': 'closed'}, format='json')
        assert apply({}, {}, email='late@mail.com').json()['detail'] == 'Applications for this job have closed.'
        assert anon.get(url).json()['data']['open'] is False
        assert RecruitmentEvent.objects.filter(action='applied', candidate=alice, actor=None).exists()

    def test_api_import(self):
        vid = self.vacancy()
        url = f'/api/recruitment/vacancies/{vid}/applications/'
        payload = {'applicants': [
            {'name': 'Ana Uwera', 'email': 'ana@mail.com', 'reference': 'LI-1', 'answers': {'Skills': 'Python, Django'},
             'documents': [{'name': 'CV.pdf', 'content_base64': base64.b64encode(ALICE_CV).decode()}]},
            {'name': 'Broken', 'email': 'not-an-email'},
            {'name': 'Text Only', 'email': 'text@mail.com', 'documents': [{'name': 'cv.txt', 'text': 'Curriculum vitae\nPython developer'}]},
            {'name': 'Bad File', 'email': 'file@mail.com', 'documents': [{'name': 'x.pdf', 'content_base64': '%%%'}]},
        ]}
        assert self.client_for(self.dev).post(url, payload, format='json').status_code == 403
        res = self.client_for(self.recruiter).post(url, payload, format='json')
        assert res.status_code == 201, res.content
        data = res.json()['data']
        assert data['created'] == 2 and [s['index'] for s in data['skipped']] == [1, 3]
        text_only = Candidate.objects.get(email='text@mail.com')
        assert text_only.stage == 'assessed' and text_only.source == 'api' and result(text_only, 'Python')['status'] == 'meets'
        ana = Candidate.objects.get(email='ana@mail.com')
        assert ana.stage == 'processing'
        self.client_for(self.recruiter).post(f'/api/recruitment/vacancies/{vid}/read-pending/', format='json')
        ana.refresh_from_db()
        assert ana.stage == 'assessed' and ana.answers == [{'label': 'Skills', 'value': 'Python, Django'}]
        again = self.client_for(self.recruiter).post(url, {'applicants': payload['applicants'][:1]}, format='json').json()['data']
        assert again['created'] == 0 and again['skipped'][0]['reason'] == 'Already imported for this vacancy.'
        self.client_for(self.owner).patch(f'/api/recruitment/vacancies/{vid}/', {'channels': ['upload']}, format='json')
        assert self.client_for(self.recruiter).post(url, payload, format='json').status_code == 400

    def test_applicants_from_a_sheet(self):
        vid = self.vacancy()
        sheet = 'Timestamp,Full name,Email address,Phone,Your skills,Highest qualification\n' \
                '2026-12-01,Grace Keza,grace@mail.com,0788000111,"Python, Django and PostgreSQL",Bachelor of Science in Computer Science\n' \
                '2026-12-02,Eric Nkusi,eric@mail.com,0788000222,Java,Diploma\n'
        client = self.client_for(self.recruiter)
        res = client.post(f'/api/recruitment/vacancies/{vid}/sheet/', {'file': SimpleUploadedFile('responses.csv', sheet.encode())},
                          format='multipart')
        mapping = res.json()['data']['mapping']
        assert mapping['name'] == 'Full name' and mapping['email'] == 'Email address'
        assert 'Timestamp' not in mapping['answers']
        res = client.post(f'/api/recruitment/vacancies/{vid}/sheet/', {'file': SimpleUploadedFile('responses.csv', sheet.encode()),
                                                                     'mapping': json.dumps(mapping)}, format='multipart')
        assert res.json()['data']['created'] == 2
        grace = Candidate.objects.get(email='grace@mail.com')
        assert result(grace, 'Django')['status'] == 'meets' and grace.source == 'sheet'
        assert {'label': 'Your skills', 'value': 'Python, Django and PostgreSQL'} in grace.answers
        res = client.post(f'/api/recruitment/vacancies/{vid}/sheet/', {'file': SimpleUploadedFile('responses.csv', sheet.encode()),
                                                                     'mapping': json.dumps(mapping)}, format='multipart')
        assert res.json()['data']['created'] == 0
        assert client.post(f'/api/recruitment/vacancies/{vid}/sheet/', {'url': 'https://evil.example/sheet.csv'},
                           format='json').status_code == 400
        published = 'https://docs.google.com/spreadsheets/d/e/2PACX-abc/pub?output=csv'
        fake = mock.Mock(status_code=200)
        fake.raw.read.return_value = (sheet + '2026-12-03,Ana Uwera,ana@mail.com,0788000333,Python,Master of Science\n').encode()
        self.client_for(self.owner).patch(f'/api/recruitment/vacancies/{vid}/', {
            'channels': ['google_form'], 'google_form_url': 'https://docs.google.com/forms/d/e/abc/viewform'}, format='json')
        with mock.patch('apps.recruitment.views.requests.get', return_value=fake):
            res = client.post(f'/api/recruitment/vacancies/{vid}/sheet/', {'url': published, 'mapping': mapping}, format='json')
            assert res.json()['data']['created'] == 1
            assert client.post(f'/api/recruitment/vacancies/{vid}/sheet-sync/').json()['data']['created'] == 0
        assert Candidate.objects.get(email='ana@mail.com').source == 'google_form'

    def test_export_lists_every_candidate(self):
        vid = self.vacancy()
        self.run_upload(vid, recruitment_zip())
        res = self.client_for(self.owner).get(f'/api/recruitment/vacancies/{vid}/export/')
        text = res.content.decode('utf-8-sig')
        assert res.status_code == 200 and text.splitlines()[0].startswith('Name,Email,Phone,Source,Applied on,Stage,Score')
        assert 'Alice Uwase' in text and 'Python (must)' in text and len(text.strip().splitlines()) == 4
        assert ',met,' in text and 'not met' in text

    def test_applicants_send_a_folder_of_documents_and_every_answer_is_kept(self):
        vid = self.vacancy()
        owner = self.client_for(self.owner)
        form = [
            {'label': 'Your CV', 'type': 'file', 'required': True, 'doc_type': 'cv'},
            {'label': 'Worked with Django?', 'type': 'yes_no', 'required': True},
            {'label': 'Which Django projects?', 'type': 'long_text', 'show_if': {'field': 'worked_with_django', 'value': 'Yes'}},
            {'label': 'Notice period', 'type': 'dropdown', 'options': ['Immediately', '1 month'], 'required': True},
            {'label': 'Languages', 'type': 'checkboxes', 'options': ['English', 'French', 'Kinyarwanda']},
            {'label': 'Expected salary', 'type': 'number'},
        ]
        assert owner.put(f'/api/recruitment/vacancies/{vid}/form/', {'fields': form}, format='json').status_code == 200
        token = Vacancy.objects.get(id=vid).apply_token
        anon = APIClient()
        assert anon.get(f'/api/recruitment/apply/{token}/').json()['data']['max_other_documents'] == 10

        def apply(email, answers, others, name='Alice Uwase'):
            data = {'name': name, 'email': email, 'phone': '+250788123456', 'answers': json.dumps(answers),
                    'file_your_cv': SimpleUploadedFile('Alice CV.pdf', ALICE_CV),
                    'documents': [SimpleUploadedFile(n, b) for n, b in others]}
            return anon.post(f'/api/recruitment/apply/{token}/', data, format='multipart')

        many = [(f'cert{i}.txt', b'Certificate of attendance') for i in range(11)]
        assert 'up to 10 other documents' in apply('a@mail.com', {}, many).json()['detail']
        assert 'PDF, Word' in apply('a@mail.com', {}, [('tool.exe', b'MZ')]).json()['detail']
        answers = {'worked_with_django': 'No', 'which_django_projects': 'should not be kept', 'notice_period': '1 month',
                   'languages': ['English', 'French'], 'expected_salary': '900'}
        res = apply('alice@mail.com', answers, [('Degree.pdf', SHARED_DEGREE), ('Transcript.txt', b'Academic transcript of Alice Uwase')])
        assert res.status_code == 201, res.content
        alice = Candidate.objects.get(email='alice@mail.com')
        assert {'key': 'your_cv', 'label': 'Your CV', 'value': 'Alice CV.pdf', 'type': 'file'} in alice.answers
        assert {'key': 'other_documents', 'label': 'Other documents', 'value': 'Degree.pdf, Transcript.txt', 'type': 'file'} in alice.answers
        assert not any(a['key'] == 'which_django_projects' for a in alice.answers)
        extra = alice.documents.filter(rel_path='Other documents')
        assert sorted(extra.values_list('original_name', flat=True)) == ['Degree.pdf', 'Transcript.txt']
        assert 'Your CV:' not in alice.documents.get(doc_type='form').text  # files are read on their own
        assert RecruitmentEvent.objects.get(candidate=alice, action='applied').detail == 'Applied on RemoTeam with 3 documents'
        owner.post(f'/api/recruitment/vacancies/{vid}/read-pending/', {'limit': 25}, format='json')
        assert set(alice.documents.values_list('doc_type', flat=True)) == {'cv', 'degree', 'transcript', 'form'}

        cache.clear()
        assert apply('ben@mail.com', {'worked_with_django': 'Yes', 'which_django_projects': 'A mobile bank', 'notice_period': 'Immediately',
                                      'languages': ['English']}, [], name='=HYPERLINK("http://x")').status_code == 201
        data = owner.get(f'/api/recruitment/vacancies/{vid}/responses/').json()['data']
        assert [c['key'] for c in data['columns']] == ['your_cv', 'worked_with_django', 'which_django_projects', 'notice_period',
                                                      'languages', 'expected_salary', 'other_documents']
        summary = {s['key']: s for s in data['summary']}
        assert summary['languages']['counts'] == [{'option': 'English', 'count': 2}, {'option': 'French', 'count': 1},
                                                  {'option': 'Kinyarwanda', 'count': 0}]
        assert summary['worked_with_django']['counts'] == [{'option': 'Yes', 'count': 1}, {'option': 'No', 'count': 1}]
        assert summary['expected_salary'] == {'key': 'expected_salary', 'answered': 1, 'average': 900.0}
        assert data['total'] == 2 and data['rows'][1]['answers']['notice_period'] == '1 month'
        assert self.client_for(self.outsider).get(f'/api/recruitment/vacancies/{vid}/responses/').status_code == 404

        sheet = {a['key']: a for a in owner.get(f'/api/recruitment/candidates/{alice.id}/').json()['data']['answer_sheet']}
        assert sheet['which_django_projects']['state'] == 'not_asked' and sheet['expected_salary']['value'] == '900'
        assert [d['name'] for d in sheet['other_documents']['documents']] == ['Degree.pdf', 'Transcript.txt']
        assert sheet['your_cv']['documents'][0]['name'] == 'Alice CV.pdf'

        text = owner.get(f'/api/recruitment/vacancies/{vid}/export/').content.decode('utf-8-sig')
        header = text.splitlines()[0]
        assert header.endswith('Your CV,Worked with Django?,Which Django projects?,Notice period,Languages,Expected salary,Other documents')
        assert '"\'=HYPERLINK(""http://x"")"' in text and ',+250788123456,' in text and 'English, French' in text

    def test_a_vacancy_on_job_postings_takes_applications_on_remoteam(self):
        vid = self.vacancy()
        owner = self.client_for(self.owner)
        token = Vacancy.objects.get(id=vid).apply_token
        url = f'/api/recruitment/vacancies/{vid}/job-posting/'
        assert owner.post(url, {'apply_url': 'https://evil.example/apply/other'}, format='json').status_code == 400
        assert self.client_for(self.recruiter).post(url, {'apply_url': f'https://app.example/apply/{token}'}, format='json').status_code == 403
        res = owner.post(url, {'apply_url': f'https://app.example/apply/{token}'}, format='json')
        assert res.status_code == 201 and res.json()['message'].startswith('Shown on Job Postings')
        posting = JobPosting.objects.get(workspace=self.ws)
        assert posting.title == 'Software Engineer' and posting.apply_url == f'https://app.example/apply/{token}'
        assert posting.requirements.startswith('Required:') and 'Python' in posting.skills
        assert owner.get(f'/api/recruitment/vacancies/{vid}/').json()['data']['job_posting']['id'] == posting.id
        jobs = owner.get(f'/api/job-postings/?workspace={self.ws.id}').json()
        jobs = jobs.get('results', jobs.get('data', jobs)) if isinstance(jobs, dict) else jobs
        assert jobs[0]['screening'] == {'vacancy': vid}
        assert owner.post(url, {'apply_url': f'https://app.example/apply/{token}'}, format='json').json()['message'].startswith('Job Postings updated')
        assert JobPosting.objects.count() == 1

        owner.patch(f'/api/recruitment/vacancies/{vid}/', {'title': 'Senior Software Engineer', 'new_link': True}, format='json')
        posting.refresh_from_db()
        new = Vacancy.objects.get(id=vid).apply_token
        assert new != token and posting.apply_url == f'https://app.example/apply/{new}' and posting.title == 'Senior Software Engineer'
        owner.patch(f'/api/recruitment/vacancies/{vid}/', {'status': 'closed'}, format='json')
        posting.refresh_from_db()
        assert posting.is_active is False
        assert owner.delete(url).json()['message'] == 'Taken off Job Postings.' and not JobPosting.objects.exists()
        owner.post(url, {'apply_url': f'https://app.example/apply/{new}'}, format='json')
        owner.delete(f'/api/recruitment/vacancies/{vid}/')
        assert not JobPosting.objects.exists()

    # ─── Interviews ──────────────────────────────────────────────────────

    def test_interviews_are_booked_with_the_hiring_team_and_their_feedback_is_kept(self):
        vid = self.vacancy()
        self.run_upload(vid, recruitment_zip())
        HiringTeamMember.objects.create(workspace=self.ws, user=self.dev, role='panel')
        member = make_user('member')
        WorkspaceMember.objects.create(workspace=self.ws, user=member, role='developer')
        owner, recruiter, panel = self.client_for(self.owner), self.client_for(self.recruiter), self.client_for(self.dev)
        alice = Candidate.objects.get(email='alice.uwase@mail.com')
        url = f'/api/recruitment/candidates/{alice.id}/interviews/'
        soon = (timezone.now() + timedelta(days=2)).replace(microsecond=0)
        booking = {'title': 'Technical interview', 'starts_at': soon.isoformat(), 'duration': 60, 'mode': 'video',
                   'place': 'https://meet.example.com/abc', 'interviewers': [self.dev.id, self.recruiter.id], 'tz': 'Africa/Kigali'}

        # HR managers and recruiters book; interviewers come from the hiring team, who may see candidates.
        assert panel.post(url, booking, format='json').status_code == 403
        res = recruiter.post(url, dict(booking, interviewers=[member.id]), format='json')
        assert res.status_code == 400 and 'hiring team' in res.json()['detail']
        assert recruiter.post(url, dict(booking, interviewers=[]), format='json').status_code == 400
        assert recruiter.post(url, dict(booking, starts_at='next week'), format='json').status_code == 400
        res = recruiter.post(url, booking, format='json')
        assert res.status_code == 201, res.content
        interview = res.json()['data']
        assert [p['name'] for p in interview['interviewers']] == ['Dev Tester', 'Recruiter Tester']
        assert interview['status'] == 'scheduled' and interview['duration'] == 60
        alice.refresh_from_db()
        assert alice.stage == 'interview'
        local = timezone.localtime(soon, ZoneInfo('Africa/Kigali')).strftime('%H:%M')
        assert f'{local} CAT, video call, with Dev Tester and Recruiter Tester' in alice.events.get(action='interview').detail

        # Interviewers are told privately (not the person who booked it), and the workspace calendar,
        # which every member sees, shows nothing.
        told = Notification.objects.get(recipient=self.dev, category='hiring')
        assert told.verb == 'added you to an interview with Alice Uwase' and told.deep_link == f'/recruitment/candidates/{alice.id}'
        assert not Notification.objects.filter(recipient__in=[self.recruiter, self.owner, member], category='hiring').exists()
        assert not CalendarEvent.objects.exists()

        page = owner.get(f'/api/recruitment/candidates/{alice.id}/').json()['data']
        assert [i['title'] for i in page['interviews']] == ['Technical interview']
        assert {p['id'] for p in page['interviewer_choices']} == {self.owner.id, self.recruiter.id, self.verifier.id, self.dev.id}
        assert panel.get(f'/api/recruitment/candidates/{alice.id}/').json()['data']['interviewer_choices'] == []
        listed = {c['id']: c for c in owner.get(f'/api/recruitment/vacancies/{vid}/candidates/').json()['data']}
        assert listed[alice.id]['next_interview'] and listed[alice.id]['documents'] == 2

        res = panel.get('/api/recruitment/interviews/', {'workspace': self.ws.id})
        assert [(i['candidate_name'], i['vacancy_title'], i['mine']) for i in res.json()['data']['upcoming']] == [
            ('Alice Uwase', 'Software Engineer', True)]
        assert self.client_for(member).get('/api/recruitment/interviews/', {'workspace': self.ws.id}).status_code == 403
        assert self.client_for(self.outsider).get('/api/recruitment/interviews/', {'workspace': self.ws.id}).status_code == 404

        # A new time and a changed panel: everyone affected is told.
        iurl = f'/api/recruitment/interviews/{interview["id"]}/'
        res = owner.patch(iurl, {'starts_at': (soon + timedelta(hours=3)).isoformat(), 'interviewers': [self.dev.id, self.verifier.id]},
                          format='json')
        assert res.status_code == 200, res.content
        assert Notification.objects.filter(recipient=self.dev, category='hiring', verb__startswith='changed the time').exists()
        assert Notification.objects.filter(recipient=self.verifier, category='hiring', verb__startswith='added you').exists()
        assert Notification.objects.filter(recipient=self.recruiter, category='hiring', verb__startswith='took you off').exists()

        # Feedback: from this interview's interviewers or HR, with words; the rating moves nobody.
        HiringTeamMember.objects.create(workspace=self.ws, user=member, role='panel')
        assert self.client_for(member).patch(iurl, {'action': 'feedback', 'status': 'done', 'feedback': 'Clear answers on Django.'},
                                             format='json').status_code == 403
        assert panel.patch(iurl, {'action': 'feedback', 'status': 'done', 'feedback': 'Good'}, format='json').status_code == 400
        assert panel.patch(iurl, {'action': 'feedback', 'status': 'done', 'rating': 6, 'feedback': 'Clear answers on Django.'},
                           format='json').status_code == 400
        res = panel.patch(iurl, {'action': 'feedback', 'status': 'done', 'rating': 4, 'feedback': 'Clear answers on Django.'}, format='json')
        assert res.status_code == 200, res.content
        held = res.json()['data']
        assert (held['status'], held['rating'], held['feedback_by']) == ('done', 4, 'Dev Tester')
        alice.refresh_from_db()
        assert alice.stage == 'interview'
        assert list(alice.events.filter(action='interview').order_by('id').values_list('detail', flat=True))[2] == \
            'Interview held: Technical interview. Rating 4 out of 5. Clear answers on Django.'
        assert owner.patch(iurl, {'action': 'cancel'}, format='json').status_code == 400  # it already took place

        res = owner.post(url, dict(booking, title='Final interview', interviewers=[self.dev.id]), format='json')
        second = f'/api/recruitment/interviews/{res.json()["data"]["id"]}/'
        res = recruiter.patch(second, {'action': 'cancel', 'reason': 'The candidate asked to move it'}, format='json')
        assert res.json()['data']['status'] == 'cancelled'
        assert Notification.objects.filter(recipient=self.dev, category='hiring', verb__startswith='cancelled').exists()
        assert panel.patch(second, {'action': 'feedback', 'status': 'no_show'}, format='json').status_code == 400

        bob = Candidate.objects.get(email='bob@mail.com')
        owner.post(f'/api/recruitment/candidates/{bob.id}/stage/', {'stage': 'rejected', 'reason': 'Missing the degree we need'},
                   format='json')
        assert owner.post(f'/api/recruitment/candidates/{bob.id}/interviews/', booking, format='json').status_code == 400
