"""Reading what candidates send: safe storage, ZIP handling, grouping files
into candidates, text extraction, document types and the claims a CV makes.

Uploaded files are only ever read as data: never executed, never served from
the public media folder, never unpacked by their own path names.
"""
import hashlib
import html
import logging
import os
import re
import uuid
import zipfile
from collections import OrderedDict

from django.conf import settings

logger = logging.getLogger(__name__)

MAX_FILE = 25 * 1024 * 1024          # one document
MAX_TOTAL = 1024 * 1024 * 1024       # one upload, unpacked
MAX_FILES = 3000
MAX_TEXT = 100_000
AI_SCAN_MAX = 8 * 1024 * 1024

ALLOWED = {'.pdf', '.docx', '.doc', '.odt', '.rtf', '.txt', '.csv', '.xlsx', '.png', '.jpg', '.jpeg', '.webp'}
IMAGES = {'.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp'}
SKIP_NAMES = {'.ds_store', 'thumbs.db', 'desktop.ini'}


class UploadProblem(Exception):
    pass


def private_root():
    return str(getattr(settings, 'PRIVATE_MEDIA_ROOT', os.path.join(settings.BASE_DIR, 'private_media')))


def private_path(stored):
    return os.path.join(private_root(), stored)


def clean_path(path):
    """A safe relative path, or None for anything absolute or climbing out."""
    path = (path or '').replace('\\', '/')
    if path.startswith('/') or re.match(r'^[A-Za-z]:', path):
        return None
    parts = [p for p in path.split('/') if p not in ('', '.')]
    if not parts or any(p == '..' for p in parts):
        return None
    return '/'.join(parts)


def skip_entry(path):
    parts = path.split('/')
    name = parts[-1]
    return (any(p.startswith('__MACOSX') for p in parts) or name.lower() in SKIP_NAMES
            or name.startswith('~$') or any(p.startswith('.') for p in parts))


class Store:
    """Writes one upload's files into private storage, enforcing the limits."""

    def __init__(self, workspace_id, job_id):
        self.dir = f'recruitment/{workspace_id}/{job_id}'
        os.makedirs(private_path(self.dir), exist_ok=True)
        self.files, self.problems, self.total = [], [], 0

    def _problem(self, path, reason):
        self.problems.append({'path': path, 'reason': reason})

    def add_stream(self, path, stream):
        path = clean_path(path)
        if not path:
            self._problem('(unnamed)', 'The file name points outside the upload, so it was skipped.')
            return
        if skip_entry(path):
            return
        ext = os.path.splitext(path)[1].lower()
        if ext == '.zip':
            self._problem(path, 'A ZIP inside a ZIP: unzip it first, then upload its contents.')
            return
        if ext not in ALLOWED:
            self._problem(path, f'“{ext or "no extension"}” files are not accepted. Use PDF, Word, text, Excel, CSV or images.')
            return
        if len(self.files) >= MAX_FILES:
            raise UploadProblem(f'An upload can hold up to {MAX_FILES} files. Split it into smaller uploads.')
        stored = f'{self.dir}/{uuid.uuid4().hex}{ext}'
        digest, size = hashlib.sha256(), 0
        with open(private_path(stored), 'wb') as out:
            while True:
                chunk = stream.read(1024 * 1024)
                if not chunk:
                    break
                size += len(chunk)
                if size > MAX_FILE:
                    out.close()
                    os.remove(private_path(stored))
                    self._problem(path, 'Larger than 25 MB, so it was skipped.')
                    return
                self.total += len(chunk)
                if self.total > MAX_TOTAL:
                    out.close()
                    os.remove(private_path(stored))
                    raise UploadProblem('The upload is larger than 1 GB once unpacked. Split it into smaller uploads.')
                digest.update(chunk)
                out.write(chunk)
        self.files.append({'id': len(self.files) + 1, 'path': path, 'name': path.split('/')[-1], 'size': size,
                           'ext': ext, 'sha256': digest.hexdigest(), 'stored': stored})

    def add_zip(self, name, fileobj):
        try:
            archive = zipfile.ZipFile(fileobj)
        except zipfile.BadZipFile:
            self._problem(name, 'This ZIP file is damaged or not really a ZIP.')
            return
        with archive:
            for info in archive.infolist():
                if info.is_dir():
                    continue
                if info.flag_bits & 0x1:
                    self._problem(info.filename, 'Password-protected files cannot be read.')
                    continue
                if info.file_size > MAX_FILE:
                    self._problem(info.filename, 'Larger than 25 MB, so it was skipped.')
                    continue
                # A file that unpacks to far more than it takes up is how ZIP bombs work.
                if info.compress_size and info.file_size > 5 * 1024 * 1024 and info.file_size / info.compress_size > 200:
                    self._problem(info.filename, 'Unpacks to an unusually large size, so it was skipped for safety.')
                    continue
                with archive.open(info) as stream:
                    self.add_stream(info.filename, stream)


DOC_WORDS = r'(cv|resume|résumé|curriculum|vitae|degree|diploma|transcripts?|certificates?|certs?|letter|experience|' \
            r'employment|reference|recommendation|id|passport|national|copy|scan|final|updated|new|\d+)'


def humanize(text):
    text = re.sub(r'[_\-.]+', ' ', text or '').strip()
    text = re.sub(r'\s+', ' ', text)
    if text and (text.islower() or text.isupper()):
        text = text.title()
    return text[:200] or 'Candidate'


def person_key(stem):
    words = [w for w in re.split(r'[_\-.\s]+', stem.lower()) if w and not re.fullmatch(DOC_WORDS, w)]
    return ' '.join(words)


def group_files(files):
    """Group files into candidates: one folder per candidate, or files named
    after the same person. HR checks and corrects this before anything runs."""
    paths = [f['path'] for f in files]
    tops = {p.split('/')[0] for p in paths}
    deep = [p for p in paths if p.count('/') >= 2]
    wrapper = None
    if len(tops) == 1 and all('/' in p for p in paths) and deep:
        wrapper = tops.pop() + '/'
    groups = OrderedDict()
    for f in files:
        p = f['path'][len(wrapper):] if wrapper and f['path'].startswith(wrapper) else f['path']
        parts = p.split('/')
        if len(parts) >= 2:
            key, name = 'folder:' + parts[0], humanize(parts[0])
        elif f['ext'] in ('.csv', '.xlsx'):
            key, name = 'list', 'Applicant list'
        else:
            stem = os.path.splitext(parts[0])[0]
            who = person_key(stem)
            key, name = ('person:' + who, humanize(who)) if who else ('file:' + stem, humanize(stem))
        groups.setdefault(key, {'key': key, 'name': name, 'files': [], 'skip': key == 'list'})['files'].append(f['id'])
    return list(groups.values())


# ─── Reading documents ────────────────────────────────────────────────────

SCAN_PROMPT = ('Copy out all the text in this document, line by line, exactly as written. Do not add, '
               'summarise or correct anything. If you cannot read it, reply only with the word UNREADABLE.')


def _pdf(path):
    from pypdf import PdfReader
    reader = PdfReader(path)
    if reader.is_encrypted:
        try:
            reader.decrypt('')
        except Exception:
            return '', {}, 'Password-protected PDF.'
    texts = []
    for page in reader.pages[:40]:
        try:
            texts.append(page.extract_text() or '')
        except Exception:
            texts.append('')
    meta = {}
    try:
        info = reader.metadata or {}
        for key, name in (('/Producer', 'producer'), ('/Creator', 'creator'),
                          ('/CreationDate', 'created'), ('/ModDate', 'modified')):
            if info.get(key):
                meta[name] = str(info.get(key))[:120]
        meta['pages'] = len(reader.pages)
    except Exception:
        pass
    return '\n'.join(texts), meta, ''


def _docx(path):
    with zipfile.ZipFile(path) as z:
        xml = z.read('word/document.xml').decode('utf-8', 'ignore')
    xml = re.sub(r'</w:p>', '\n', xml)
    xml = re.sub(r'<w:tab/>', '\t', xml)
    return html.unescape(re.sub(r'<[^>]+>', '', xml))


def _text(path):
    raw = open(path, 'rb').read()
    for enc in ('utf-8', 'latin-1'):
        try:
            return raw.decode(enc)
        except UnicodeDecodeError:
            continue
    return ''


def _xlsx(path):
    from openpyxl import load_workbook
    wb = load_workbook(path, read_only=True, data_only=True)
    rows = []
    for row in wb.worksheets[0].iter_rows(values_only=True):
        if len(rows) >= 2000:
            break
        rows.append('\t'.join('' if v is None else str(v) for v in row))
    wb.close()
    return '\n'.join(rows)


def _ai_scan(path, mime, allow_ai=True):
    if not allow_ai:
        return '', 'Scanned or picture document: AI reading of scans is turned off for this vacancy. Check it by eye.'
    if not settings.GEMINI_API_KEY:
        return '', 'Scanned or picture document: it has no text, and AI reading is not set up on this server. Check it by eye.'
    if os.path.getsize(path) > AI_SCAN_MAX:
        return '', 'Scanned document larger than 8 MB: too large for AI reading. Check it by eye.'
    try:
        from apps.ai.views import call_gemini
        text = call_gemini(SCAN_PROMPT, '', files=[(mime, open(path, 'rb').read())]).strip()
    except Exception:
        logger.exception('AI reading of a scanned document failed')
        return '', 'AI could not read this scan just now. Try reading it again later.'
    if not text or text.upper().startswith('UNREADABLE'):
        return '', 'AI could not make out the text in this scan. Check it by eye.'
    return text, ''


def read_document(stored, ext, allow_ai=True):
    """(status, text, source, metadata, note) for one stored file."""
    path = private_path(stored)
    meta, note = {}, ''
    try:
        if ext == '.pdf':
            text, meta, note = _pdf(path)
            if note:
                return 'unreadable', '', '', meta, note
            if len(text.strip()) >= 40:
                return 'read', text[:MAX_TEXT], 'pdf', meta, ''
            text, note = _ai_scan(path, 'application/pdf', allow_ai)
            return ('read', text[:MAX_TEXT], 'ai_scan', meta, '') if text else ('unreadable', '', '', meta, note)
        if ext == '.docx':
            return 'read', _docx(path)[:MAX_TEXT], 'docx', meta, ''
        if ext in ('.txt', '.csv'):
            return 'read', _text(path)[:MAX_TEXT], 'text', meta, ''
        if ext == '.xlsx':
            return 'read', _xlsx(path)[:MAX_TEXT], 'sheet', meta, ''
        if ext in IMAGES:
            text, note = _ai_scan(path, IMAGES[ext], allow_ai)
            return ('read', text[:MAX_TEXT], 'ai_scan', meta, '') if text else ('unreadable', '', '', meta, note)
        return 'unsupported', '', '', meta, f'{ext} files cannot be read yet: save it as PDF or .docx and upload again.'
    except Exception:
        logger.exception('Reading %s failed', stored)
        return 'unreadable', '', '', meta, 'This file looks damaged and could not be read.'


TYPE_NAME_RULES = [
    ('cv', r'\b(cv|resume|résumé|curriculum)\b'),
    ('transcript', r'transcript|marks|grades|results|academic record'),
    ('degree', r'degree|diploma|bachelor|master|bsc|msc|phd|graduation'),
    ('experience_letter', r'experience|employment|reference|recommendation|work.?letter|service'),
    ('certificate', r'certificat|\bcert\b|certified'),
    ('id', r'\b(id|passport|national.?id|identity)\b'),
]
TYPE_TEXT_RULES = [
    ('transcript', r'transcript of (academic )?records|statement of results|academic transcript'),
    ('degree', r'(has|have) been (conferred|awarded)|degree of (bachelor|master)|this is to certify that .{0,80}(completed|graduated)'),
    ('experience_letter', r'to whom it may concern|has been (employed|working)|certificate of (service|employment)'),
    ('certificate', r'certificate of (completion|achievement|participation)|has successfully completed'),
    ('cv', r'curriculum vitae|work experience|professional experience|education\s*\n|skills\s*\n|references\s*\n'),
]


def classify(name, text):
    low = re.sub(r'[_\-.]+', ' ', (name or '').lower())
    for kind, pattern in TYPE_NAME_RULES:
        if re.search(pattern, low):
            return kind
    head = (text or '')[:4000].lower()
    for kind, pattern in TYPE_TEXT_RULES:
        if re.search(pattern, head):
            return kind
    return 'other'


# ─── Claims a CV makes ────────────────────────────────────────────────────

EMAIL = re.compile(r'[\w.+-]+@[\w-]+(?:\.[\w-]+)+')
PHONE = re.compile(r'(?<!\d)(\+?\d[\d\s().-]{7,16}\d)(?!\d)')
LEVELS = ['certificate', 'diploma', 'advanced_diploma', 'bachelor', 'master', 'phd']
# Qualification names and the level each stands for, including those used
# across African education systems, so a Rwandan A0, a Nigerian HND or a
# francophone Licence is read at its real level. The explanation is shown
# with the evidence, so HR can see why a qualification was placed there.
QUALIFICATIONS = [
    ('phd', r'\b(ph\.?\s?d|doctorate|doctor of philosophy|doctorat)\b', ''),
    ('master', r"\b(master'?s? (degree|of)|masters degree|m\.?sc\b|mba\b|m\.eng\b|master of|mphil\b|llm\b)", ''),
    ('master', r'\bmaster (en|professionnel|recherche|ès)\b', 'Master: a master’s degree (francophone system)'),
    ('master', r'\bma[iî]trise\b', 'Maîtrise: four years of university, usually taken as master’s level (francophone system)'),
    ('bachelor', r"\b(bachelor'?s?\b|b\.?sc\b|b\.?eng\b|b\.?tech\b|b\.a\. (in|of)|undergraduate degree|b\.?com\b|bba\b|llb\b|mbch?b\b|mbbs\b)", ''),
    ('bachelor', r'\b(licence|license) (en|in|de|ès|professionnelle|fondamentale)\b', 'Licence: a three-year university degree, the bachelor’s level (francophone system)'),
    ('bachelor', r'\bbaccalaureus\b', 'Baccalaureus: a bachelor’s degree (South Africa)'),
    ('bachelor', r'\b(post-?graduate diploma|pgde?\b|pgd\b)', 'Postgraduate diploma: taken after a bachelor’s degree'),
    ('advanced_diploma', r'\b(higher national diploma|hnd)\b', 'Higher National Diploma (HND): an advanced diploma (West Africa)'),
    ('advanced_diploma', r'\badvanced diploma\b', ''),
    ('advanced_diploma', r'\bhigher diploma\b', 'Higher diploma: above an ordinary diploma (East Africa)'),
    ('advanced_diploma', r'\b(bts|dut|deug)\b', 'BTS, DUT or DEUG: two years of study after secondary school (francophone system)'),
    ('diploma', r'\b(ordinary national diploma|ond|national diploma)\b', 'National Diploma (ND or OND): a diploma (West and Southern Africa)'),
    ('diploma', r'\bdiploma\b', ''),
    ('certificate', r'\b(wassce|waec|kcse|uace|acsee|national senior certificate|matric certificate|baccalaur[ée]at)\b',
     'A secondary-school leaving certificate'),
    ('certificate', r'\bcertificate\b', ''),
]
# Rwanda's levels are written A0, A1 and A2; the same letters are also
# language levels (English A2), so they only count next to education words.
RWANDA = {'0': ('bachelor', 'A0: a bachelor’s degree with honours (Rwanda)'),
          '1': ('advanced_diploma', 'A1: an advanced diploma (Rwanda)'),
          '2': ('certificate', 'A2: the advanced secondary school certificate (Rwanda)')}
RW_EDU = re.compile(r'degree|diploma|certificate|bachelor|honou?rs|universit|college|school|qualification|level', re.I)
RW_LANG = re.compile(r'english|french|fran[cç]ais|german|spanish|swahili|kinyarwanda|language|cefr|speaking|writing|reading|fluen', re.I)


def find_levels(text):
    """Every qualification level a text mentions, as (level, start, end, explanation)."""
    found = []
    for level, pattern, why in QUALIFICATIONS:
        m = re.search(pattern, text, re.I)
        if m:
            found.append((level, m.start(), m.end(), why))
    for m in re.finditer(r'\bA([012])\b', text):
        window = text[max(0, m.start() - 50):m.end() + 50]
        if RW_EDU.search(window) and not RW_LANG.search(window):
            level, why = RWANDA[m.group(1)]
            found.append((level, m.start(), m.end(), why))
    return found


EDU_WORDS = re.compile(r'universit|college|school|bachelor|diploma|degree|studies|student|academ|graduat', re.I)


def snippet(text, start, end, size=110):
    """The words around a match, cut at word boundaries."""
    a = max(0, start - size // 2)
    b = min(len(text), end + size // 2)
    while 0 < a < start and not text[a - 1].isspace():
        a += 1
    while end < b < len(text) and not text[b].isspace():
        b -= 1
    piece = re.sub(r'\s+', ' ', text[a:b]).strip()
    return ('…' if a > 0 else '') + piece + ('…' if b < len(text) else '')


def highest_level(docs):
    """(level, evidence) from all readable documents. The evidence says why
    a regional qualification was placed at its level."""
    best, evidence = None, None
    for d in docs:
        text = d.text or ''
        for level, start, end, why in find_levels(text):
            if best is None or LEVELS.index(level) > LEVELS.index(best):
                best = level
                evidence = {'document_id': d.id, 'document': d.original_name, 'snippet': snippet(text, start, end)}
                if why:
                    evidence['recognised'] = why
    return best, evidence


def experience_years(docs):
    """(years, evidence): a stated \"N years of experience\", or else the sum of
    work date ranges, leaving out ranges that sit next to study words."""
    explicit, ev = None, None
    pattern = re.compile(r'(\d{1,2}(?:\.\d)?)\s*\+?\s*(?:years?|yrs?)\s+(?:of\s+)?(?:professional\s+|work(?:ing)?\s+|'
                         r'relevant\s+|industry\s+|hands-on\s+)?experience', re.I)
    for d in docs:
        for m in pattern.finditer(d.text or ''):
            value = float(m.group(1))
            if value <= 50 and (explicit is None or value > explicit):
                explicit, ev = value, {'document_id': d.id, 'document': d.original_name,
                                       'snippet': snippet(d.text, m.start(), m.end())}
    if explicit is not None:
        return explicit, ev
    from django.utils import timezone
    this_year = timezone.now().year
    spans, first = [], None
    rng = re.compile(r'((?:19|20)\d{2})\s*(?:-|–|—|to|until)\s*((?:19|20)\d{2}|present|current|now|date|today)', re.I)
    for d in [d for d in docs if d.doc_type == 'cv'] or docs:
        text = d.text or ''
        for m in rng.finditer(text):
            around = text[max(0, m.start() - 80):m.end() + 80]
            if EDU_WORDS.search(around):
                continue
            a = int(m.group(1))
            b = this_year if not m.group(2)[0].isdigit() else int(m.group(2))
            if a <= b <= this_year and b - a <= 45:
                spans.append((a, b))
                first = first or {'document_id': d.id, 'document': d.original_name,
                                  'snippet': snippet(text, m.start(), m.end())}
    if not spans:
        return None, None
    spans.sort()
    total, (cur_a, cur_b) = 0, spans[0]
    for a, b in spans[1:]:
        if a <= cur_b:
            cur_b = max(cur_b, b)
        else:
            total += cur_b - cur_a
            cur_a, cur_b = a, b
    total += cur_b - cur_a
    return float(min(total, 50)), first


NOT_NAME = re.compile(r'curriculum|vitae|resume|résumé|\bcv\b|profile|contact|address|phone|email|objective|summary', re.I)


def guess_name(docs):
    for d in [d for d in docs if d.doc_type == 'cv'] or docs[:1]:
        for line in (d.text or '').splitlines()[:8]:
            line = line.strip()
            words = line.split()
            if 2 <= len(words) <= 4 and not NOT_NAME.search(line) and all(re.fullmatch(r"[A-Za-zÀ-ÿ'.-]+", w) for w in words):
                return ' '.join(w if not w.isupper() else w.title() for w in words)
    return ''


def extract_claims(docs):
    readable = [d for d in docs if d.text]
    cvs = [d for d in readable if d.doc_type == 'cv'] or readable
    claims = {}
    for d in cvs:
        if 'email' not in claims:
            m = EMAIL.search(d.text)
            if m:
                claims['email'] = m.group(0)[:200]
        if 'phone' not in claims:
            m = PHONE.search(d.text)
            if m:
                claims['phone'] = re.sub(r'\s+', ' ', m.group(1)).strip()[:40]
    name = guess_name(readable)
    if name:
        claims['name'] = name
    level, ev = highest_level(readable)
    if level:
        claims['highest_level'], claims['level_evidence'] = level, ev
    years, ev = experience_years(readable)
    if years is not None:
        claims['years_experience'], claims['years_evidence'] = years, ev
    return claims
