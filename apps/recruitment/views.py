"""AI Candidate Screening API: /api/recruitment/…"""
import csv
import hashlib
import io
import json
import logging
import os
import re

import requests
from django.conf import settings
from django.db import transaction
from django.db.models import Count, Min, Q
from django.http import FileResponse, HttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.workspaces.models import WorkspaceMember

from django.db.models import Case, F, IntegerField, Value, When

from . import access
from .criteria import (CATEGORY_LABEL, FIELD_TYPES, LEVEL_LABEL, answers_text, changes_between, clean_ai_settings,
                       clean_channels, clean_form, clean_requirement, describe, draft, has_draft_changes,
                       OTHER_DOCUMENTS, requirement_dict, response_table, visible)
from .extract import Store, UploadProblem, classify, extract_claims, group_files, private_path, read_document
from .matching import CREDIT, FINAL_STAGES, assess
from .posting import is_live, postings_of, sync_postings
from .models import (Candidate, CandidateDocument, CandidateNote, CriteriaVersion, HiringTeamMember, ImportJob,
                     RecruitmentEvent, Requirement, Vacancy, VerificationRequest, new_token)

logger = logging.getLogger(__name__)
AUTH = [permissions.IsAuthenticated]


def full_name(user):
    return ((user.get_full_name() or '').strip() or user.username) if user else ''


def log(request, workspace, action, detail='', vacancy=None, candidate=None):
    RecruitmentEvent.objects.create(workspace=workspace, vacancy=vacancy or (candidate.vacancy if candidate else None),
                                    candidate=candidate, actor=request.user, action=action, detail=detail[:500])


def bad(message, code=status.HTTP_400_BAD_REQUEST):
    return Response({'detail': message}, status=code)


def can_map(role):
    return {k: role in v for k, v in access.CAN.items()}


# ─── Hiring team ──────────────────────────────────────────────────────────

def team_row(m):
    return {'id': m.id, 'user_id': m.user_id, 'name': full_name(m.user), 'email': m.user.email, 'role': m.role,
            'role_label': access.ROLE_LABEL[m.role]}


class TeamView(APIView):
    permission_classes = AUTH

    def get(self, request):
        ws = access.workspace_for(request.user, request.query_params.get('workspace'))
        role = access.role_in(request.user, ws)
        data = {'my_role': role, 'my_role_label': access.ROLE_LABEL.get(role, ''), 'can': can_map(role),
                'is_admin': access.is_workspace_admin(request.user, ws)}
        if role:
            admins = WorkspaceMember.objects.filter(workspace=ws, role__in=('owner', 'manager')).select_related('user')
            data['admins'] = [{'user_id': m.user_id, 'name': full_name(m.user), 'role_label': 'Owner' if m.role == 'owner' else 'Admin'}
                              for m in admins]
            data['members'] = [team_row(m) for m in HiringTeamMember.objects.filter(workspace=ws).select_related('user')]
            if data['is_admin']:
                taken = {a['user_id'] for a in data['admins']} | {m['user_id'] for m in data['members']}
                data['can_add'] = [{'user_id': m.user_id, 'name': full_name(m.user), 'email': m.user.email}
                                   for m in WorkspaceMember.objects.filter(workspace=ws).select_related('user')
                                   if m.user_id not in taken]
        return Response({'data': data})

    def post(self, request):
        ws = access.workspace_for(request.user, request.data.get('workspace'))
        if not access.is_workspace_admin(request.user, ws):
            return bad('Only workspace owners and admins can change the hiring team.', 403)
        role = request.data.get('role')
        if role not in access.ROLE_LABEL:
            return bad('Choose a role: HR manager, Recruiter, Verification officer or Interview panel.')
        member = WorkspaceMember.objects.filter(workspace=ws, user_id=request.data.get('user')).select_related('user').first()
        if not member:
            return bad('That person is not in this workspace.')
        row, _ = HiringTeamMember.objects.update_or_create(workspace=ws, user=member.user,
                                                           defaults={'role': role, 'added_by': request.user})
        log(request, ws, 'team', f'{full_name(member.user)} added to the hiring team as {access.ROLE_LABEL[role]}')
        return Response({'data': team_row(row), 'message': f'{full_name(member.user)} is now on the hiring team.'}, status=201)


class TeamMemberView(APIView):
    permission_classes = AUTH

    def delete(self, request, pk):
        row = get_object_or_404(HiringTeamMember.objects.select_related('user', 'workspace'), pk=pk,
                                workspace__members=request.user)
        if not access.is_workspace_admin(request.user, row.workspace):
            return bad('Only workspace owners and admins can change the hiring team.', 403)
        log(request, row.workspace, 'team', f'{full_name(row.user)} removed from the hiring team')
        row.delete()
        return Response({'message': 'Removed from the hiring team.'})


# ─── Vacancies and hiring rules ───────────────────────────────────────────

def requirement_row(r):
    row = requirement_dict(r) if isinstance(r, Requirement) else dict(r)
    row['condition'] = describe(row)
    row['category_label'] = CATEGORY_LABEL.get(row['category'], row['category'])
    return row


def vacancy_row(v, stats=None):
    row = {'id': v.id, 'workspace': v.workspace_id, 'title': v.title, 'department': v.department, 'location': v.location,
           'employment_type': v.employment_type, 'description': v.description, 'status': v.status,
           'deadline': v.deadline.isoformat() if v.deadline else None, 'shortlist_at': v.shortlist_at,
           'review_at': v.review_at, 'sheet_url': v.sheet_url, 'sheet_mapping': v.sheet_mapping,
           'sheet_synced_at': v.sheet_synced_at.isoformat() if v.sheet_synced_at else None,
           'channels': v.channels, 'apply_token': v.apply_token, 'external_url': v.external_url,
           'google_form_url': v.google_form_url, 'ai_settings': v.ai_settings, 'approved_version': v.approved_version,
           'draft_changed': has_draft_changes(v), 'created_at': v.created_at.isoformat(),
           'job_posting': posting_row(v)}
    if stats is not None:
        row['stats'] = stats
    return row


def posting_row(v):
    p = postings_of(v).only('id', 'is_active').first()
    return {'id': p.id, 'active': p.is_active, 'live': is_live(v)} if p else None


def vacancy_stats(v):
    qs = v.candidates.all()
    by_band = dict(qs.order_by().values_list('band').annotate(n=Count('id')))
    by_stage = dict(qs.order_by().values_list('stage').annotate(n=Count('id')))
    return {'candidates': qs.count(), 'by_band': by_band, 'by_stage': by_stage,
            'meets_mandatory': qs.filter(meets_mandatory=True).count(),
            'flagged': sum(1 for f in qs.values_list('risk_flags', flat=True) if f),
            'pending_verification': VerificationRequest.objects.filter(candidate__vacancy=v, status='pending').count(),
            'waiting_to_read': CandidateDocument.objects.filter(candidate__vacancy=v, candidate__import_job__isnull=True,
                                                                status='pending').count(),
            'by_source': dict(qs.order_by().values_list('source').annotate(n=Count('id'))),
            'requirements': v.requirements.count()}


VACANCY_FIELDS = ('title', 'department', 'location', 'employment_type', 'description', 'status', 'deadline',
                  'shortlist_at', 'review_at')


def apply_vacancy_fields(v, data):
    for f in VACANCY_FIELDS:
        if f in data:
            value = data.get(f)
            if f in ('shortlist_at', 'review_at'):
                try:
                    value = max(0, min(100, int(value)))
                except (TypeError, ValueError):
                    raise ValueError('Thresholds must be numbers from 0 to 100.')
            elif f == 'deadline':
                value = value or None
            elif f == 'status' and value not in dict(Vacancy.STATUS):
                raise ValueError('Status must be draft, open or closed.')
            else:
                value = str(value or '').strip()
            setattr(v, f, value)
    if 'ai_settings' in data:
        v.ai_settings = clean_ai_settings(data.get('ai_settings'), v.ai_settings)
    clean_channels(v, data)
    if data.get('new_link'):
        v.apply_token = new_token()
    if not (v.title or '').strip():
        raise ValueError('Give the vacancy a title.')
    if v.review_at > v.shortlist_at:
        raise ValueError('The review threshold cannot be above the shortlist threshold.')


class VacancyListView(APIView):
    permission_classes = AUTH

    def get(self, request):
        ws = access.workspace_for(request.user, request.query_params.get('workspace'))
        access.require(request.user, ws, 'view')
        return Response({'data': [vacancy_row(v, vacancy_stats(v)) for v in ws.vacancies.all()]})

    def post(self, request):
        ws = access.workspace_for(request.user, request.data.get('workspace'))
        access.require(request.user, ws, 'vacancy')
        v = Vacancy(workspace=ws, created_by=request.user)
        try:
            apply_vacancy_fields(v, request.data)
        except ValueError as e:
            return bad(str(e))
        v.save()
        log(request, ws, 'vacancy', f'Vacancy “{v.title}” created', vacancy=v)
        return Response({'data': vacancy_row(v, vacancy_stats(v)), 'message': 'Vacancy created.'}, status=201)


def get_vacancy(request, pk, action='view'):
    v = get_object_or_404(Vacancy.objects.select_related('workspace'), pk=pk, workspace__members=request.user)
    access.require(request.user, v.workspace, action)
    return v


class VacancyView(APIView):
    permission_classes = AUTH

    def get(self, request, pk):
        v = get_vacancy(request, pk)
        row = vacancy_row(v, vacancy_stats(v))
        row['requirements'] = [requirement_row(r) for r in v.requirements.all()]
        row['approved'] = version_row(v.approved())
        row['changes'] = changes_between(version_snapshot(v.approved()), draft(v)) if row['draft_changed'] else []
        row['form'] = v.form
        row['field_types'] = FIELD_TYPES
        role = access.role_in(request.user, v.workspace)
        row['my_role'], row['can'] = role, can_map(role)
        return Response({'data': row})

    def patch(self, request, pk):
        v = get_vacancy(request, pk, 'vacancy')
        old_channels, old_token = list(v.channels), v.apply_token
        try:
            apply_vacancy_fields(v, request.data)
        except ValueError as e:
            return bad(str(e))
        v.save()
        sync_postings(v, old_token if v.apply_token != old_token else None)
        what = 'updated'
        if v.channels != old_channels:
            what = 'application channels set to ' + (', '.join(dict(Vacancy.CHANNELS)[c] for c in v.channels) or 'none')
        if request.data.get('new_link'):
            what = 'given a new application page link (the old one no longer works)'
        log(request, v.workspace, 'vacancy', f'Vacancy “{v.title}” {what}', vacancy=v)
        note = ' These criteria changes apply once an HR manager approves them.' if has_draft_changes(v) and \
            any(k in request.data for k in ('shortlist_at', 'review_at', 'ai_settings')) else ''
        return Response({'data': vacancy_row(v, vacancy_stats(v)), 'message': 'Saved.' + note})

    def delete(self, request, pk):
        v = get_vacancy(request, pk, 'vacancy')
        for d in CandidateDocument.objects.filter(candidate__vacancy=v):
            remove_file(d.stored_path)
        log(request, v.workspace, 'vacancy', f'Vacancy “{v.title}” and its candidates deleted')
        postings_of(v).delete()  # its Apply button would lead nowhere
        v.delete()
        return Response({'message': 'Vacancy and its candidates deleted.'})


def remove_file(stored):
    if stored:
        try:
            os.remove(private_path(stored))
        except OSError:
            pass


def reassess_all(v):
    """Re-checks candidates against the approved criteria. Candidates already
    decided on keep the assessment their decision was based on."""
    n = 0
    for c in v.candidates.exclude(stage__in=FINAL_STAGES | {'processing'}).prefetch_related('documents'):
        assess(c, v, list(c.documents.all()))
        c.save()
        n += 1
    return n


def version_snapshot(version):
    return (version.requirements, version.settings) if version else None


def version_row(version, counts=None):
    if not version:
        return None
    return {'number': version.number, 'requirements': [requirement_row(r) for r in version.requirements],
            'settings': version.settings, 'changes': version.changes, 'note': version.note,
            'approved_by': full_name(version.approved_by), 'approved_at': version.approved_at.isoformat(),
            'candidates': (counts or {}).get(version.number)}


class RequirementsView(APIView):
    """PUT the whole draft list. It changes nothing for candidates until an HR
    manager approves it as a new version."""
    permission_classes = AUTH

    def put(self, request, pk):
        v = get_vacancy(request, pk, 'vacancy')
        raw = request.data.get('requirements')
        if not isinstance(raw, list) or len(raw) > 40:
            return bad('Send the requirements as a list of up to 40.')
        try:
            cleaned = [clean_requirement(r, i) for i, r in enumerate(raw)]
        except ValueError as e:
            return bad(str(e))
        seen = set()
        for c in cleaned:
            while c['key'] in seen:
                c['key'] = new_token()[:8]
            seen.add(c['key'])
        before = draft(v)
        with transaction.atomic():
            v.requirements.all().delete()
            Requirement.objects.bulk_create([Requirement(vacancy=v, order=i, **c) for i, c in enumerate(cleaned)])
        changes = changes_between(before, draft(v))
        if changes:
            log(request, v.workspace, 'criteria_draft', 'Draft criteria changed: ' + ' '.join(changes), vacancy=v)
        total = sum(c['weight'] for c in cleaned)
        note = '' if total == 100 or not cleaned else f' The weights add up to {total}; scores are worked out as a share of the weights that apply.'
        pending = ' Approve them to start using them.' if has_draft_changes(v) else ''
        return Response({'data': [requirement_row(r) for r in v.requirements.all()], 'changes': changes,
                         'message': 'Draft criteria saved.' + pending + note})


class ApproveCriteriaView(APIView):
    """Freezes the draft as the next version and re-checks candidates against it."""
    permission_classes = AUTH

    def post(self, request, pk):
        v = get_vacancy(request, pk, 'vacancy')
        reqs, settings_now = draft(v)
        if not reqs:
            return bad('Add at least one requirement before approving.')
        if not any(r['weight'] for r in reqs):
            return bad('Give at least one requirement a weight above 0.')
        current = v.approved()
        if current and not has_draft_changes(v):
            return bad(f'Nothing has changed since version {current.number}.')
        changes = changes_between(version_snapshot(current), (reqs, settings_now))
        number = (current.number if current else 0) + 1
        with transaction.atomic():
            version = CriteriaVersion.objects.create(vacancy=v, number=number, requirements=reqs, settings=settings_now,
                                                     changes=changes, note=str(request.data.get('note') or '').strip()[:300],
                                                     approved_by=request.user)
            v.approved_version = number
            v.save(update_fields=['approved_version', 'updated_at'])
        v._approved = version
        n = reassess_all(v)
        sync_postings(v)  # Job Postings show the approved requirements
        log(request, v.workspace, 'criteria_approved', f'Criteria version {number} approved. ' + ' '.join(changes)
            + (f' Note: {version.note}' if version.note else ''), vacancy=v)
        kept = v.candidates.filter(stage__in=FINAL_STAGES).count()
        extra = f' {kept} candidates already decided on keep their earlier assessment.' if kept else ''
        return Response({'data': version_row(version), 'message': f'Version {number} approved. {n} candidates re-checked against it.{extra}'})


class CriteriaVersionsView(APIView):
    permission_classes = AUTH

    def get(self, request, pk):
        v = get_vacancy(request, pk)
        counts = dict(v.candidates.exclude(criteria_version=None).order_by().values_list('criteria_version').annotate(n=Count('id')))
        return Response({'data': [version_row(x, counts) for x in v.criteria_versions.select_related('approved_by')]})


class DiscardDraftView(APIView):
    """Puts the draft back to the approved version."""
    permission_classes = AUTH

    def post(self, request, pk):
        v = get_vacancy(request, pk, 'vacancy')
        current = v.approved()
        if not current:
            return bad('There is no approved version to go back to.')
        with transaction.atomic():
            v.requirements.all().delete()
            Requirement.objects.bulk_create([Requirement(vacancy=v, order=i, **r) for i, r in enumerate(current.requirements)])
            s = current.settings
            v.shortlist_at, v.review_at, v.ai_settings = s['shortlist_at'], s['review_at'], s['ai']
            v.save(update_fields=['shortlist_at', 'review_at', 'ai_settings', 'updated_at'])
        log(request, v.workspace, 'criteria_draft', f'Draft changes discarded; back to version {current.number}', vacancy=v)
        return Response({'data': [requirement_row(r) for r in v.requirements.all()], 'message': f'Back to version {current.number}.'})


class FormView(APIView):
    """The questions on this vacancy's application page."""
    permission_classes = AUTH

    def put(self, request, pk):
        v = get_vacancy(request, pk, 'vacancy')
        try:
            v.form = clean_form(request.data.get('fields'))
        except ValueError as e:
            return bad(str(e))
        v.save(update_fields=['form', 'updated_at'])
        log(request, v.workspace, 'form', f'Application form saved with {len(v.form)} questions', vacancy=v)
        return Response({'data': v.form, 'message': 'Application form saved.'})


SUGGEST_SYSTEM = (
    'You turn a job advert into hiring requirements for a recruitment tool. Reply with JSON only: '
    '{"requirements": [{"name": str, "category": "education"|"experience"|"skill"|"soft_skill"|"certification"|'
    '"language"|"document"|"assessment"|"interview"|"other", '
    '"kind": "mandatory"|"preferred", "weight": int, "keywords": [str], "equivalents": [str], "min_years": number|null, '
    '"min_level": ""|"certificate"|"diploma"|"advanced_diploma"|"bachelor"|"master"|"phd", '
    '"document_type": ""|"cv"|"degree"|"transcript"|"certificate"|"experience_letter"|"id", "pass_mark": number|null, '
    '"details": str}]}. '
    'Use only what the advert states or clearly implies; do not invent requirements. Weights add up to 100. '
    'skill is a technical skill, soft_skill a non-technical one. keywords are words to look for in CVs (a field of '
    'study, a skill and its common spellings). equivalents are other qualifications the advert says it accepts. '
    'Use assessment and interview only if the advert mentions a test, exam or interview. '
    'Mark something mandatory only if the advert says it is required.'
)


class SuggestRequirementsView(APIView):
    permission_classes = AUTH

    def post(self, request, pk):
        v = get_vacancy(request, pk, 'vacancy')
        text = f'Title: {v.title}\n\n{v.description}'.strip()
        if len(v.description.strip()) < 40:
            return bad('Add a job description of a few sentences first, so there is something to read.')
        if not settings.GEMINI_API_KEY:
            return bad('AI suggestions aren’t set up on this server. Add the requirements by hand.', 503)
        try:
            from apps.ai.views import call_gemini
            raw = call_gemini(text[:8000], SUGGEST_SYSTEM, json_mode=True)
            items = json.loads(raw[raw.find('{'):raw.rfind('}') + 1]).get('requirements') or []
        except Exception:
            logger.exception('Requirement suggestion failed')
            return bad('The AI could not answer just now. Try again in a minute, or add the requirements by hand.', 503)
        suggestions = []
        for i, item in enumerate(items[:20]):
            if not isinstance(item, dict):
                continue
            try:
                suggestions.append(clean_requirement(item, i))
            except ValueError:
                continue
        return Response({'data': suggestions, 'message': 'Suggestions from the job description. Check them, change what you need, then save.'})


# ─── Bulk upload ──────────────────────────────────────────────────────────

def job_row(job):
    files = {f['id']: f for f in job.files}
    return {'id': job.id, 'vacancy': job.vacancy_id, 'status': job.status, 'source': job.source,
            'files': job.files, 'groups': [dict(g, size=sum(files[i]['size'] for i in g['files'] if i in files)) for g in job.groups],
            'problems': job.problems, 'summary': job.summary, 'created_at': job.created_at.isoformat(),
            'progress': job_progress(job) if job.status in ('processing', 'done') else None}


def job_progress(job):
    docs = CandidateDocument.objects.filter(candidate__import_job=job)
    total = docs.count()
    pending = docs.filter(status='pending').count()
    return {'documents': total, 'read': total - pending, 'pending': pending,
            'candidates': job.candidates.count()}


class UploadView(APIView):
    permission_classes = AUTH
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request, pk):
        v = get_vacancy(request, pk, 'import')
        if 'upload' not in v.channels:
            return bad('ZIP and folder upload is turned off for this vacancy. Turn it on under Application channels.')
        files = request.FILES.getlist('files')
        paths = request.data.getlist('paths') if hasattr(request.data, 'getlist') else []
        if not files:
            return bad('Choose a ZIP file, a folder or some documents to upload.')
        job = ImportJob.objects.create(workspace=v.workspace, vacancy=v, created_by=request.user,
                                       source='zip' if any(f.name.lower().endswith('.zip') for f in files) else 'files')
        store = Store(v.workspace_id, job.id)
        try:
            for i, f in enumerate(files):
                rel = paths[i] if i < len(paths) and paths[i] else f.name
                if f.name.lower().endswith('.zip'):
                    store.add_zip(rel, f)
                else:
                    store.add_stream(rel, f)
        except UploadProblem as e:
            for item in store.files:
                remove_file(item['stored'])
            job.delete()
            return bad(str(e))
        if not store.files:
            job.delete()
            reasons = '; '.join(f"{p['path']}: {p['reason']}" for p in store.problems[:3])
            return bad('Nothing in the upload could be used.' + (f' {reasons}' if reasons else ''))
        job.files, job.problems, job.groups = store.files, store.problems, group_files(store.files)
        job.save()
        log(request, v.workspace, 'upload', f'{len(store.files)} files uploaded, {len(job.groups)} groups found', vacancy=v)
        return Response({'data': job_row(job), 'message': f'{len(store.files)} files ready. Check who each file belongs to, then start.'}, status=201)


def get_job(request, pk, action='view'):
    job = get_object_or_404(ImportJob.objects.select_related('vacancy', 'workspace'), pk=pk, workspace__members=request.user)
    access.require(request.user, job.workspace, action)
    return job


GENERIC_NAME = re.compile(r'^(candidate|applicant|cand|app)\b[\s_-]*\d*$', re.I)


class ImportView(APIView):
    permission_classes = AUTH

    def get(self, request, pk):
        return Response({'data': job_row(get_job(request, pk))})


class ConfirmImportView(APIView):
    """HR has checked the grouping: create the candidates and their documents."""
    permission_classes = AUTH

    def post(self, request, pk):
        job = get_job(request, pk, 'import')
        if job.status != 'preview':
            return bad('This upload has already been started.')
        groups = request.data.get('groups')
        if not isinstance(groups, list):
            return bad('Send the groups to import.')
        files = {f['id']: f for f in job.files}
        used, created = set(), 0
        with transaction.atomic():
            for g in groups:
                if g.get('skip'):
                    continue
                ids = [i for i in (g.get('files') or []) if i in files and i not in used]
                if not ids:
                    continue
                used.update(ids)
                name = str(g.get('name') or '').strip()[:200] or 'Candidate'
                c = Candidate.objects.create(workspace=job.workspace, vacancy=job.vacancy, import_job=job, name=name,
                                             folder_name=str(g.get('key') or '')[:255], stage='processing',
                                             stage_changed_at=timezone.now())
                CandidateDocument.objects.bulk_create([
                    CandidateDocument(workspace=job.workspace, candidate=c, original_name=files[i]['name'][:255],
                                      rel_path=files[i]['path'][:500], stored_path=files[i]['stored'],
                                      size=files[i]['size'], sha256=files[i]['sha256'], ext=files[i]['ext'])
                    for i in ids])
                created += 1
            for i, f in files.items():
                if i not in used:
                    remove_file(f['stored'])
            if not created:
                return bad('Choose at least one candidate to import.')
            job.status = 'processing'
            job.groups = groups
            job.save()
        log(request, job.workspace, 'import', f'{created} candidates created from the upload', vacancy=job.vacancy)
        return Response({'data': job_row(job), 'message': f'{created} candidates created. Reading their documents now.'})


def finish_candidate(c):
    docs = list(c.documents.all())
    claims = extract_claims(docs)
    c.claims = {**claims, **({'ai': c.claims['ai']} if 'ai' in (c.claims or {}) else {})}
    if claims.get('name') and (GENERIC_NAME.match(c.name) or c.name == 'Candidate' or c.folder_name.startswith(('file:', 'person:'))):
        c.name = claims['name']
    if not c.email and claims.get('email'):
        c.email = claims['email']
    if not c.phone and claims.get('phone'):
        c.phone = claims['phone']
    assess(c, c.vacancy, docs)
    if c.stage == 'processing':
        c.stage, c.stage_changed_at = 'assessed', timezone.now()
    c.save()


def ai_settings_of(v):
    """The AI settings that apply: the approved ones, or the defaults before any approval."""
    version = v.approved()
    return (version.settings.get('ai') if version else None) or {'read_scans': True, 'summaries': True, 'guidance': ''}


def read_one(d, vacancy=None):
    vacancy = vacancy or d.candidate.vacancy
    d.status, d.text, d.text_source, d.metadata, d.note = read_document(
        d.stored_path, d.ext, allow_ai=ai_settings_of(vacancy).get('read_scans', True))
    if d.doc_type in ('', 'other'):
        d.doc_type = classify(d.original_name, d.text)
    d.save()


class ProcessImportView(APIView):
    """Reads the next few documents. The page calls this until nothing is left,
    so a large upload never runs into a request time limit and can carry on
    after the page is reopened."""
    permission_classes = AUTH

    def post(self, request, pk):
        job = get_job(request, pk, 'import')
        if job.status not in ('processing', 'done'):
            return bad('Start the upload first.')
        try:
            limit = max(1, min(int(request.data.get('limit') or 8), 25))
        except (TypeError, ValueError):
            limit = 8
        pending = list(CandidateDocument.objects.filter(candidate__import_job=job, status='pending')[:limit])
        for d in pending:
            read_one(d, job.vacancy)
        if not CandidateDocument.objects.filter(candidate__import_job=job, status='pending').exists() and job.status == 'processing':
            candidates = list(job.candidates.select_related('vacancy').prefetch_related('documents'))
            for c in candidates:
                finish_candidate(c)
            docs = CandidateDocument.objects.filter(candidate__import_job=job)
            job.summary = {
                'candidates': len(candidates), 'documents': docs.count(),
                'read': docs.filter(status='read').count(), 'unreadable': docs.filter(status='unreadable').count(),
                'unsupported': docs.filter(status='unsupported').count(),
                'scans_read_by_ai': docs.filter(text_source='ai_scan').count(),
                'flagged': sum(1 for c in candidates if c.risk_flags),
                'bands': {b: sum(1 for c in candidates if c.band == b) for b, _ in Candidate.BANDS},
            }
            job.status, job.finished_at = 'done', timezone.now()
            job.save()
            log(request, job.workspace, 'assessed', f'{len(candidates)} candidates read and checked against the hiring rules',
                vacancy=job.vacancy)
        return Response({'data': job_row(job)})


# ─── Google Forms and Sheets ──────────────────────────────────────────────

SHEET_URL = re.compile(r'^https://docs\.google\.com/spreadsheets/d/(e/[\w-]+/pub\?[\w=&-]*output=csv[\w=&-]*|[\w-]+/export\?[\w=&-]*format=csv[\w=&#-]*)$')


def fetch_sheet(url):
    if not SHEET_URL.match(url or ''):
        raise ValueError('Use the link from File > Share > Publish to web, choosing “Comma-separated values (.csv)”.')
    try:
        resp = requests.get(url, timeout=15, stream=True)
        resp.raise_for_status()
        raw = resp.raw.read(5 * 1024 * 1024 + 1, decode_content=True)
    except requests.RequestException:
        raise ValueError('Google did not send the sheet. Check that it is published to the web and try again.')
    if len(raw) > 5 * 1024 * 1024:
        raise ValueError('That sheet is larger than 5 MB.')
    return raw.decode('utf-8', 'ignore')


def parse_table(name, data):
    """(header, rows) from CSV text or an uploaded XLSX/CSV file."""
    if name.lower().endswith('.xlsx'):
        from openpyxl import load_workbook
        wb = load_workbook(io.BytesIO(data), read_only=True, data_only=True)
        rows = [['' if v is None else str(v).strip() for v in row] for row in wb.worksheets[0].iter_rows(values_only=True)]
        wb.close()
    else:
        text = data.decode('utf-8-sig', 'ignore') if isinstance(data, bytes) else data
        rows = [[c.strip() for c in row] for row in csv.reader(io.StringIO(text))]
    rows = [r for r in rows if any(r)]
    if not rows:
        raise ValueError('The sheet is empty.')
    header = [h or f'Column {i + 1}' for i, h in enumerate(rows[0])]
    return header, rows[1:5001]


def guess_mapping(header):
    low = [h.lower() for h in header]
    pick = lambda *words: next((header[i] for i, h in enumerate(low) if any(w in h for w in words)), '')  # noqa: E731
    name = pick('full name', 'name')
    email = pick('email', 'e-mail')
    phone = pick('phone', 'mobile', 'telephone')
    skip = {name, email, phone, pick('timestamp')}
    return {'name': name, 'email': email, 'phone': phone, 'answers': [h for h in header if h not in skip]}


def sheet_source(v):
    return 'google_form' if 'google_form' in v.channels and v.google_form_url else 'sheet'


def import_rows(request, v, header, rows, mapping, source):
    idx = {h: i for i, h in enumerate(header)}
    cell = lambda row, col: (row[idx[col]] if col in idx and idx[col] < len(row) else '').strip()  # noqa: E731
    existing = set(v.candidates.exclude(source_key='').values_list('source_key', flat=True))
    created = []
    for row in rows:
        email = cell(row, mapping.get('email', ''))[:254]
        key = 'sheet:' + (email.lower() if email else hashlib.sha1('\x1f'.join(row).encode()).hexdigest())
        if key in existing:
            continue
        existing.add(key)
        name = cell(row, mapping.get('name', '')) or email or 'Applicant'
        answers = [{'label': col[:200], 'value': cell(row, col)[:5000]} for col in mapping.get('answers', [])[:60] if cell(row, col)]
        text = answers_text(answers)
        c = Candidate.objects.create(workspace=v.workspace, vacancy=v, name=name[:200], email=email if '@' in email else '',
                                     phone=cell(row, mapping.get('phone', ''))[:40], source=sheet_source(v), source_key=key,
                                     answers=answers, stage='assessed', stage_changed_at=timezone.now())
        doc = CandidateDocument.objects.create(workspace=v.workspace, candidate=c, original_name='Form answers',
                                               ext='.txt', doc_type='form', status='read', text=text[:100000],
                                               text_source='sheet', size=len(text))
        claims = extract_claims([doc])
        c.claims = claims
        assess(c, v, [doc])
        c.save()
        created.append(c)
    log(request, v.workspace, 'sheet', f'{len(created)} applicants imported from {source}', vacancy=v)
    return created


class SheetView(APIView):
    """POST with `file` (CSV/XLSX) or `url` (a published Google Sheet):
    without `mapping` it returns the columns to map; with it, it imports."""
    permission_classes = AUTH
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def post(self, request, pk):
        v = get_vacancy(request, pk, 'import')
        if not {'sheet', 'google_form'} & set(v.channels):
            return bad('Google Forms and Sheets are turned off for this vacancy. Turn one on under Application channels.')
        upload = request.FILES.get('file')
        url = str(request.data.get('url') or '').strip()
        try:
            if upload:
                if upload.size > 5 * 1024 * 1024:
                    return bad('That file is larger than 5 MB.')
                header, rows = parse_table(upload.name, upload.read())
                source = upload.name
            elif url:
                header, rows = parse_table('sheet.csv', fetch_sheet(url))
                source = 'the Google Sheet'
            else:
                return bad('Upload a CSV or Excel file, or paste the published link of your Google Sheet.')
        except ValueError as e:
            return bad(str(e))
        mapping = request.data.get('mapping')
        if isinstance(mapping, str):
            try:
                mapping = json.loads(mapping)
            except ValueError:
                mapping = None
        if not mapping:
            return Response({'data': {'columns': header, 'sample': rows[:5], 'rows': len(rows), 'mapping': guess_mapping(header)}})
        if not mapping.get('name') and not mapping.get('email'):
            return bad('Choose the column with the applicant’s name or email.')
        created = import_rows(request, v, header, rows, mapping, source)
        if url:
            v.sheet_url, v.sheet_mapping, v.sheet_synced_at = url, mapping, timezone.now()
            v.save(update_fields=['sheet_url', 'sheet_mapping', 'sheet_synced_at'])
        return Response({'data': {'created': len(created)},
                         'message': f'{len(created)} new applicants imported.' if created else 'No new applicants: everyone in the sheet is already here.'},
                        status=201)


class SheetSyncView(APIView):
    permission_classes = AUTH

    def post(self, request, pk):
        v = get_vacancy(request, pk, 'import')
        if not v.sheet_url:
            return bad('Connect a Google Sheet to this vacancy first.')
        try:
            header, rows = parse_table('sheet.csv', fetch_sheet(v.sheet_url))
        except ValueError as e:
            return bad(str(e))
        created = import_rows(request, v, header, rows, v.sheet_mapping or guess_mapping(header), 'the Google Sheet')
        v.sheet_synced_at = timezone.now()
        v.save(update_fields=['sheet_synced_at'])
        return Response({'data': {'created': len(created)},
                         'message': f'{len(created)} new applicants from the Google Sheet.' if created else 'Up to date: no new responses.'})


# ─── Candidates ───────────────────────────────────────────────────────────

STAGE_LABEL = dict(Candidate.STAGES)
BAND_LABEL = dict(Candidate.BANDS)


SOURCE_LABEL = dict(Candidate.SOURCES)


def candidate_row(c):
    return {'id': c.id, 'vacancy': c.vacancy_id, 'name': c.name, 'email': c.email, 'phone': c.phone,
            'stage': c.stage, 'stage_label': STAGE_LABEL[c.stage], 'score': c.score, 'band': c.band,
            'band_label': BAND_LABEL[c.band], 'meets_mandatory': c.meets_mandatory,
            'source': c.source, 'source_label': SOURCE_LABEL.get(c.source, c.source), 'criteria_version': c.criteria_version,
            'awaiting': sum(1 for r in c.assessment or [] if r.get('status') == 'awaiting'),
            'flags': len(c.risk_flags or []), 'documents': getattr(c, 'n_docs', None),
            'highest_level': (c.corrections or {}).get('highest_level') or (c.claims or {}).get('highest_level'),
            'years_experience': (c.corrections or {}).get('years_experience', (c.claims or {}).get('years_experience')),
            'next_interview': c.next_interview.isoformat() if getattr(c, 'next_interview', None) else None,
            'updated_at': c.updated_at.isoformat()}


class CandidateListView(APIView):
    permission_classes = AUTH

    def get(self, request, pk):
        v = get_vacancy(request, pk)
        qs = v.candidates.annotate(
            n_docs=Count('documents', distinct=True),
            next_interview=Min('interviews__starts_at', filter=Q(interviews__status='scheduled',
                                                                 interviews__starts_at__gte=timezone.now())))
        p = request.query_params
        if p.get('stage'):
            qs = qs.filter(stage=p['stage'])
        if p.get('band'):
            qs = qs.filter(band=p['band'])
        if p.get('mandatory') == 'yes':
            qs = qs.filter(meets_mandatory=True)
        if p.get('q'):
            qs = qs.filter(Q(name__icontains=p['q']) | Q(email__icontains=p['q']))
        if p.get('source'):
            qs = qs.filter(source=p['source'])
        # Meets every must-have, then still waiting for a result, then missing one.
        qs = qs.annotate(must_rank=Case(When(meets_mandatory=True, then=Value(0)), When(meets_mandatory__isnull=True, then=Value(1)),
                                        default=Value(2), output_field=IntegerField()))
        rows = [candidate_row(c) for c in qs.order_by('must_rank', F('score').desc(nulls_last=True), 'name')[:2000]]
        if p.get('flagged') == 'yes':
            rows = [r for r in rows if r['flags']]
        return Response({'data': rows})


def get_candidate(request, pk, action='view'):
    c = get_object_or_404(Candidate.objects.select_related('vacancy', 'workspace'), pk=pk, workspace__members=request.user)
    access.require(request.user, c.workspace, action)
    return c


def document_row(d):
    return {'id': d.id, 'name': d.original_name, 'path': d.rel_path, 'size': d.size, 'ext': d.ext, 'doc_type': d.doc_type,
            'status': d.status, 'note': d.note, 'text_source': d.text_source, 'metadata': d.metadata,
            'text_preview': (d.text or '')[:1500], 'downloadable': bool(d.stored_path)}


def verification_row(r):
    return {'id': r.id, 'candidate': r.candidate_id, 'candidate_name': r.candidate.name, 'document': r.document_id,
            'requirement_key': r.requirement_key,
            'document_name': r.document.original_name if r.document else '', 'claim': r.claim, 'method': r.method,
            'method_label': dict(VerificationRequest.METHODS)[r.method], 'contact': r.contact, 'status': r.status,
            'status_label': dict(VerificationRequest.STATUS)[r.status], 'result_note': r.result_note,
            'requested_by': full_name(r.requested_by), 'resolved_by': full_name(r.resolved_by),
            'created_at': r.created_at.isoformat(), 'resolved_at': r.resolved_at.isoformat() if r.resolved_at else None}


def event_row(e):
    return {'id': e.id, 'action': e.action, 'detail': e.detail, 'actor': full_name(e.actor),
            'candidate': e.candidate_id, 'candidate_name': e.candidate.name if e.candidate_id else '',
            'created_at': e.created_at.isoformat()}


def answer_sheet(c, docs):
    """Every question of the application form with this candidate's answer,
    in the form's order: answered, left blank, or not asked because an earlier
    answer hid it. Documents sent with a question can be opened from it."""
    if not c.answers and c.source != 'portal':
        return []
    form = {f['key']: f for f in c.vacancy.form}
    columns, rows = response_table(c.vacancy.form, [c])
    given = rows[0]
    picked = {k: [p.strip() for p in v.split(', ')] if form.get(k, {}).get('type') == 'checkboxes' else v
              for k, v in given.items()}
    out = []
    for col in columns:
        value = given.get(col['key'], '')
        attached = []
        if col['type'] == 'file':
            folder = OTHER_DOCUMENTS['label'] if col['key'] == OTHER_DOCUMENTS['key'] else col['label']
            attached = [{'id': d.id, 'name': d.original_name} for d in docs if d.rel_path == folder and d.stored_path]
            value = value or ', '.join(a['name'] for a in attached)
        if not value and (c.source != 'portal' or col['key'] not in form):
            continue
        state = 'answered' if value else 'not_asked' if not visible(form[col['key']], picked) else 'blank'
        out.append({'key': col['key'], 'label': col['label'], 'type': col['type'], 'value': value, 'state': state,
                    'documents': attached})
    return out


class CandidateView(APIView):
    permission_classes = AUTH

    def get(self, request, pk):
        from .interviews import choices_row, interviews_of  # it builds on this module
        c = get_candidate(request, pk)
        role = access.role_in(request.user, c.workspace)
        row = candidate_row(c)
        verifications = list(c.verifications.select_related('document', 'requested_by', 'resolved_by', 'candidate'))
        latest = {}
        for r in verifications:
            if r.requirement_key:
                latest.setdefault(r.requirement_key, r)
        version = c.vacancy.criteria_versions.filter(number=c.criteria_version).select_related('approved_by').first() \
            if c.criteria_version else None
        settings_used = version.settings if version else {}
        assessment = []
        for res in c.assessment or []:
            ver = latest.get(res['key'])
            assessment.append(dict(res, review=(c.reviews or {}).get(res['key']),
                                   ai_explanation=(c.ai_explanations or {}).get(res['key'], ''),
                                   verification={'id': ver.id, 'status': ver.status,
                                                 'status_label': dict(VerificationRequest.STATUS)[ver.status],
                                                 'result_note': ver.result_note} if ver else None))
        docs = list(c.documents.all())
        row.update({
            'claims': c.claims, 'corrections': c.corrections, 'assessment': assessment, 'risk_flags': c.risk_flags,
            'ai_summary': c.ai_summary, 'decision_reason': c.decision_reason, 'answers': c.answers,
            'answer_sheet': answer_sheet(c, docs),
            'assessed_at': c.assessed_at.isoformat() if c.assessed_at else None,
            'assessment_history': c.assessment_history,
            'criteria': {'version': c.criteria_version, 'current': c.vacancy.approved_version,
                         'approved_by': full_name(version.approved_by) if version else '',
                         'approved_at': version.approved_at.isoformat() if version else None},
            'vacancy_title': c.vacancy.title,
            'thresholds': {'shortlist_at': settings_used.get('shortlist_at', c.vacancy.shortlist_at),
                           'review_at': settings_used.get('review_at', c.vacancy.review_at)},
            'ai_summaries_on': ai_settings_of(c.vacancy).get('summaries', True),
            'documents': [document_row(d) for d in docs],
            'verifications': [verification_row(r) for r in verifications],
            'notes': [{'id': n.id, 'text': n.text, 'author': full_name(n.author), 'created_at': n.created_at.isoformat()}
                      for n in c.notes.select_related('author')],
            'events': [event_row(e) for e in c.events.select_related('actor', 'candidate')[:50]],
            'others': list(c.vacancy.candidates.exclude(pk=c.pk).values('id', 'name')[:500]),
            'interviews': interviews_of(c, request.user),
            'interviewer_choices': choices_row(c.workspace) if role in access.CAN['schedule'] else [],
            'my_role': role, 'can': can_map(role),
        })
        return Response({'data': row})

    def patch(self, request, pk):
        c = get_candidate(request, pk, 'edit_candidate')
        changes = []
        for f in ('name', 'email', 'phone'):
            if f in request.data:
                value = str(request.data.get(f) or '').strip()
                if f == 'name' and not value:
                    return bad('The candidate needs a name.')
                if f == 'email' and value and '@' not in value:
                    return bad('That email address does not look right.')
                setattr(c, f, value[:200])
                changes.append(f)
        corr = request.data.get('corrections')
        if isinstance(corr, dict):
            new = dict(c.corrections or {})
            if 'highest_level' in corr:
                level = corr['highest_level']
                if level and level not in dict(Requirement.LEVELS):
                    return bad('Unknown education level.')
                if level:
                    new['highest_level'] = level
                else:
                    new.pop('highest_level', None)
            if 'years_experience' in corr:
                yrs = corr['years_experience']
                if yrs in ('', None):
                    new.pop('years_experience', None)
                else:
                    try:
                        yrs = float(yrs)
                    except (TypeError, ValueError):
                        return bad('Years of experience must be a number.')
                    if not 0 <= yrs <= 60:
                        return bad('Years of experience must be from 0 to 60.')
                    new['years_experience'] = yrs
            c.corrections = new
            changes.append('details')
        assess(c, c.vacancy, list(c.documents.all()))
        c.save()
        log(request, c.workspace, 'corrected', 'Corrected ' + ', '.join(changes) if changes else 'Re-checked', candidate=c)
        return self.get(request, pk)


DECIDE = {'selected', 'hired'}
REASON_NEEDED = {'rejected', 'selected', 'hired'}


class StageView(APIView):
    permission_classes = AUTH

    def post(self, request, pk):
        c = get_candidate(request, pk, 'move')
        stage = request.data.get('stage')
        reason = str(request.data.get('reason') or '').strip()
        if stage not in STAGE_LABEL or stage == 'processing':
            return bad('Choose a stage.')
        role = access.role_in(request.user, c.workspace)
        if stage in DECIDE and role not in access.CAN['decide']:
            return bad(access.DENIED['decide'], 403)
        if stage in REASON_NEEDED and len(reason) < 10:
            return bad('Write the reason for this decision (at least a short sentence). It is kept with the candidate’s record.')
        if stage == 'hired' and c.stage != 'selected':
            return bad('Select the candidate before marking them hired.')
        old = STAGE_LABEL[c.stage]
        c.stage, c.stage_changed_at = stage, timezone.now()
        if stage in REASON_NEEDED:
            c.decision_reason = reason
        c.save(update_fields=['stage', 'stage_changed_at', 'decision_reason', 'updated_at'])
        log(request, c.workspace, 'stage', f'{old} → {STAGE_LABEL[stage]}' + (f'. Reason: {reason}' if reason else ''), candidate=c)
        return Response({'data': candidate_row(c), 'message': f'{c.name}: {STAGE_LABEL[stage]}.'})


class BulkStageView(APIView):
    permission_classes = AUTH

    def post(self, request, pk):
        v = get_vacancy(request, pk, 'move')
        stage = request.data.get('stage')
        reason = str(request.data.get('reason') or '').strip()
        ids = request.data.get('candidates') or []
        if stage not in STAGE_LABEL or stage in DECIDE or stage == 'processing':
            return bad('Move several candidates only to review, shortlist, interview, verification or rejected; select and hire one at a time.')
        if stage == 'rejected' and len(reason) < 10:
            return bad('Write the reason for rejecting these candidates.')
        moved = 0
        for c in v.candidates.filter(id__in=ids):
            old = STAGE_LABEL[c.stage]
            c.stage, c.stage_changed_at = stage, timezone.now()
            if stage == 'rejected':
                c.decision_reason = reason
            c.save(update_fields=['stage', 'stage_changed_at', 'decision_reason', 'updated_at'])
            log(request, v.workspace, 'stage', f'{old} → {STAGE_LABEL[stage]}' + (f'. Reason: {reason}' if reason else ''), candidate=c)
            moved += 1
        return Response({'data': {'moved': moved}, 'message': f'{moved} candidates moved to {STAGE_LABEL[stage]}.'})


class NoteView(APIView):
    permission_classes = AUTH

    def post(self, request, pk):
        c = get_candidate(request, pk, 'note')
        text = str(request.data.get('text') or '').strip()
        if not text:
            return bad('Write the note first.')
        n = CandidateNote.objects.create(candidate=c, author=request.user, text=text[:4000])
        log(request, c.workspace, 'note', 'Note added', candidate=c)
        return Response({'data': {'id': n.id, 'text': n.text, 'author': full_name(request.user), 'created_at': n.created_at.isoformat()}}, status=201)


EXPLAIN_SYSTEM = (
    'You explain one job applicant\'s assessment to an HR officer, using ONLY the assessment given. Reply with JSON: '
    '{"summary": "three or four plain sentences: what the documents show against the employer\'s requirements, what is '
    'missing or unclear, and what should be verified", "requirements": {"<key>": "one plain sentence on that requirement: '
    'what the evidence shows or what is missing"}}. Use each requirement\'s key exactly as given. '
    'Do not recommend hiring or rejecting, do not guess at anything not in the assessment, and do not mention age, '
    'gender, religion, ethnicity, marital status or health. No markdown.'
)


class ExplainView(APIView):
    permission_classes = AUTH

    def post(self, request, pk):
        c = get_candidate(request, pk)
        if not c.assessment:
            return bad('This candidate has not been checked against any requirements yet.')
        ai = ai_settings_of(c.vacancy)
        if not ai.get('summaries', True):
            return bad('AI explanations are turned off in this vacancy’s approved criteria.')
        if not settings.GEMINI_API_KEY:
            return bad('AI summaries aren’t set up on this server. The requirement-by-requirement results above still apply.', 503)
        lines = [f'Vacancy: {c.vacancy.title}. Score {c.score}/100; must-haves met: '
                 f'{ {True: "yes", False: "no"}.get(c.meets_mandatory, "not known yet") }.']
        if ai.get('guidance'):
            lines.append(f'The employer\'s instructions for this vacancy: {ai["guidance"]}')
        for r in c.assessment:
            ev = '; '.join(f'{e["document"]}: "{e.get("snippet", "")[:160]}"' for e in r.get('evidence', []))
            review = (c.reviews or {}).get(r['key']) or {}
            lines.append(f'- key {r["key"]}: {r["name"]} ({"must-have" if r["kind"] == "mandatory" else "nice-to-have"}). '
                         f'Condition: {r.get("condition", "")} Result: {r["status"]}. {r["note"]} {ev}'
                         + (f' Reviewer comment: {review["comment"]}' if review.get('comment') else ''))
        for f in c.risk_flags or []:
            lines.append(f'- To check: {f["message"]}')
        try:
            from apps.ai.views import call_gemini
            raw = call_gemini('\n'.join(lines)[:9000], EXPLAIN_SYSTEM, json_mode=True)
        except Exception:
            logger.exception('Candidate explanation failed')
            return bad('The AI could not answer just now. Try again in a minute.', 503)
        clean = lambda s: re.sub(r'[*_`#]+', '', str(s or '')).strip()  # noqa: E731
        try:
            parsed = json.loads(raw[raw.find('{'):raw.rfind('}') + 1])
            summary = clean(parsed.get('summary'))[:1500]
            keys = {r['key'] for r in c.assessment}
            per = {k: clean(t)[:400] for k, t in (parsed.get('requirements') or {}).items() if k in keys and clean(t)}
        except (ValueError, AttributeError):
            summary, per = clean(raw)[:1500], {}
        if not summary:
            return bad('The AI could not answer just now. Try again in a minute.', 503)
        c.ai_summary, c.ai_explanations = summary, per
        c.save(update_fields=['ai_summary', 'ai_explanations', 'updated_at'])
        log(request, c.workspace, 'ai_summary', 'AI explanation written', candidate=c)
        return Response({'data': {'ai_summary': summary, 'ai_explanations': per}})


INTERVIEW_SYSTEM = (
    'You help a hiring panel prepare an interview. Using ONLY the assessment given, write 6 to 8 interview questions that '
    'test the employer\'s requirements: probe what is missing or only partly shown, ask for proof of claims that are not '
    'verified yet, and go deeper on the strongest evidence. Questions must be about the job only: never about age, '
    'gender, family, religion, ethnicity, health or politics. Reply with JSON: {"questions": [{"question": str, '
    '"why": "one short phrase: which requirement or gap it checks"}]}. Plain words, no markdown.'
)


def rule_questions(c):
    """Interview questions from the assessment itself: gaps first, then claims
    to confirm, then the strongest evidence. Used without AI, or if it fails."""
    out = []
    for r in c.assessment or []:
        name, terms = r['name'], r['name']
        if r['category'] in Requirement.RECORDED:
            continue
        if r['status'] == 'missing':
            if r['category'] == 'document':
                out.append({'question': f'We did not receive your {r["name"].lower()}. Can you bring it, or tell us why it is not available?',
                            'why': f'{name}: not provided'})
            elif r['category'] == 'education':
                out.append({'question': 'Tell us about your highest qualification: what you studied, where, and when you finished.',
                            'why': f'{name}: not shown in the documents'})
            elif r['category'] == 'experience':
                out.append({'question': 'Walk us through your work history: each role, what you did and for how long.',
                            'why': f'{name}: not shown clearly'})
            else:
                out.append({'question': f'Your documents do not mention {terms}. Have you worked with it? Describe a recent example.',
                            'why': f'{name}: not shown'})
        elif r['status'] == 'partial':
            out.append({'question': f'Your documents only partly show “{name}”. {r["note"]} What can you tell us about it?',
                        'why': f'{name}: partly shown'})
    for r in c.assessment or []:
        if r['status'] == 'meets' and r['category'] in ('education', 'certification', 'experience') and not r.get('reviewed'):
            out.append({'question': f'Who could confirm your {r["name"].lower()} for us, and how can we reach them?',
                        'why': f'{r["name"]}: claimed, not verified yet'})
            break
    for f in c.risk_flags or []:
        if f['code'] in ('name_mismatch', 'edited', 'modified_later', 'duplicate_file'):
            doc = next((d.original_name for d in c.documents.all() if d.id == f.get('document_id')), 'one of your documents')
            out.append({'question': f'Can you tell us where {doc} comes from and who issued it?', 'why': 'A document worth a closer look'})
            break
    strong = [r for r in c.assessment or [] if r['status'] == 'meets' and r['category'] in ('skill', 'soft_skill') and r['evidence']]
    for r in sorted(strong, key=lambda x: -x['weight'])[:2]:
        out.append({'question': f'Your documents mention {r["name"]}. Describe a problem you solved with it and what you would do differently now.',
                    'why': f'{r["name"]}: go deeper on the evidence'})
    for r in c.assessment or []:
        if r['category'] == 'interview' and r.get('condition'):
            out.append({'question': f'(Part of the interview) {r["condition"]}', 'why': r['name']})
    return out[:10]


class InterviewQuestionsView(APIView):
    """Questions for the interview panel, aimed at this candidate's gaps and
    unverified claims. Suggestions only: the panel chooses what to ask."""
    permission_classes = AUTH

    def post(self, request, pk):
        c = get_candidate(request, pk)
        if not c.assessment:
            return bad('This candidate has not been assessed yet, so there is nothing to base questions on.')
        questions, source = rule_questions(c), 'rules'
        ai = ai_settings_of(c.vacancy)
        if ai.get('summaries', True) and settings.GEMINI_API_KEY:
            lines = [f'Vacancy: {c.vacancy.title}.'] + ([f'Employer\'s instructions: {ai["guidance"]}'] if ai.get('guidance') else [])
            for r in c.assessment:
                lines.append(f'- {r["name"]} ({"must-have" if r["kind"] == "mandatory" else "nice-to-have"}). Condition: {r.get("condition", "")} '
                             f'Result: {r["status"]}. {r["note"]}' + (f' Missing: {r["missing"]}' if r.get('missing') else ''))
            for f in c.risk_flags or []:
                lines.append(f'- To check: {f["message"]}')
            try:
                from apps.ai.views import call_gemini
                raw = call_gemini('\n'.join(lines)[:9000], INTERVIEW_SYSTEM, json_mode=True)
                parsed = json.loads(raw[raw.find('{'):raw.rfind('}') + 1]).get('questions') or []
                clean = [{'question': re.sub(r'[*_`#]+', '', str(q.get('question') or '')).strip()[:400],
                          'why': re.sub(r'[*_`#]+', '', str(q.get('why') or '')).strip()[:150]}
                         for q in parsed if isinstance(q, dict) and str(q.get('question') or '').strip()]
                if clean:
                    questions, source = clean[:10], 'ai'
            except Exception:
                logger.exception('Interview questions from AI failed; using the rule-based ones')
        log(request, c.workspace, 'interview_questions', f'{len(questions)} interview questions suggested', candidate=c)
        return Response({'data': {'questions': questions, 'source': source}})


class ReviewView(APIView):
    """The hiring team's own result and comment on one requirement. Their
    result replaces the automatic one; both stay on the record."""
    permission_classes = AUTH

    def post(self, request, pk):
        c = get_candidate(request, pk, 'note')
        key = str(request.data.get('requirement') or '')
        req = next((r for r in c.assessment or [] if r['key'] == key), None)
        if not req:
            return bad('Choose one of the requirements this candidate was checked against.')
        role = access.role_in(request.user, c.workspace)
        recorded = req['category'] in Requirement.RECORDED
        comment = str(request.data.get('comment') or '').strip()[:2000]
        status_in = request.data.get('status')
        score = request.data.get('score')
        review = dict((c.reviews or {}).get(key) or {})
        changing = (status_in is not None and status_in != review.get('status', '')) or score not in (None, '')
        if changing:
            allowed = access.CAN['record_result'] if recorded else access.CAN['edit_candidate']
            if role not in allowed:
                return bad(access.DENIED['record_result'] if recorded else access.DENIED['edit_candidate'], 403)
        version = c.vacancy.criteria_versions.filter(number=c.criteria_version).first()
        spec = next((r for r in (version.requirements if version else []) if r['key'] == key), {})
        if score not in (None, ''):
            if not recorded:
                return bad('Scores are only recorded for assessments, exams and interviews.')
            try:
                score = round(float(score), 1)
            except (TypeError, ValueError):
                return bad('The score must be a number.')
            review['score'] = score
            if spec.get('pass_mark') is not None:
                status_in = 'meets' if score >= spec['pass_mark'] else 'missing'
        if status_in is not None:
            if status_in not in ('', *CREDIT):
                return bad('Choose met, partly met or not met.')
            if status_in and len(comment) < 10:
                return bad('Say why, in a short sentence: it is kept with the candidate’s record.')
            if status_in:
                review['status'] = status_in
            else:
                review.pop('status', None)
                review.pop('score', None)
        if not changing and not comment:
            return bad('Write a comment first.')
        if comment:
            review['comment'] = comment
        review.update({'by': full_name(request.user), 'role': access.ROLE_LABEL.get(role, ''), 'at': timezone.now().isoformat()})
        c.reviews = {**(c.reviews or {}), key: review}
        assess(c, c.vacancy, list(c.documents.all()))
        c.save()
        result = {'meets': 'met', 'partial': 'partly met', 'missing': 'not met'}.get(review.get('status'), 'automatic result kept')
        log(request, c.workspace, 'review', f'{req["name"]}: {result}'
            + (f' (score {review["score"]:g})' if review.get('score') is not None and changing else '')
            + (f'. {comment[:250]}' if comment else ''), candidate=c)
        return CandidateView().get(request, pk)


# ─── Documents ────────────────────────────────────────────────────────────

def get_document(request, pk, action='view'):
    d = get_object_or_404(CandidateDocument.objects.select_related('candidate', 'workspace', 'candidate__vacancy'),
                          pk=pk, workspace__members=request.user)
    access.require(request.user, d.workspace, action)
    return d


class DocumentDownloadView(APIView):
    permission_classes = AUTH

    def get(self, request, pk):
        d = get_document(request, pk)
        if not d.stored_path or not os.path.exists(private_path(d.stored_path)):
            return bad('This document has no file to download.', 404)
        log(request, d.workspace, 'download', f'Opened {d.original_name}', candidate=d.candidate)
        resp = FileResponse(open(private_path(d.stored_path), 'rb'), as_attachment=True, filename=d.original_name)
        resp['X-Content-Type-Options'] = 'nosniff'
        return resp


class DocumentMoveView(APIView):
    permission_classes = AUTH

    def post(self, request, pk):
        d = get_document(request, pk, 'edit_candidate')
        target = Candidate.objects.filter(pk=request.data.get('candidate'), vacancy=d.candidate.vacancy).first()
        if not target:
            return bad('Choose a candidate for the same vacancy.')
        old = d.candidate
        d.candidate = target
        d.save(update_fields=['candidate'])
        for c in (old, target):
            assess(c, c.vacancy, list(c.documents.all()))
            c.save()
        log(request, d.workspace, 'document', f'{d.original_name} moved from {old.name} to {target.name}', candidate=target)
        return Response({'message': f'Moved to {target.name}. Both candidates were re-checked.'})


class DocumentRereadView(APIView):
    permission_classes = AUTH

    def post(self, request, pk):
        d = get_document(request, pk, 'edit_candidate')
        if not d.stored_path:
            return bad('This document has no file to read.')
        read_one(d)
        c = d.candidate
        finish_candidate(c)
        log(request, d.workspace, 'document', f'{d.original_name} read again', candidate=c)
        return Response({'data': document_row(d), 'message': 'Read again.' if d.status == 'read' else d.note})


# ─── Verification ─────────────────────────────────────────────────────────

class VerificationListView(APIView):
    permission_classes = AUTH

    def get(self, request, pk):
        v = get_vacancy(request, pk)
        qs = VerificationRequest.objects.filter(candidate__vacancy=v).select_related('candidate', 'document', 'requested_by', 'resolved_by')
        return Response({'data': [verification_row(r) for r in qs]})


class VerificationCreateView(APIView):
    permission_classes = AUTH

    def post(self, request, pk):
        c = get_candidate(request, pk, 'verify')
        claim = str(request.data.get('claim') or '').strip()
        method = request.data.get('method') or 'institution'
        if not claim:
            return bad('Say what needs checking, for example “BSc in Computer Science, University of Rwanda, 2024”.')
        if method not in dict(VerificationRequest.METHODS):
            return bad('Choose who will confirm it.')
        doc = CandidateDocument.objects.filter(pk=request.data.get('document'), candidate=c).first() if request.data.get('document') else None
        key = str(request.data.get('requirement') or '')
        if key and not any(r['key'] == key for r in c.assessment or []):
            return bad('That requirement is not part of this candidate’s assessment.')
        r = VerificationRequest.objects.create(workspace=c.workspace, candidate=c, document=doc, claim=claim[:300], method=method,
                                               requirement_key=key,
                                               contact=str(request.data.get('contact') or '')[:200], requested_by=request.user)
        if c.stage in ('received', 'assessed', 'review'):
            c.stage, c.stage_changed_at = 'verification', timezone.now()
            c.save(update_fields=['stage', 'stage_changed_at', 'updated_at'])
        log(request, c.workspace, 'verification', f'Verification requested: {claim[:200]}', candidate=c)
        return Response({'data': verification_row(r), 'message': 'Verification request recorded.'}, status=201)


class VerificationView(APIView):
    permission_classes = AUTH

    def patch(self, request, pk):
        r = get_object_or_404(VerificationRequest.objects.select_related('candidate', 'workspace', 'document', 'requested_by'),
                              pk=pk, workspace__members=request.user)
        access.require(request.user, r.workspace, 'verify')
        new = request.data.get('status')
        note = str(request.data.get('result_note') or '').strip()
        if new not in dict(VerificationRequest.STATUS) or new == 'pending':
            return bad('Choose the result: confirmed, not confirmed or could not be checked.')
        if len(note) < 10:
            return bad('Say how this was checked and who answered (for example “Registrar’s office confirmed by email on 3 March”).')
        r.status, r.result_note, r.resolved_by, r.resolved_at = new, note[:2000], request.user, timezone.now()
        r.save()
        log(request, r.workspace, 'verified', f'{dict(VerificationRequest.STATUS)[new]}: {r.claim[:150]}. {note[:200]}', candidate=r.candidate)
        return Response({'data': verification_row(r), 'message': 'Result recorded.'})


# ─── Reports ──────────────────────────────────────────────────────────────

class EventsView(APIView):
    permission_classes = AUTH

    def get(self, request, pk):
        v = get_vacancy(request, pk)
        return Response({'data': [event_row(e) for e in v.events.select_related('actor', 'candidate')[:300]]})


NUMBER_LIKE = re.compile(r'^[+-]?[\d\s().,-]*$')  # phone numbers and amounts, which cannot run anything


def sheet_cell(value):
    """Applicants write these values, so a cell must never start a spreadsheet formula."""
    text = '' if value is None else str(value)
    if text[:1] in ('=', '+', '-', '@', '\t', '\r') and not NUMBER_LIKE.match(text):
        return "'" + text
    return text


class ExportView(APIView):
    permission_classes = AUTH

    def get(self, request, pk):
        v = get_vacancy(request, pk)
        version = v.approved()
        reqs = version.requirements if version else []
        candidates = list(v.candidates.all())
        columns, answer_rows = response_table(v.form, candidates)
        out = io.StringIO()
        w = csv.writer(out)
        w.writerow(['Name', 'Email', 'Phone', 'Source', 'Applied on', 'Stage', 'Score', 'Band', 'Must-haves met',
                    'Criteria version', 'Highest level', 'Years of experience', 'Possible issues', 'Decision reason']
                   + [f'{r["name"]} ({"must" if r["kind"] == "mandatory" else "nice"})' for r in reqs]
                   + [sheet_cell(col['label']) for col in columns])
        words = {'meets': 'met', 'partial': 'partly met', 'missing': 'not met', 'awaiting': 'waiting for result'}
        for c, answers in zip(candidates, answer_rows):
            results = {r['key']: words.get(r['status'], r['status']) + (' (reviewed)' if r.get('reviewed') else '')
                       for r in c.assessment or []}
            level = (c.corrections or {}).get('highest_level') or (c.claims or {}).get('highest_level') or ''
            w.writerow([sheet_cell(x) for x in [
                        c.name, c.email, c.phone, SOURCE_LABEL.get(c.source, c.source),
                        timezone.localtime(c.created_at).strftime('%Y-%m-%d %H:%M'), STAGE_LABEL[c.stage],
                        c.score if c.score is not None else '', BAND_LABEL[c.band],
                        {True: 'Yes', False: 'No'}.get(c.meets_mandatory, 'Not known yet'), c.criteria_version or '',
                        LEVEL_LABEL.get(level, ''),
                        (c.corrections or {}).get('years_experience', (c.claims or {}).get('years_experience', '')),
                        ' | '.join(f['message'] for f in c.risk_flags or []), c.decision_reason]
                       + [results.get(r['key'], '') for r in reqs]
                       + [answers.get(col['key'], '') for col in columns]])
        log(request, v.workspace, 'export', 'Candidate list exported', vacancy=v)
        resp = HttpResponse('\ufeff' + out.getvalue(), content_type='text/csv; charset=utf-8')
        safe = re.sub(r'[^\w-]+', '-', v.title).strip('-')[:60] or 'vacancy'
        resp['Content-Disposition'] = f'attachment; filename="{safe}-candidates.csv"'
        return resp
