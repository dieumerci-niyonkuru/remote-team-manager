"""A vacancy's criteria and application form, as each organisation defines them.

HR edits a draft; nothing changes for candidates until an HR manager approves
it. Each approval freezes the requirements, thresholds and AI settings as a
numbered CriteriaVersion, with a list of what changed, so every assessment can
be traced to the exact rules it used.
"""
import re
import secrets

from .models import Requirement, Vacancy

LEVEL_LABEL = {'certificate': 'certificate', 'diploma': 'diploma', 'advanced_diploma': 'advanced diploma',
               'bachelor': "bachelor's degree", 'master': "master's degree", 'phd': 'doctorate'}
DOC_LABEL = {'cv': 'CV', 'degree': 'degree or diploma', 'transcript': 'transcript', 'certificate': 'certificate',
             'experience_letter': 'experience letter', 'id': 'identity document', 'other': 'document',
             'form': 'application form answers'}
CATEGORY_LABEL = dict(Requirement.CATEGORIES)
KIND_LABEL = {'mandatory': 'must-have', 'preferred': 'nice-to-have'}


def _words(raw, limit=15, size=80):
    if isinstance(raw, str):
        raw = raw.split(',')
    out = []
    for k in raw or []:
        k = str(k).strip()[:size]
        if k and k.lower() not in (o.lower() for o in out):
            out.append(k)
    return out[:limit]


def _number(raw, name, label, low, high):
    if raw in ('', None):
        return None
    try:
        value = round(float(raw), 1)
    except (TypeError, ValueError):
        raise ValueError(f'“{name}”: {label} must be a number.')
    if not low <= value <= high:
        raise ValueError(f'“{name}”: {label} must be from {low} to {high}.')
    return value


def clean_requirement(raw, index):
    if not isinstance(raw, dict):
        raise ValueError(f'Requirement {index + 1} is not in the right shape.')
    name = str(raw.get('name') or '').strip()[:120]
    if not name:
        raise ValueError(f'Requirement {index + 1} needs a name.')
    category = raw.get('category') or 'skill'
    if category not in CATEGORY_LABEL:
        raise ValueError(f'“{name}”: unknown category.')
    kind = raw.get('kind') or 'preferred'
    if kind not in KIND_LABEL:
        raise ValueError(f'“{name}”: must be a must-have or a nice-to-have.')
    try:
        weight = int(raw.get('weight') if raw.get('weight') is not None else 10)
    except (TypeError, ValueError):
        raise ValueError(f'“{name}”: the weight must be a number.')
    if not 0 <= weight <= 100:
        raise ValueError(f'“{name}”: the weight must be from 0 to 100.')
    min_level = raw.get('min_level') or ''
    if min_level and min_level not in LEVEL_LABEL:
        raise ValueError(f'“{name}”: unknown education level.')
    document_type = raw.get('document_type') or ''
    if document_type and document_type not in dict(Requirement.DOCUMENTS):
        raise ValueError(f'“{name}”: unknown document type.')
    if category == 'document' and not document_type:
        raise ValueError(f'“{name}”: choose which document is required.')
    min_years = _number(raw.get('min_years'), name, 'minimum years', 0, 50)
    if category == 'experience' and min_years is None:
        min_years = 0
    key = str(raw.get('key') or '').strip()
    if not re.fullmatch(r'[\w-]{4,12}', key):
        key = secrets.token_hex(4)
    return {'key': key, 'name': name, 'category': category, 'kind': kind, 'weight': weight,
            'keywords': _words(raw.get('keywords')), 'equivalents': _words(raw.get('equivalents'), 10, 120),
            'min_years': min_years, 'min_level': min_level if category == 'education' else '',
            'document_type': document_type if category == 'document' else '',
            'pass_mark': _number(raw.get('pass_mark'), name, 'the pass mark', 0, 1000) if category in Requirement.RECORDED else None,
            'details': str(raw.get('details') or '').strip()[:300]}


def requirement_dict(r):
    return {'key': r.key, 'name': r.name, 'category': r.category, 'kind': r.kind, 'weight': r.weight,
            'keywords': list(r.keywords or []), 'equivalents': list(r.equivalents or []),
            'min_years': float(r.min_years) if r.min_years is not None else None, 'min_level': r.min_level,
            'document_type': r.document_type, 'pass_mark': float(r.pass_mark) if r.pass_mark is not None else None,
            'details': r.details}


def clean_ai_settings(raw, current=None):
    out = dict(current or {'read_scans': True, 'summaries': True, 'guidance': ''})
    if not isinstance(raw, dict):
        raise ValueError('AI settings must be an object.')
    for flag in ('read_scans', 'summaries'):
        if flag in raw:
            out[flag] = bool(raw[flag])
    if 'guidance' in raw:
        out['guidance'] = str(raw.get('guidance') or '').strip()[:1000]
    return out


def draft(v):
    """The criteria as HR is editing them now."""
    return ([requirement_dict(r) for r in v.requirements.all()],
            {'shortlist_at': v.shortlist_at, 'review_at': v.review_at,
             'ai': clean_ai_settings(v.ai_settings or {}, None)})


def has_draft_changes(v):
    current = v.approved()
    reqs, settings = draft(v)
    if not current:
        return bool(reqs)
    return reqs != current.requirements or settings != current.settings


def describe(req):
    """The employer's condition for one requirement, in plain words."""
    cat, kws, eq = req['category'], req.get('keywords') or [], req.get('equivalents') or []
    either = lambda items: ', '.join(items[:-1]) + (' or ' if len(items) > 1 else '') + items[-1]  # noqa: E731
    if cat == 'education':
        text = f'A {LEVEL_LABEL[req["min_level"]]} or higher' if req.get('min_level') else 'A qualification'
        if kws:
            text += f' in {either(kws)}'
        if eq:
            text += f'. Also accepted: {", ".join(eq)}'
    elif cat == 'experience':
        years = req.get('min_years') or 0
        text = f'At least {years:g} year{"s" if years != 1 else ""} of experience' if years else 'Work experience'
        if kws:
            text += f' in {either(kws)}'
    elif cat == 'document':
        text = f'A {DOC_LABEL.get(req.get("document_type") or "cv", "document")} is provided'
    elif cat in Requirement.RECORDED:
        what = 'Interview' if cat == 'interview' else 'Assessment'
        mark = req.get('pass_mark')
        text = f'{what} passed' + (f' with at least {mark:g}' if mark is not None else '') + ', recorded by the hiring team'
    else:
        text = f'The documents show {either([req["name"]] + kws)}'
        if eq:
            text += f'. Also accepted: {", ".join(eq)}'
    if req.get('details'):
        text += f'. {req["details"]}'
    return text + ('' if text.endswith('.') else '.')


def changes_between(old, new):
    """What changed between two criteria snapshots, as short sentences."""
    if old is None:
        reqs, _ = new
        return [f'First version: {sum(1 for r in reqs if r["kind"] == "mandatory")} must-haves, '
                f'{sum(1 for r in reqs if r["kind"] == "preferred")} nice-to-haves.']
    (old_reqs, old_set), (new_reqs, new_set) = old, new
    before = {r['key']: r for r in old_reqs}
    after = {r['key']: r for r in new_reqs}
    out = []
    for key, r in after.items():
        if key not in before:
            out.append(f'Added “{r["name"]}” ({KIND_LABEL[r["kind"]]}, weight {r["weight"]}).')
    for key, r in before.items():
        if key not in after:
            out.append(f'Removed “{r["name"]}”.')
    labels = {'name': 'name', 'kind': 'type', 'weight': 'weight', 'keywords': 'words to look for',
              'equivalents': 'accepted equivalents', 'min_years': 'minimum years', 'min_level': 'minimum level',
              'document_type': 'document', 'pass_mark': 'pass mark', 'details': 'details', 'category': 'category'}
    for key, r in after.items():
        if key in before:
            diff = []
            for field, label in labels.items():
                a, b = before[key].get(field), r.get(field)
                if a != b:
                    if field == 'kind':
                        diff.append(f'{KIND_LABEL[a]} → {KIND_LABEL[b]}')
                    elif isinstance(a, (int, float, str)) and isinstance(b, (int, float, str)) and len(str(a)) + len(str(b)) < 40:
                        diff.append(f'{label} {a or "none"} → {b or "none"}')
                    else:
                        diff.append(f'{label} changed')
            if diff:
                out.append(f'“{r["name"]}”: {"; ".join(diff)}.')
    if [r['key'] for r in old_reqs if r['key'] in after] != [r['key'] for r in new_reqs if r['key'] in before]:
        out.append('Requirements reordered.')
    for field, label in (('shortlist_at', 'Strong-match threshold'), ('review_at', 'Possible-match threshold')):
        if old_set.get(field) != new_set.get(field):
            out.append(f'{label} {old_set.get(field)} → {new_set.get(field)}.')
    oa, na = old_set.get('ai') or {}, new_set.get('ai') or {}
    if oa.get('read_scans') != na.get('read_scans'):
        out.append('AI reading of scanned documents turned ' + ('on.' if na.get('read_scans') else 'off.'))
    if oa.get('summaries') != na.get('summaries'):
        out.append('AI explanations turned ' + ('on.' if na.get('summaries') else 'off.'))
    if (oa.get('guidance') or '') != (na.get('guidance') or ''):
        out.append('Instructions for the AI changed.')
    return out


# ─── The application form ──────────────────────────────────────────────────

FIELD_TYPES = {
    'short_text': 'Short answer', 'long_text': 'Paragraph', 'number': 'Number', 'date': 'Date',
    'dropdown': 'Dropdown', 'checkboxes': 'Checkboxes', 'yes_no': 'Yes or no', 'link': 'Link', 'file': 'Document upload',
}
CHOICE_TYPES = {'dropdown', 'checkboxes', 'yes_no'}
RESERVED = {'name', 'email', 'phone', 'website', 'other_documents'}
# Applicants may add more documents than the form asks for (a folder of
# certificates, transcripts…); they are kept as this answer.
OTHER_DOCUMENTS = {'key': 'other_documents', 'label': 'Other documents', 'type': 'file'}


def field_options(f):
    return ['Yes', 'No'] if f['type'] == 'yes_no' else f.get('options') or []


def clean_form(raw):
    if not isinstance(raw, list):
        raise ValueError('Send the form as a list of questions.')
    if len(raw) > 30:
        raise ValueError('A form can have up to 30 questions.')
    fields, keys = [], set()
    for i, f in enumerate(raw):
        if not isinstance(f, dict):
            raise ValueError(f'Question {i + 1} is not in the right shape.')
        label = str(f.get('label') or '').strip()[:200]
        if not label:
            raise ValueError(f'Question {i + 1} needs a question.')
        ftype = f.get('type') or 'short_text'
        if ftype not in FIELD_TYPES:
            raise ValueError(f'“{label}”: unknown kind of answer.')
        key = re.sub(r'[^a-z0-9_]+', '_', str(f.get('key') or label).lower()).strip('_')[:40] or f'q{i + 1}'
        while key in keys or key in RESERVED:
            key = f'{key[:36]}_{i + 1}'
        keys.add(key)
        options = []
        if ftype in ('dropdown', 'checkboxes'):
            options = _words(f.get('options'), 30, 120)
            if len(options) < 2:
                raise ValueError(f'“{label}”: give at least two choices.')
        doc_type = ''
        if ftype == 'file':
            doc_type = f.get('doc_type') or 'other'
            if doc_type not in dict(Requirement.DOCUMENTS):
                raise ValueError(f'“{label}”: unknown document type.')
        show_if = f.get('show_if')
        if show_if:
            parent = next((p for p in fields if p['key'] == show_if.get('field')), None)
            if not parent or parent['type'] not in CHOICE_TYPES:
                raise ValueError(f'“{label}”: it can only depend on an earlier dropdown, checkbox or yes/no question.')
            if show_if.get('value') not in field_options(parent):
                raise ValueError(f'“{label}”: choose which answer to “{parent["label"]}” shows it.')
            show_if = {'field': parent['key'], 'value': show_if['value']}
        fields.append({'key': key, 'label': label, 'type': ftype, 'required': bool(f.get('required')),
                       'help': str(f.get('help') or '').strip()[:300], 'options': options, 'doc_type': doc_type,
                       'show_if': show_if or None})
    return fields


def visible(field, answers):
    rule = field.get('show_if')
    if not rule:
        return True
    given = answers.get(rule['field'])
    return rule['value'] in given if isinstance(given, list) else given == rule['value']


URL = re.compile(r'^https?://[^\s/$.?#].[^\s]*$', re.I)


def clean_answers(form, raw_answers, files):
    """Checks an application against the form. Returns (answers, file fields)
    or raises ValueError with a message for the applicant."""
    answers, out, uploads = {}, [], []
    for f in form:
        value = raw_answers.get(f['key'])
        if not visible(f, answers):
            continue
        if f['type'] == 'file':
            upload = files.get(f['key'])
            if not upload:
                if f['required']:
                    raise ValueError(f'Attach “{f["label"]}”.')
                continue
            uploads.append((f, upload))
            out.append({'key': f['key'], 'label': f['label'], 'value': upload.name[:255], 'type': 'file'})
            continue
        if f['type'] == 'checkboxes':
            value = [v for v in (value if isinstance(value, list) else [value] if value else []) if v in f['options']]
            if f['required'] and not value:
                raise ValueError(f'Choose at least one answer for “{f["label"]}”.')
        else:
            value = str(value if value is not None else '').strip()[:5000 if f['type'] == 'long_text' else 300]
            if not value:
                if f['required']:
                    raise ValueError(f'Answer “{f["label"]}”.')
                answers[f['key']] = ''
                continue
            if f['type'] in ('dropdown', 'yes_no') and value not in field_options(f):
                raise ValueError(f'Choose one of the answers for “{f["label"]}”.')
            if f['type'] == 'number':
                try:
                    float(value)
                except ValueError:
                    raise ValueError(f'“{f["label"]}” must be a number.')
            if f['type'] == 'date' and not re.fullmatch(r'\d{4}-\d{2}-\d{2}', value):
                raise ValueError(f'“{f["label"]}” must be a date.')
            if f['type'] == 'link' and not URL.match(value):
                raise ValueError(f'“{f["label"]}” must be a web link starting with https://')
        answers[f['key']] = value
        out.append({'key': f['key'], 'label': f['label'], 'value': ', '.join(value) if isinstance(value, list) else value})
    return out, uploads


def answers_text(answers):
    """The written answers, for reading against the criteria (attached files are read on their own)."""
    return '\n'.join(f'{a["label"]}: {a["value"]}' for a in answers if a.get('value') and a.get('type') != 'file')


def response_table(form, candidates):
    """Every answer of every applicant, one column per question, like a form's
    responses sheet. Answers are matched to the form's questions by key, then
    by question; answers from sheets or the API with no matching question get
    a column of their own. Returns (columns, [{column key: answer}] per candidate)."""
    columns = [{'key': f['key'], 'label': f['label'], 'type': f['type'], 'options': field_options(f)} for f in form]
    keys = {f['key'] for f in form}
    by_label = {f['label'].strip().lower(): f['key'] for f in form}
    extra, rows = {}, []
    for c in candidates:
        row = {}
        for a in c.answers or []:
            if not isinstance(a, dict):
                continue
            label = str(a.get('label') or '').strip()
            key = a.get('key') if a.get('key') in keys else by_label.get(label.lower())
            if not key:
                if a.get('key') == OTHER_DOCUMENTS['key']:
                    key = OTHER_DOCUMENTS['key']
                    extra.setdefault(key, dict(OTHER_DOCUMENTS, options=[]))
                elif label:
                    key = 'x_' + re.sub(r'[^a-z0-9]+', '_', label.lower()).strip('_')[:60]
                    extra.setdefault(key, {'key': key, 'label': label, 'type': a.get('type') or 'short_text', 'options': []})
                else:
                    continue
            row[key] = str(a.get('value') or '')
        rows.append(row)
    if OTHER_DOCUMENTS['key'] in extra:  # always last, after the questions
        extra[OTHER_DOCUMENTS['key']] = extra.pop(OTHER_DOCUMENTS['key'])
    return columns + list(extra.values()), rows


def answer_counts(column, values):
    """How many applicants picked each choice of a choice question."""
    counts = {o: 0 for o in column['options']}
    for value in values:
        picked = [p.strip() for p in value.split(', ')] if column['type'] == 'checkboxes' else [value]
        for p in picked:
            if p in counts:
                counts[p] += 1
    return [{'option': o, 'count': n} for o, n in counts.items()]


def clean_channels(v, data):
    if 'channels' in data:
        raw = data.get('channels')
        if not isinstance(raw, list) or any(c not in dict(Vacancy.CHANNELS) for c in raw):
            raise ValueError('Unknown application channel.')
        v.channels = [c for c, _ in Vacancy.CHANNELS if c in raw]
    if 'external_url' in data:
        url = str(data.get('external_url') or '').strip()
        if url and not re.match(r'^https://\S+$', url):
            raise ValueError('The external application link must start with https://')
        v.external_url = url[:500]
    if 'google_form_url' in data:
        url = str(data.get('google_form_url') or '').strip()
        if url and not re.match(r'^https://(docs\.google\.com/forms/|forms\.gle/)\S+$', url):
            raise ValueError('Paste the link Google Forms gives you under Send (docs.google.com/forms/… or forms.gle/…).')
        v.google_form_url = url[:500]
    if 'external' in v.channels and not v.external_url:
        raise ValueError('Add the external application link, or turn that channel off.')
    if 'google_form' in v.channels and not v.google_form_url:
        raise ValueError('Add the Google Form link, or turn that channel off.')
