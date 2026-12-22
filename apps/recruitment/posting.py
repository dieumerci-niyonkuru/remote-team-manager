"""A vacancy shown on the workspace's Job Postings page. Its Apply button
leads to the vacancy's own application page on RemoTeam, so applicants apply
on the platform and land straight in AI Candidate Screening.

A posting belongs to a vacancy when its apply link ends in the vacancy's
application-page token; nothing else ties them, so a posting made by hand on
the Job Postings page stays as it is.
"""
import re
from datetime import timedelta

from django.utils import timezone

from apps.hr.models import JobPosting

from .criteria import describe

JOB_TYPES = {t for t, _ in JobPosting.JOB_TYPE_CHOICES}
APPLY_TOKEN = re.compile(r'/apply/([\w-]{8,64})$')


def postings_of(v, token=None):
    return JobPosting.objects.filter(workspace_id=v.workspace_id, apply_url__endswith=f'/apply/{token or v.apply_token}')


def is_live(v):
    return v.status == 'open' and 'portal' in v.channels and not (v.deadline and v.deadline < timezone.localdate())


def posting_fields(v):
    version = v.approved()
    reqs = version.requirements if version else []
    lines = []
    for kind, title in (('mandatory', 'Required'), ('preferred', 'A plus')):
        items = [r for r in reqs if r['kind'] == kind]
        if items:
            lines += [f'{title}:'] + [f'• {r["name"]}: {describe(r)}' for r in items] + ['']
    fields = {
        'title': v.title[:200], 'department': (v.department or '')[:100],
        'job_type': v.employment_type if v.employment_type in JOB_TYPES else 'Full-time',
        'location': (v.location or 'Not given')[:100], 'description': v.description or '',
        'requirements': '\n'.join(lines).strip(),
        'skills': ', '.join(r['name'] for r in reqs if r['category'] == 'skill')[:500],
        'is_active': is_live(v),
    }
    if v.deadline:
        fields['deadline'] = v.deadline
    return fields


def create_posting(v, user, apply_url):
    fields = posting_fields(v)
    fields.setdefault('deadline', timezone.localdate() + timedelta(days=30))
    return JobPosting.objects.create(workspace_id=v.workspace_id, posted_by=user, apply_url=apply_url, **fields)


def sync_postings(v, old_token=None):
    """Brings the vacancy's postings up to date (and onto a new link after the
    old one was replaced). Returns how many there are."""
    postings = list(postings_of(v, old_token))
    fields = posting_fields(v)
    for p in postings:
        for name, value in fields.items():
            setattr(p, name, value)
        if old_token:
            p.apply_url = p.apply_url[:-len(old_token)] + v.apply_token
        p.save()
    return len(postings)


def vacancy_for_posting(posting):
    """The vacancy whose application page a posting links to, if any."""
    from .models import Vacancy
    m = APPLY_TOKEN.search(posting.apply_url or '')
    if not m:
        return None
    return Vacancy.objects.filter(workspace_id=posting.workspace_id, apply_token=m.group(1)).first()
