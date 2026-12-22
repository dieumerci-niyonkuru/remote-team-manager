"""How applications arrive, besides uploads and sheets: the public application
page (built from the vacancy's own form), API imports, and reading the
documents of new applications in small steps.
"""
import base64
import binascii
import hashlib
import io
import json
import os
import re

from django.core.cache import cache
from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from .criteria import (CHOICE_TYPES, OTHER_DOCUMENTS, answer_counts, answers_text, clean_answers, describe,
                       response_table)
from .extract import ALLOWED, Store, classify
from .models import Candidate, CandidateDocument, RecruitmentEvent, Vacancy
from .posting import create_posting, is_live, postings_of, sync_postings
from .views import (AUTH, SOURCE_LABEL, STAGE_LABEL, bad, finish_candidate, get_vacancy, log, posting_row, read_one,
                    remove_file)

PORTAL_MAX_FILE = 10 * 1024 * 1024
PORTAL_MAX_TOTAL = 40 * 1024 * 1024
PORTAL_MAX_OTHER = 10  # extra documents an applicant may add, e.g. a folder of certificates
PORTAL_TYPES = ALLOWED - {'.csv', '.xlsx'}
APPLY_LIMIT = (5, 600)  # applications per address per 10 minutes


def accepting(v):
    """(True, '') if the application page takes applications now, else (False, why)."""
    if 'portal' not in v.channels:
        return False, 'This job does not take applications on this page.'
    if v.status == 'closed':
        return False, 'Applications for this job have closed.'
    if v.status != 'open':
        return False, 'This job is not taking applications yet.'
    if v.deadline and v.deadline < timezone.localdate():
        return False, f'The deadline for this job was {v.deadline:%d %B %Y}.'
    return True, ''


def public_row(v):
    ok, why = accepting(v)
    version = v.approved()
    return {
        'title': v.title, 'company': v.workspace.name, 'logo': v.workspace.logo.url if v.workspace.logo else '',
        'department': v.department, 'location': v.location, 'employment_type': v.employment_type,
        'description': v.description, 'deadline': v.deadline.isoformat() if v.deadline else None,
        'open': ok, 'closed_message': why, 'form': v.form if ok else [],
        'external_url': v.external_url if 'external' in v.channels else '',
        'google_form_url': v.google_form_url if 'google_form' in v.channels else '',
        'requirements': [{'name': r['name'], 'kind': r['kind'], 'condition': describe(r)}
                         for r in (version.requirements if version else [])],
        'max_other_documents': PORTAL_MAX_OTHER, 'file_types': sorted(PORTAL_TYPES),
    }


def client_ip(request):
    forwarded = request.META.get('HTTP_X_FORWARDED_FOR')
    return forwarded.split(',')[0].strip() if forwarded else request.META.get('REMOTE_ADDR', '')


def reference(c):
    return f'TV-{c.id:06d}'


class PublicApplyView(APIView):
    """Anyone with the link can read the job and apply; nothing else is shown."""
    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get(self, request, token):
        v = get_object_or_404(Vacancy.objects.select_related('workspace'), apply_token=token)
        return Response({'data': public_row(v)})

    def post(self, request, token):
        v = get_object_or_404(Vacancy.objects.select_related('workspace'), apply_token=token)
        ok, why = accepting(v)
        if not ok:
            return bad(why)
        key = f'tv-apply:{client_ip(request)}'
        count = cache.get(key, 0)
        if count >= APPLY_LIMIT[0]:
            return bad('Too many applications from this connection. Try again in a few minutes.', status.HTTP_429_TOO_MANY_REQUESTS)
        cache.set(key, count + 1, APPLY_LIMIT[1])
        first = str(request.data.get('name') or '').strip().split(' ')[0][:60]
        thanks = f'Thank you{", " + first if first else ""}. Your application for {v.title} at {v.workspace.name} has been received.'
        if request.data.get('website'):  # a field people never see: only bots fill it in
            return Response({'data': {'reference': 'TV-000000'}, 'message': thanks}, status=201)

        name = str(request.data.get('name') or '').strip()[:200]
        email = str(request.data.get('email') or '').strip()[:254]
        phone = str(request.data.get('phone') or '').strip()[:40]
        if len(name) < 2:
            return bad('Write your full name.')
        try:
            validate_email(email)
        except ValidationError:
            return bad('Write a valid email address, so the employer can reach you.')
        if v.candidates.filter(Q(email__iexact=email) | Q(source_key=f'portal:{email.lower()}')).exists():
            return bad('An application from this email address has already been received for this job.')
        raw = request.data.get('answers') or {}
        if isinstance(raw, str):
            try:
                raw = json.loads(raw)
            except ValueError:
                return bad('The answers could not be read. Reload the page and try again.')
        if not isinstance(raw, dict):
            return bad('The answers could not be read. Reload the page and try again.')
        files = {f['key']: request.FILES.get(f'file_{f["key"]}') for f in v.form if f['type'] == 'file'}
        files = {k: f for k, f in files.items() if f}
        others = request.FILES.getlist('documents')
        if len(others) > PORTAL_MAX_OTHER:
            return bad(f'Add up to {PORTAL_MAX_OTHER} other documents. Keep the ones that matter most for this job.')
        for f in list(files.values()) + others:
            ext = os.path.splitext(f.name)[1].lower()
            if ext not in PORTAL_TYPES:
                return bad(f'{f.name}: send PDF, Word, text or picture files.')
            if f.size > PORTAL_MAX_FILE:
                return bad(f'{f.name} is larger than 10 MB.')
        if sum(f.size for f in list(files.values()) + others) > PORTAL_MAX_TOTAL:
            return bad('All your documents together must be under 40 MB.')
        try:
            answers, uploads = clean_answers(v.form, raw, files)
        except ValueError as e:
            return bad(str(e))
        other_field = {'label': OTHER_DOCUMENTS['label'], 'doc_type': 'other'}
        uploads += [(other_field, f) for f in others]
        if others:
            answers.append(dict(OTHER_DOCUMENTS, value=', '.join(f.name[:120] for f in others)))

        store = Store(v.workspace_id, f'apply-{v.id}')
        stored = []
        for field, upload in uploads:
            before = len(store.files)
            store.add_stream(upload.name, upload)
            if len(store.files) == before:
                for item in store.files:
                    remove_file(item['stored'])
                return bad(f'{upload.name}: ' + (store.problems[-1]['reason'] if store.problems else 'this file could not be saved.'))
            stored.append((field, store.files[-1]))
        c = Candidate.objects.create(workspace=v.workspace, vacancy=v, name=name, email=email, phone=phone, source='portal',
                                     source_key=f'portal:{email.lower()}', answers=answers, stage='processing',
                                     stage_changed_at=timezone.now())
        CandidateDocument.objects.bulk_create([
            CandidateDocument(workspace=v.workspace, candidate=c, original_name=f['name'][:255], rel_path=field['label'][:500],
                              stored_path=f['stored'], size=f['size'], sha256=f['sha256'], ext=f['ext'],
                              doc_type=field['doc_type'] or 'other')
            for field, f in stored])
        text = answers_text(answers)
        if text:
            CandidateDocument.objects.create(workspace=v.workspace, candidate=c, original_name='Application form answers',
                                             ext='.txt', doc_type='form', status='read', text=text[:100000],
                                             text_source='form', size=len(text))
        if not stored:
            finish_candidate(c)
        n = len(stored)
        RecruitmentEvent.objects.create(workspace=v.workspace, vacancy=v, candidate=c, action='applied',
                                        detail=f'Applied on RemoTeam with {n} document{"" if n == 1 else "s"}')
        return Response({'data': {'reference': reference(c)}, 'message': thanks}, status=201)


class ReadPendingView(APIView):
    """Reads documents of new applications a few at a time; the hiring team's
    page calls it until nothing is left. Applicants never wait for it."""
    permission_classes = AUTH

    def post(self, request, pk):
        v = get_vacancy(request, pk, 'import')
        try:
            limit = max(1, min(int(request.data.get('limit') or 6), 25))
        except (TypeError, ValueError):
            limit = 6
        docs = CandidateDocument.objects.filter(candidate__vacancy=v, candidate__import_job__isnull=True)
        for d in docs.filter(status='pending').select_related('candidate')[:limit]:
            read_one(d, v)
        finished = 0
        for c in v.candidates.filter(stage='processing', import_job__isnull=True).prefetch_related('documents'):
            if all(d.status != 'pending' for d in c.documents.all()):
                c.vacancy = v
                finish_candidate(c)
                finished += 1
        if finished:
            log(request, v.workspace, 'assessed', f'{finished} new applications read and checked against the criteria', vacancy=v)
        return Response({'data': {'pending': docs.filter(status='pending').count(), 'finished': finished}})


class ApplicationsImportView(APIView):
    """POST {"applicants": [{name, email, phone, reference, answers: {question: answer},
    documents: [{name, content_base64} or {name, text}]}]}: for job boards and
    other systems. Uses the caller's own sign-in, so the hiring team's rights apply."""
    permission_classes = AUTH
    parser_classes = [JSONParser]

    def post(self, request, pk):
        v = get_vacancy(request, pk, 'import')
        if 'api' not in v.channels:
            return bad('API import is turned off for this vacancy. Turn it on under Application channels.')
        items = request.data.get('applicants')
        if not isinstance(items, list) or not 1 <= len(items) <= 100:
            return bad('Send "applicants": a list of 1 to 100 applicants.')
        existing = set(v.candidates.exclude(source_key='').values_list('source_key', flat=True))
        emails = {e.lower() for e in v.candidates.exclude(email='').values_list('email', flat=True)}
        store = Store(v.workspace_id, f'api-{v.id}')
        created, skipped = [], []
        for i, item in enumerate(items):
            try:
                created.append(self.one(v, item, existing, emails, store))
            except ValueError as e:
                skipped.append({'index': i, 'reason': str(e)})
        if created:
            log(request, v.workspace, 'api_import', f'{len(created)} applicants imported through the API', vacancy=v)
        return Response({'data': {'created': len(created), 'skipped': skipped,
                                  'candidates': [{'id': c.id, 'name': c.name, 'reference': reference(c)} for c in created]},
                         'message': f'{len(created)} applicants imported, {len(skipped)} skipped.'}, status=201)

    def one(self, v, item, existing, emails, store):
        if not isinstance(item, dict):
            raise ValueError('Each applicant must be an object.')
        name = str(item.get('name') or '').strip()[:200]
        email = str(item.get('email') or '').strip()[:254]
        if not name and not email:
            raise ValueError('Give a name or an email address.')
        if email:
            try:
                validate_email(email)
            except ValidationError:
                raise ValueError(f'“{email}” is not a valid email address.')
        ref = str(item.get('reference') or '').strip()[:100]
        key = 'api:' + (ref or email.lower() or hashlib.sha1(name.encode()).hexdigest())
        if key in existing or (email and email.lower() in emails):
            raise ValueError('Already imported for this vacancy.')
        raw_answers = item.get('answers') or {}
        if isinstance(raw_answers, dict):
            raw_answers = [{'label': k, 'value': val} for k, val in raw_answers.items()]
        if not isinstance(raw_answers, list):
            raise ValueError('"answers" must be an object of question: answer.')
        answers = [{'label': str(a.get('label') or '')[:200], 'value': str(a.get('value') or '')[:5000]}
                   for a in raw_answers[:60] if isinstance(a, dict) and a.get('label')]
        docs = item.get('documents') or []
        if not isinstance(docs, list) or len(docs) > 10:
            raise ValueError('"documents" must be a list of up to 10.')
        files, texts = [], []
        for d in docs:
            if not isinstance(d, dict) or not str(d.get('name') or '').strip():
                raise ValueError('Each document needs a name.')
            dname = str(d['name']).strip()[:200]
            if d.get('text') is not None:
                texts.append((dname, str(d['text'])[:100000]))
                continue
            ext = os.path.splitext(dname)[1].lower()
            if ext not in PORTAL_TYPES:
                raise ValueError(f'{dname}: send PDF, Word, text or picture files.')
            try:
                data = base64.b64decode(str(d.get('content_base64') or ''), validate=True)
            except (binascii.Error, ValueError):
                raise ValueError(f'{dname}: content_base64 is not valid base64.')
            if not data:
                raise ValueError(f'{dname}: the file is empty.')
            if len(data) > PORTAL_MAX_FILE:
                raise ValueError(f'{dname} is larger than 10 MB.')
            files.append((dname, data))
        stored = []
        for dname, data in files:
            before = len(store.files)
            store.add_stream(dname, io.BytesIO(data))
            if len(store.files) == before:
                for f in stored:
                    remove_file(f['stored'])
                raise ValueError(f'{dname}: ' + (store.problems[-1]['reason'] if store.problems else 'could not be saved.'))
            stored.append(store.files[-1])
        c = Candidate.objects.create(workspace=v.workspace, vacancy=v, name=name or email, email=email,
                                     phone=str(item.get('phone') or '').strip()[:40], source='api', source_key=key,
                                     answers=answers, stage='processing', stage_changed_at=timezone.now())
        existing.add(key)
        if email:
            emails.add(email.lower())
        CandidateDocument.objects.bulk_create(
            [CandidateDocument(workspace=v.workspace, candidate=c, original_name=f['name'][:255], stored_path=f['stored'],
                               size=f['size'], sha256=f['sha256'], ext=f['ext']) for f in stored]
            + [CandidateDocument(workspace=v.workspace, candidate=c, original_name=n[:255], ext='.txt', status='read', text=t,
                                 text_source='text', size=len(t), doc_type=classify(n, t)) for n, t in texts])
        text = answers_text(answers)
        if text:
            CandidateDocument.objects.create(workspace=v.workspace, candidate=c, original_name='Application form answers',
                                             ext='.txt', doc_type='form', status='read', text=text[:100000],
                                             text_source='form', size=len(text))
        if not stored:
            finish_candidate(c)
        return c


class ResponsesView(APIView):
    """All answers of all applicants, one column per question, with a count of
    each choice: the form's responses at a glance."""
    permission_classes = AUTH

    def get(self, request, pk):
        v = get_vacancy(request, pk)
        candidates = list(v.candidates.order_by('-created_at'))
        columns, rows = response_table(v.form, candidates)
        summary = []
        for col in columns:
            values = [r[col['key']] for r in rows if r.get(col['key'])]
            item = {'key': col['key'], 'answered': len(values)}
            if col['type'] in CHOICE_TYPES:
                item['counts'] = answer_counts(col, values)
            elif col['type'] == 'number':
                numbers = []
                for x in values:
                    try:
                        numbers.append(float(x))
                    except ValueError:
                        pass
                if numbers:
                    item['average'] = round(sum(numbers) / len(numbers), 1)
            summary.append(item)
        return Response({'data': {
            'columns': columns, 'summary': summary, 'total': len(candidates),
            'rows': [{'id': c.id, 'name': c.name, 'email': c.email, 'phone': c.phone, 'source': c.source,
                      'source_label': SOURCE_LABEL.get(c.source, c.source), 'stage': c.stage,
                      'stage_label': STAGE_LABEL.get(c.stage, c.stage), 'applied_at': c.created_at.isoformat(),
                      'answers': row} for c, row in zip(candidates, rows)],
        }})


APPLY_URL = re.compile(r'^https?://[^/\s]+/apply/(?P<token>[\w-]+)$')


class JobPostingView(APIView):
    """Shows the vacancy on the workspace's Job Postings page, with an Apply
    button that opens its application page on RemoTeam; or takes it off."""
    permission_classes = AUTH

    def post(self, request, pk):
        v = get_vacancy(request, pk, 'vacancy')
        url = str(request.data.get('apply_url') or '').strip()
        m = APPLY_URL.match(url)
        if not m or m.group('token') != v.apply_token:
            return bad('Send the address of this vacancy’s application page.')
        if 'portal' not in v.channels:
            return bad('Turn on “Apply on RemoTeam” under Channels first, so the Apply button has a page to open.')
        if postings_of(v).exists():
            sync_postings(v)
            message = 'Job Postings updated.'
        else:
            create_posting(v, request.user, url)
            log(request, v.workspace, 'job_posting', f'Vacancy “{v.title}” shown on Job Postings', vacancy=v)
            message = 'Shown on Job Postings. Its Apply button opens the application page on RemoTeam.'
        if not is_live(v):
            message += ' It shows as closed there until the vacancy is open.'
        return Response({'data': posting_row(v), 'message': message}, status=201)

    def delete(self, request, pk):
        v = get_vacancy(request, pk, 'vacancy')
        removed = postings_of(v).delete()[0]
        if removed:
            log(request, v.workspace, 'job_posting', f'Vacancy “{v.title}” taken off Job Postings', vacancy=v)
        return Response({'data': None, 'message': 'Taken off Job Postings.' if removed else 'It was not on Job Postings.'})
