"""Checking a candidate against a vacancy's requirements, with evidence.

The assessment is plain rules, so anyone can reproduce it from the
requirements and the documents: each requirement is met, partly met or not
shown, with the document and the words that show it. Must-haves are reported
on their own and never hidden inside the score. The score says how well the
documents match the stated requirements; it does not predict how well
someone will do the job.
"""
import re
from datetime import datetime

from django.utils import timezone

from .criteria import DOC_LABEL, LEVEL_LABEL, describe
from .extract import LEVELS, snippet
from .models import Requirement

CREDIT = {'meets': 1.0, 'partial': 0.5, 'missing': 0.0}
FINAL_STAGES = {'rejected', 'selected', 'hired'}


def find_terms(docs, terms):
    """First place any of the terms appears, as {document_id, document, snippet}."""
    for term in terms:
        term = term.strip()
        if not term:
            continue
        pattern = re.compile(r'(?<![\w])' + re.escape(term) + r'(?![\w])', re.I)
        for d in docs:
            m = pattern.search(d.text or '')
            if m:
                return {'document_id': d.id, 'document': d.original_name, 'snippet': snippet(d.text, m.start(), m.end()),
                        'term': term}
    return None


def candidate_value(candidate, key):
    """HR's correction wins over what the documents say."""
    if key in (candidate.corrections or {}):
        return candidate.corrections[key]
    return (candidate.claims or {}).get(key)


def _either(items):
    items = [i for i in items if i]
    return ', '.join(items[:-1]) + (' or ' if len(items) > 1 else '') + (items[-1] if items else '')


def rule_check(req, candidate, docs):
    """(status, note, evidence, missing) from the documents alone."""
    cat, kws, eq = req['category'], req.get('keywords') or [], req.get('equivalents') or []
    if cat in Requirement.RECORDED:
        what = 'interview' if cat == 'interview' else 'assessment'
        return 'awaiting', f'Waiting for the hiring team to record the {what} result.', [], 'The result has not been recorded yet.'
    if cat == 'education':
        level = candidate_value(candidate, 'highest_level')
        ev = (candidate.claims or {}).get('level_evidence')
        field = find_terms(docs, kws) if kws else None
        corrected = ' (Level as corrected by HR.)' if 'highest_level' in (candidate.corrections or {}) else ''
        if ev and ev.get('recognised') and not corrected:
            corrected = f' Recognised as: {ev["recognised"]}.'
        need = req.get('min_level')
        wanted = (f'a {LEVEL_LABEL[need]}' if need else 'a qualification') + (f' in {_either(kws)}' if kws else '')
        if level and (not need or LEVELS.index(level) >= LEVELS.index(need)):
            if kws and not field:
                return ('partial', f'A {LEVEL_LABEL[level]} is shown, but not in the field asked for ({", ".join(kws[:4])}).{corrected}',
                        [e for e in (ev,) if e], f'Proof that the qualification is in {_either(kws)}.')
            return ('meets', f'A {LEVEL_LABEL[level]} is shown' + (f' in {field["term"]}.' if field else '.') + corrected,
                    [e for e in (ev, field) if e], '')
        alt = find_terms(docs, eq) if eq else None
        if alt:
            return 'meets', f'Accepted equivalent “{alt["term"]}” appears in {alt["document"]}.', [alt], ''
        if not level:
            return 'missing', 'No qualification level found in the documents.', [], f'Proof of {wanted}.'
        status = 'partial' if req['kind'] == 'preferred' else 'missing'
        return (status, f'Highest level found is a {LEVEL_LABEL[level]}; this asks for a {LEVEL_LABEL[need]}.{corrected}',
                [e for e in (ev, field) if e], f'Proof of {wanted}' + (' or an accepted equivalent.' if eq else '.'))
    if cat == 'experience':
        years = candidate_value(candidate, 'years_experience')
        ev = (candidate.claims or {}).get('years_evidence')
        need = float(req.get('min_years') or 0)
        field = find_terms(docs, kws) if kws else None
        evidence = [e for e in (ev, field) if e]
        if years is None:
            return 'missing', 'No length of work experience found in the documents.', evidence, \
                'Dates or length of work experience' + (f' (at least {need:g} years).' if need else '.')
        years = float(years)
        shown = f'{years:g} year{"s" if years != 1 else ""}'
        note = f'About {shown} of experience shown' + (f'; this asks for {need:g}.' if need else '.')
        if 'years_experience' in (candidate.corrections or {}):
            note += ' (Years as corrected by HR.)'
        if years >= need:
            if kws and not field:
                return 'partial', note + f' No experience in {", ".join(kws[:3])} is mentioned.', evidence, \
                    f'Experience in {_either(kws)}.'
            return 'meets', note, evidence, ''
        return ('partial' if years > 0 else 'missing'), note, evidence, f'{need - years:g} more year{"s" if need - years != 1 else ""} of experience.'
    if cat == 'document':
        wanted = req.get('document_type') or 'cv'
        doc = next((d for d in docs if d.doc_type == wanted), None)
        if doc:
            return ('meets', f'{DOC_LABEL.get(wanted, wanted).capitalize()} provided: {doc.original_name}.',
                    [{'document_id': doc.id, 'document': doc.original_name, 'snippet': ''}], '')
        return 'missing', f'No {DOC_LABEL.get(wanted, wanted)} was found among the documents.', [], f'The {DOC_LABEL.get(wanted, wanted)}.'
    terms = [req['name']] + kws + eq
    hit = find_terms(docs, terms)
    if hit:
        return 'meets', f'“{hit["term"]}” appears in {hit["document"]}.', [hit], ''
    return 'missing', f'None of these appear in the documents: {", ".join(terms[:5])}.', [], f'Any mention of {_either(terms[:5])}.'


def _distinct(evidence):
    """Drops evidence that repeats a quote already shown from the same document."""
    out = []
    for e in evidence:
        if any(p.get('document_id') == e.get('document_id') and e.get('term') and e['term'].lower() in (p.get('snippet') or '').lower()
               for p in out):
            continue
        out.append(e)
    return out


def evaluate_one(req, candidate, docs, review=None):
    status, note, evidence, missing = rule_check(req, candidate, docs)
    evidence = _distinct(evidence)
    result = {'key': req['key'], 'name': req['name'], 'category': req['category'], 'kind': req['kind'],
              'weight': req['weight'], 'condition': describe(req), 'rule_status': status, 'status': status,
              'note': note, 'evidence': evidence, 'missing': missing, 'reviewed': False}
    if review and review.get('status') in CREDIT:
        result['status'], result['reviewed'] = review['status'], True
        if req['category'] in Requirement.RECORDED:
            score = review.get('score')
            result['note'] = 'Result recorded by the hiring team' + (f': score {score:g}.' if score is not None else '.')
        if review['status'] == 'meets':
            result['missing'] = ''
        elif status == 'meets' or not result['missing']:
            result['missing'] = 'The hiring team found this not fully met; see their comment.'
    return result


def assess(candidate, vacancy, docs):
    """Checks the candidate against the vacancy's approved criteria: the score,
    band and must-have result, plus possible problems for HR to look at.
    Nothing here moves a candidate between stages or rejects anyone."""
    candidate.risk_flags = risk_flags(candidate, docs)
    version = vacancy.approved()
    if not version or not version.requirements:
        candidate.assessment, candidate.score, candidate.band, candidate.meets_mandatory = [], None, 'not_assessed', None
        candidate.criteria_version = version.number if version else None
        return candidate
    rules = version.settings or {}
    reviews = candidate.reviews or {}
    readable = [d for d in docs if d.text]
    results = [evaluate_one(r, candidate, docs if r['category'] == 'document' else readable, reviews.get(r['key']))
               for r in version.requirements]
    counted = [r for r in results if r['status'] in CREDIT]
    total = sum(r['weight'] for r in counted)
    score = round(sum(r['weight'] * CREDIT[r['status']] for r in counted) / total * 100) if total else None
    mandatory = [r for r in results if r['kind'] == 'mandatory']
    failing = any(r['status'] in ('missing', 'partial') for r in mandatory)
    waiting = any(r['status'] == 'awaiting' for r in mandatory)
    meets = False if failing else (None if waiting else True)
    if failing:
        band = 'missing_mandatory'
    elif score is None:
        band = 'not_assessed'
    elif score >= rules.get('shortlist_at', 80):
        band = 'strong'
    elif score >= rules.get('review_at', 60):
        band = 'possible'
    else:
        band = 'weak'
    for r in results:
        r['needs_review'] = r['status'] != 'meets' or (not r['evidence'] and not r['reviewed'])
    candidate.assessment, candidate.score, candidate.band = results, score, band
    candidate.meets_mandatory = meets
    candidate.criteria_version = version.number
    candidate.assessed_at = timezone.now()
    entry = {'version': version.number, 'score': score, 'band': band, 'meets_mandatory': meets}
    history = list(candidate.assessment_history or [])
    if not history or {k: history[-1].get(k) for k in entry} != entry:
        history.append(dict(entry, at=candidate.assessed_at.isoformat()))
    candidate.assessment_history = history[-30:]
    return candidate


# ─── Things for HR to look at ─────────────────────────────────────────────

EDITORS = re.compile(r'photoshop|illustrator|gimp|paint|canva|ilovepdf|smallpdf|sejda|pdf.?editor|pdfescape|'
                     r'foxit phantom|nitro|inkscape|affinity', re.I)
KEY_DOCS = {'degree', 'transcript', 'certificate', 'experience_letter'}


def _pdf_date(value):
    m = re.search(r'(\d{4})(\d{2})(\d{2})', value or '')
    if not m:
        return None
    try:
        return datetime(int(m.group(1)), int(m.group(2)), int(m.group(3)))
    except ValueError:
        return None


def risk_flags(candidate, docs):
    """Signs worth a closer look. None of them proves anything on its own;
    only a recorded verification result says whether a document is genuine."""
    from .models import Candidate, CandidateDocument

    flags = []
    name = candidate_value(candidate, 'name') or candidate.name
    tokens = [t.lower() for t in re.findall(r"[A-Za-zÀ-ÿ'-]{3,}", name or '') if t.lower() not in ('candidate',)]
    for d in docs:
        label = DOC_LABEL.get(d.doc_type, 'document')
        if d.status in ('unreadable', 'unsupported') and d.doc_type in KEY_DOCS | {'cv'}:
            flags.append({'code': 'unreadable', 'document_id': d.id,
                          'message': f'{d.original_name} could not be read, so it was not checked. Look at it yourself.'})
        if d.doc_type in KEY_DOCS and d.text and len(tokens) >= 2:
            low = d.text.lower()
            if not any(t in low for t in tokens):
                flags.append({'code': 'name_mismatch', 'document_id': d.id,
                              'message': f'The {label} {d.original_name} does not mention {name}. Check that it belongs to this candidate.'})
        meta = d.metadata or {}
        tool = f'{meta.get("producer", "")} {meta.get("creator", "")}'
        if d.doc_type in KEY_DOCS and EDITORS.search(tool):
            flags.append({'code': 'edited', 'document_id': d.id,
                          'message': f'{d.original_name} was last saved with an editing tool ({tool.strip()[:60]}). '
                                     'This is common and not proof of anything, but worth verifying.'})
        created, modified = _pdf_date(meta.get('created')), _pdf_date(meta.get('modified'))
        if d.doc_type in KEY_DOCS and created and modified and (modified - created).days > 30:
            flags.append({'code': 'modified_later', 'document_id': d.id,
                          'message': f'{d.original_name} was changed {(modified - created).days} days after it was made.'})
        if d.sha256:
            twin = (CandidateDocument.objects.filter(workspace_id=candidate.workspace_id, sha256=d.sha256,
                                                     candidate__vacancy_id=candidate.vacancy_id)
                    .exclude(candidate_id=candidate.id).select_related('candidate').first())
            if twin:
                flags.append({'code': 'duplicate_file', 'document_id': d.id,
                              'message': f'{d.original_name} is the exact same file as {twin.original_name} from {twin.candidate.name}.'})
        for m in re.finditer(r'\b(?:graduat\w*|awarded|conferred)\D{0,40}((?:19|20)\d{2})', d.text or '', re.I):
            if int(m.group(1)) > timezone.now().year:
                flags.append({'code': 'future_date', 'document_id': d.id,
                              'message': f'{d.original_name} gives a graduation year in the future ({m.group(1)}).'})
                break
    email = candidate_value(candidate, 'email') or candidate.email
    if email and candidate.pk:
        twin = (Candidate.objects.filter(vacancy_id=candidate.vacancy_id, email__iexact=email)
                .exclude(pk=candidate.pk).first())
        if twin:
            flags.append({'code': 'duplicate_candidate', 'document_id': None,
                          'message': f'Same email as {twin.name}: possibly the same person applying twice.'})
    return flags
