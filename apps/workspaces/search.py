"""Search across everything a person can already open, plus an AI helper that
answers questions about it.

Each kind of result is filtered the same way the page that lists it filters,
so search never shows more than browsing would:

  tasks, projects, wiki  - everything in the person's workspaces
  people                 - members of those workspaces
  notes                  - their own notes, and notes others shared
  files                  - files attached to those workspaces (the Files page)
  messages, channels     - conversations the person is in

Every result has the same shape (type, id, title, subtitle, url, ...) so the
quick search box, the Search page and the AI helper can show them alike.
"""
import json
import logging
import math
import re
from datetime import datetime, timedelta

from django.db.models import Case, Count, F, IntegerField, Q, Value, When
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.exceptions import NotFound, Throttled
from rest_framework.response import Response
from rest_framework.throttling import UserRateThrottle
from rest_framework.views import APIView

logger = logging.getLogger(__name__)

TYPES = ('tasks', 'projects', 'people', 'notes', 'wiki', 'files', 'messages', 'channels')

ROLE_LABEL = {'owner': 'Owner', 'manager': 'Admin', 'developer': 'Member', 'viewer': 'Guest'}
STATUS_LABEL = {'todo': 'To do', 'in_progress': 'In progress', 'review': 'In review', 'done': 'Done'}

# Words that carry no meaning on their own in a search ("where is the budget
# note" is really "budget note").
STOP_WORDS = frozenset("""
a an the and or but nor of to in on at for with from by about as into than then so
is are was were be been being am do does did done have has had having
i me my mine myself we us our ours you your yours he him his she her hers they them their theirs
it its this that these those there here what which who whom whose where when why how
can could should would will shall may might must need want
show find search list give get tell open see look looking any some all every each
please thanks hi hey just also only very more most much many
""".split())

MAX_TERMS = 6
MINE = frozenset({'my', 'me', 'mine', 'i', 'myself'})
TASK_WORDS = frozenset({'task', 'tasks', 'todo', 'todos', 'to-do', 'to-dos'})
LATE_WORDS = frozenset({'overdue', 'late'})


# ─── Text helpers ──────────────────────────────────────────────────────────

def words_in(text):
    """The words of a query, lower-cased and without repeats."""
    seen = []
    for word in re.findall(r"\w[\w'.\-]*", (text or '').lower()):
        word = word.strip(".'-")
        if word and word not in seen:
            seen.append(word)
    return seen[:20]


def keywords(text):
    """The words worth searching for. Falls back to every word when the query
    is only small words, so searching "who" still searches for "who"."""
    words = words_in(text)
    kept = [w for w in words if w not in STOP_WORDS]
    return (kept or words)[:MAX_TERMS]


def snippet(text, terms, size=140):
    """A short, single-line piece of `text` around the first search word."""
    if not text:
        return ''
    flat = re.sub(r'\s+', ' ', re.sub(r'[#*_`>|~]+|\[[ xX]\]', ' ', text)).strip()
    if len(flat) <= size:
        return flat
    low = flat.lower()
    hits = [p for p in (low.find(t) for t in terms) if p >= 0]
    start = max(0, min(hits) - size // 3) if hits else 0
    end = min(len(flat), start + size)
    piece = flat[start:end].strip()
    return ('…' if start > 0 else '') + piece + ('…' if end < len(flat) else '')


def contains_any(text, terms):
    low = (text or '').lower()
    return any(t in low for t in terms)


def full_name(user):
    if not user:
        return ''
    return (user.get_full_name() or '').strip() or user.username


def human_size(n):
    if not n:
        return ''
    for unit in ('bytes', 'KB', 'MB', 'GB'):
        if n < 1024 or unit == 'GB':
            return f'{n} bytes' if unit == 'bytes' else f'{n:.1f} {unit}'.replace('.0 ', ' ')
        n /= 1024
    return ''


def note_title(note):
    if (note.title or '').strip():
        return note.title.strip()
    for line in (note.content or '').splitlines():
        line = re.sub(r'^[#>\-*\s]+|\[[ xX]\]\s*', '', line).strip()
        if line:
            return line[:80]
    return 'Untitled note'


# ─── Query helpers ─────────────────────────────────────────────────────────

def matching(fields, terms, mode='all'):
    """Every term (mode "all") or any term (mode "any") somewhere in `fields`."""
    combined = None
    for term in terms:
        one = None
        for field in fields:
            q = Q(**{f'{field}__icontains': term})
            one = q if one is None else one | q
        if combined is None:
            combined = one
        else:
            combined = combined & one if mode == 'all' else combined | one
    return combined if combined is not None else Q(pk__in=[])


def ranked(qs, q, title_field, other_fields, terms):
    """Order by how well the title matches, then by how many words matched.

    An exact or leading title match comes first; a word that's only in the
    body counts for less than one in the title."""
    rank = Case(
        When(**{f'{title_field}__iexact': q}, then=Value(0)),
        When(**{f'{title_field}__istartswith': q}, then=Value(1)),
        When(**{f'{title_field}__icontains': q}, then=Value(2)),
        default=Value(3), output_field=IntegerField(),
    )
    score = Value(0, output_field=IntegerField())
    for term in terms:
        whens = [When(**{f'{title_field}__icontains': term}, then=Value(3))]
        whens += [When(**{f'{f}__icontains': term}, then=Value(1)) for f in other_fields]
        score = score + Case(*whens, default=Value(0), output_field=IntegerField())
    return qs.annotate(_rank=rank, _score=score)


# ─── Scope ─────────────────────────────────────────────────────────────────

def search_scope(user, workspace_id):
    """(workspace ids, names) to search: one the person belongs to, or all of
    theirs when no workspace is given. Unknown workspaces are a 404."""
    from apps.workspaces.models import Workspace

    mine = Workspace.objects.filter(members=user)
    if workspace_id not in (None, ''):
        try:
            workspace_id = int(workspace_id)
        except (TypeError, ValueError):
            workspace_id = -1
        ws = mine.filter(id=workspace_id).first()
        if ws is None:
            raise NotFound('Workspace not found.')
        return [ws.id], {ws.id: ws.name}
    names = dict(mine.values_list('id', 'name'))
    return list(names), names


# ─── The search itself ─────────────────────────────────────────────────────

class Searcher:
    def __init__(self, user, workspace_ids, names=None, request=None):
        self.user = user
        self.wids = list(workspace_ids)
        self.names = names or {}
        self.request = request

    def _ws(self, item, wid):
        item['workspace_id'] = wid
        item['workspace_name'] = self.names.get(wid, '')
        return item

    def _avatar(self, user):
        if not user or not getattr(user, 'avatar', None):
            return None
        url = user.avatar.url
        return self.request.build_absolute_uri(url) if self.request else url

    # Each finder returns result dicts for one type.

    def task_item(self, t, terms=(), reason=''):
        wid = t.project.workspace_id
        return self._ws({
            'type': 'task', 'id': t.id, 'title': t.title,
            'subtitle': t.project.name,
            'snippet': snippet(t.description, terms) if terms and not contains_any(t.title, terms) else '',
            'status': t.status, 'status_label': STATUS_LABEL.get(t.status, t.status),
            'priority': t.priority,
            'due_date': t.due_date.isoformat() if t.due_date else None,
            'assignee_id': t.assignee_id,
            'assignee_name': full_name(t.assignee) if t.assignee_id else '',
            'reason': reason,
            'url': f'/tasks?task={t.id}&ws={wid}',
        }, wid)

    def tasks(self, q, terms, limit, mode):
        from apps.projects.models import Task
        qs = Task.objects.filter(project__workspace_id__in=self.wids).filter(
            matching(['title', 'description'], terms, mode))
        qs = ranked(qs, q, 'title', ['description'], terms).annotate(
            _done=Case(When(status='done', then=Value(1)), default=Value(0), output_field=IntegerField()),
        ).select_related('project', 'assignee').order_by('_rank', '-_score', '_done', '-updated_at')
        return [self.task_item(t, terms) for t in qs[:limit]]

    def task_shortcuts(self, q, limit):
        """Plain-words shortcuts: "my tasks", "overdue", "my overdue tasks"."""
        from apps.projects.models import Task
        words = set(words_in(q))
        late = bool(words & LATE_WORDS)
        mine = bool(words & MINE)
        if not late and not (mine and words & TASK_WORDS):
            return []
        qs = Task.objects.filter(project__workspace_id__in=self.wids).exclude(status='done')
        if late:
            qs = qs.filter(due_date__lt=timezone.now())
        if mine:
            qs = qs.filter(assignee=self.user)
        reason = ('Overdue, assigned to you' if mine else 'Overdue') if late else 'Assigned to you'
        qs = qs.select_related('project', 'assignee').order_by(F('due_date').asc(nulls_last=True), '-updated_at')
        return [self.task_item(t, reason=reason) for t in qs[:limit]]

    def projects(self, q, terms, limit, mode):
        from apps.projects.models import Project
        qs = Project.objects.filter(workspace_id__in=self.wids).filter(
            matching(['name', 'description'], terms, mode))
        qs = ranked(qs, q, 'name', ['description'], terms).annotate(
            open_tasks=Count('tasks', filter=~Q(tasks__status='done'), distinct=True),
            total_tasks=Count('tasks', distinct=True),
        ).order_by('_rank', '-_score', 'name')
        out = []
        for p in qs[:limit]:
            counts = f'{p.open_tasks} open of {p.total_tasks} tasks' if p.total_tasks else 'No tasks yet'
            out.append(self._ws({
                'type': 'project', 'id': p.id, 'title': p.name,
                'subtitle': counts,
                'snippet': snippet(p.description, terms) if terms else '',
                'status': p.status,
                'url': f'/projects?project={p.id}&ws={p.workspace_id}',
            }, p.workspace_id))
        return out

    def person_item(self, m):
        u = m.user
        return self._ws({
            'type': 'person', 'id': u.id, 'title': full_name(u) + (' (you)' if u.id == self.user.id else ''),
            'subtitle': ' · '.join(x for x in (ROLE_LABEL.get(m.role, 'Member'), u.email) if x),
            'role': m.role, 'avatar_url': self._avatar(u),
            'url': f'/team?member={u.id}&ws={m.workspace_id}',
        }, m.workspace_id)

    def people(self, q, terms, limit, mode):
        from apps.workspaces.models import WorkspaceMember
        fields = ['user__first_name', 'user__last_name', 'user__username', 'user__email']
        qs = WorkspaceMember.objects.filter(workspace_id__in=self.wids).filter(matching(fields, terms, mode))
        qs = ranked(qs, q, 'user__first_name', fields[1:], terms).select_related('user').order_by(
            '_rank', '-_score', 'user__first_name', 'user__username')
        out, seen = [], set()
        for m in qs[:limit * 3]:
            if m.user_id in seen:
                continue
            seen.add(m.user_id)
            out.append(self.person_item(m))
            if len(out) >= limit:
                break
        return out

    def notes(self, q, terms, limit, mode):
        from apps.notes.models import Note
        qs = Note.objects.filter(workspace_id__in=self.wids, trashed_at__isnull=True).filter(
            Q(owner=self.user) | Q(is_shared=True)).filter(matching(['title', 'content'], terms, mode))
        qs = ranked(qs, q, 'title', ['content'], terms).select_related('owner').order_by(
            '_rank', '-_score', '-updated_at')
        out = []
        for n in qs[:limit]:
            mine = n.owner_id == self.user.id
            who = ('Your note' if not n.is_shared else 'Your shared note') if mine else f'Shared by {full_name(n.owner)}'
            out.append(self._ws({
                'type': 'note', 'id': n.id, 'title': note_title(n), 'subtitle': who,
                'snippet': snippet(n.content, terms),
                'updated_at': n.updated_at.isoformat(),
                'url': f'/notepad?note={n.id}&ws={n.workspace_id}',
            }, n.workspace_id))
        return out

    def wiki(self, q, terms, limit, mode):
        from apps.wiki.models import WikiArticle
        qs = WikiArticle.objects.filter(workspace_id__in=self.wids).filter(
            matching(['title', 'content', 'category'], terms, mode))
        qs = ranked(qs, q, 'title', ['category', 'content'], terms).select_related('author').order_by(
            '_rank', '-_score', '-updated_at')
        out = []
        for a in qs[:limit]:
            bits = [a.category.strip().capitalize() if a.category else 'Wiki page', f'by {full_name(a.author)}']
            out.append(self._ws({
                'type': 'wiki', 'id': a.id, 'title': a.title, 'subtitle': ' · '.join(bits),
                'snippet': snippet(a.content, terms),
                'updated_at': a.updated_at.isoformat(),
                'url': f'/wiki?article={a.id}&ws={a.workspace_id}',
            }, a.workspace_id))
        return out

    def files(self, q, terms, limit, mode):
        """Files the Files page lists: attached to a workspace, or to a chat
        room, task or project in it. The file row only points at what it's
        attached to, so match names first, then work out each file's
        workspace in three small queries."""
        from apps.chat.models import ChatRoom
        from apps.communications.models import FileAttachment
        from apps.projects.models import Project, Task

        kinds = ['workspace', 'chat_message', 'task', 'project']
        candidates = list(FileAttachment.objects.filter(content_type__in=kinds).filter(
            matching(['filename'], terms, mode)).select_related('uploaded_by').order_by('-uploaded_at')[:300])
        ids = {k: {f.object_id for f in candidates if f.content_type == k} for k in kinds}
        owner = {('workspace', i): i for i in ids['workspace']}
        owner.update({('chat_message', r): w for r, w in ChatRoom.objects.filter(
            id__in=ids['chat_message']).values_list('id', 'workspace_id')})
        owner.update({('task', t): w for t, w in Task.objects.filter(
            id__in=ids['task']).values_list('id', 'project__workspace_id')})
        owner.update({('project', p): w for p, w in Project.objects.filter(
            id__in=ids['project']).values_list('id', 'workspace_id')})

        allowed = set(self.wids)
        q_low = q.lower()
        hits = [(f, owner.get((f.content_type, f.object_id))) for f in candidates]
        hits = [(f, w) for f, w in hits if w in allowed]
        hits.sort(key=lambda fw: (0 if (fw[0].filename or '').lower().startswith(q_low) else 1))
        out = []
        for f, wid in hits[:limit]:
            bits = [human_size(f.file_size), f'added by {full_name(f.uploaded_by)}']
            out.append(self._ws({
                'type': 'file', 'id': f.id, 'title': f.filename or 'File',
                'subtitle': ' · '.join(b for b in bits if b),
                'uploaded_at': f.uploaded_at.isoformat(),
                'url': f'/files?file={f.id}&ws={wid}',
            }, wid))
        return out

    def _rooms(self):
        from apps.chat.models import ChatRoom
        return ChatRoom.objects.filter(participants=self.user).filter(
            Q(workspace_id__in=self.wids) | Q(room_type='private'))

    def messages(self, q, terms, limit, mode):
        from apps.chat.models import ChatRoom, Message
        qs = Message.objects.filter(room__in=self._rooms(), is_deleted=False).filter(
            matching(['content'], terms, mode)).select_related('sender', 'room').order_by('-created_at')
        found = list(qs[:limit])
        # Name the other person in direct messages, all in one query.
        dm_ids = {m.room_id for m in found if m.room.room_type == 'private'}
        others = {}
        if dm_ids:
            through = ChatRoom.participants.through
            for row in through.objects.filter(chatroom_id__in=dm_ids).exclude(
                    user_id=self.user.id).select_related('user'):
                others.setdefault(row.chatroom_id, full_name(row.user))
        out = []
        for m in found:
            room = m.room
            if room.room_type == 'private':
                where = f'Direct message with {others.get(room.id, "someone")}'
            else:
                where = f'#{(room.name or "channel").lstrip("#")}'
            url = f'/chat?channel={room.id}&message={m.id}'
            if room.workspace_id:
                url += f'&ws={room.workspace_id}'
            item = {
                'type': 'message', 'id': m.id, 'title': full_name(m.sender) if m.sender_id else 'Someone',
                'subtitle': where, 'snippet': snippet(m.content, terms, 160),
                'created_at': m.created_at.isoformat(), 'url': url,
            }
            out.append(self._ws(item, room.workspace_id) if room.workspace_id else item)
        return out

    def channels(self, q, terms, limit, mode):
        from apps.chat.models import ChatRoom
        qs = ChatRoom.objects.filter(
            participants=self.user, room_type__in=['group', 'workspace'], workspace_id__in=self.wids,
        ).filter(matching(['name'], terms, mode))
        qs = ranked(qs, q.lstrip('#'), 'name', [], terms).annotate(
            people=Count('participants', distinct=True)).order_by('_rank', '-_score', 'name')
        out = []
        for c in qs[:limit]:
            out.append(self._ws({
                'type': 'channel', 'id': c.id, 'title': f'#{(c.name or "channel").lstrip("#")}',
                'subtitle': f'{c.people} member' + ('' if c.people == 1 else 's'),
                'url': f'/chat?channel={c.id}&ws={c.workspace_id}',
            }, c.workspace_id))
        return out

    # ── Putting it together ──

    def run(self, q, limit=8, types=TYPES, mode='all'):
        terms = [t.lstrip('#@') for t in keywords(q)]
        terms = [t for t in terms if t] or [q.lower()]
        out = {t: (getattr(self, t)(q, terms, limit, mode) if t in types else []) for t in TYPES}
        if 'tasks' in types:
            shortcuts = self.task_shortcuts(q, limit)
            if shortcuts:
                ids = {s['id'] for s in shortcuts}
                out['tasks'] = (shortcuts + [t for t in out['tasks'] if t['id'] not in ids])[:limit]
        return out

    def team(self, limit=30):
        from apps.workspaces.models import WorkspaceMember
        qs = WorkspaceMember.objects.filter(workspace_id__in=self.wids).select_related('user').order_by(
            'user__first_name', 'user__username')
        out, seen = [], set()
        for m in qs[:limit * 3]:
            if m.user_id not in seen:
                seen.add(m.user_id)
                out.append(self.person_item(m))
            if len(out) >= limit:
                break
        return out


# ─── AI helper ─────────────────────────────────────────────────────────────

PAGE_PATH = re.compile(r'^/[A-Za-z0-9\-/]*(\?[A-Za-z0-9=&\-_]*)?$')
REF_PREFIX = {
    'task': 'task', 'project': 'project', 'person': 'person', 'note': 'note', 'wiki': 'wiki',
    'file': 'file', 'message': 'message', 'channel': 'channel', 'page': 'page',
}

AI_SYSTEM = (
    'You help people find things in RemoTeam, a workspace app for remote teams. '
    'You get a question and a list of things the person can open: tasks, projects, people, notes, '
    'wiki pages, files, chat messages, channels and pages of the app. Each line starts with a ref '
    'such as task:12 or page:/time-tracker. Use only that list. '
    'Reply with JSON only: {"answer": string, "refs": [string]}. '
    '"answer": one to three short sentences of plain text, no markdown, that answer the question '
    'or say where to go. Mention names, dates and numbers only if they are in the list, and write '
    'dates the way people say them, like "Wednesday 16 December". '
    'If the list does not answer the question, say so plainly and point to the closest page. '
    '"refs": up to 6 refs copied exactly from the list, most useful first, or [] if nothing fits.'
)


def clean_pages(raw):
    """Pages of the app the browser sent along, checked so the AI can only
    point at real in-app paths."""
    out, seen = [], set()
    if not isinstance(raw, list):
        return out
    for p in raw[:160]:
        if not isinstance(p, dict):
            continue
        to = str(p.get('to') or '').strip()
        label = str(p.get('label') or '').strip()[:60]
        desc = str(p.get('desc') or '').strip()[:160]
        if label and PAGE_PATH.match(to) and to not in seen:
            seen.add(to)
            out.append({'type': 'page', 'id': to, 'title': label, 'subtitle': desc, 'url': to})
    return out


def matching_pages(pages, q, limit=4):
    terms = keywords(q)
    scored = []
    for p in pages:
        title, desc = p['title'].lower(), p['subtitle'].lower()
        score = sum(3 if t in title else 1 if t in desc else 0 for t in terms)
        if score:
            scored.append((score, p))
    scored.sort(key=lambda sp: -sp[0])
    return [p for _, p in scored[:limit]]


def _day(iso):
    """'2026-12-16T14:00:00+00:00' -> 'Wed 16 Dec 2026' in the server's time zone."""
    try:
        return timezone.localtime(datetime.fromisoformat(iso)).strftime('%a %d %b %Y')
    except (TypeError, ValueError):
        return (iso or '')[:10]


def _line(ref, item):
    t = item['type']
    bits = [ref, f'{t} "{item["title"]}"']
    if t == 'task':
        bits += [f'project {item["subtitle"]}', item['status_label']]
        if item.get('due_date'):
            bits.append('due ' + _day(item['due_date']))
        bits.append('assigned to ' + (item['assignee_name'] or 'nobody'))
    elif t == 'message':
        bits += [item['subtitle'], 'sent ' + _day(item['created_at']), f'says "{item["snippet"]}"']
    else:
        if item.get('subtitle'):
            bits.append(item['subtitle'])
        if item.get('snippet'):
            bits.append(f'"{item["snippet"]}"')
    if item.get('workspace_name'):
        bits.append('in ' + item['workspace_name'])
    return ' | '.join(bits)


def _flatten(results, order=TYPES):
    for t in order:
        for item in results.get(t, []):
            yield item


def ask(searcher, q, pages):
    """Answer a question with what the person can open. Uses Gemini when it's
    set up; otherwise, or when it fails, says so and returns keyword matches."""
    from django.conf import settings

    from apps.projects.models import Task

    found = searcher.run(q, limit=6, mode='any')
    entries = {}

    def add(item):
        ref = f'{REF_PREFIX[item["type"]]}:{item["id"]}'
        entries.setdefault(ref, item)

    for item in _flatten(found):
        add(item)
    # Context for questions the words alone won't find: "what's due this
    # week", "who is on the team", "what should I do next".
    mine = Task.objects.filter(project__workspace_id__in=searcher.wids, assignee=searcher.user).exclude(
        status='done').select_related('project', 'assignee').order_by(F('due_date').asc(nulls_last=True))[:10]
    for t in mine:
        add(searcher.task_item(t, reason='Assigned to you'))
    # Everything open that's late or due in the next two weeks, whoever has it.
    soon = Task.objects.filter(
        project__workspace_id__in=searcher.wids, due_date__isnull=False,
        due_date__lte=timezone.now() + timedelta(days=14),
    ).exclude(status='done').select_related('project', 'assignee').order_by('due_date')[:15]
    for t in soon:
        add(searcher.task_item(t))
    for person in searcher.team(25):
        add(person)
    for page in pages:
        add(page)

    if not settings.GEMINI_API_KEY:
        return {'ai': False, 'answer': '', 'items': _keyword_answer(searcher, q, pages),
                'notice': 'AI search isn’t set up on this server yet, so these are plain keyword matches.'}

    user = searcher.user
    now = timezone.localtime()
    where = ', '.join(f'"{n}"' for n in searcher.names.values()) or 'their workspaces'
    message = (
        f'Today is {now:%A %d %B %Y}. The person asking is {full_name(user)}, in {where}.\n'
        f'Question: {q}\n\nThings they can open:\n'
        + '\n'.join(_line(ref, item) for ref, item in entries.items())
    )
    try:
        from apps.ai.views import call_gemini
        raw = call_gemini(message, AI_SYSTEM, json_mode=True)
        data = json.loads(raw[raw.find('{'):raw.rfind('}') + 1])
        answer = re.sub(r'[*_`#]+', '', str(data.get('answer') or '')).strip()[:600]
        refs = [str(r).strip() for r in (data.get('refs') or []) if isinstance(r, (str, int))]
    except Exception:
        logger.exception('AI search failed')
        return {'ai': False, 'answer': '', 'items': _keyword_answer(searcher, q, pages),
                'notice': 'AI search couldn’t answer just now, so these are plain keyword matches.'}

    items, seen = [], set()
    for ref in refs:
        if ref in entries and ref not in seen:
            seen.add(ref)
            items.append(entries[ref])
        if len(items) >= 6:
            break
    if not answer:
        answer = 'I couldn’t find an answer to that in this workspace.'
    return {'ai': True, 'answer': answer, 'items': items, 'notice': ''}


def _keyword_answer(searcher, q, pages):
    results = searcher.run(q, limit=4, mode='all')
    items = list(_flatten(results))
    if not items:
        items = list(_flatten(searcher.run(q, limit=3, mode='any')))
    return (items[:8] + matching_pages(pages, q, 3))[:10]


# ─── API views ─────────────────────────────────────────────────────────────

class GlobalSearchView(APIView):
    """GET /api/search/?q=&workspace=&types=&limit=

    Without `workspace` it searches every workspace the person is in."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        params = request.query_params
        q = (params.get('q') or '').strip()[:200]
        wids, names = search_scope(request.user, params.get('workspace'))
        types = [t for t in (params.get('types') or '').split(',') if t in TYPES] or list(TYPES)
        try:
            limit = min(max(int(params.get('limit') or 8), 1), 30)
        except ValueError:
            limit = 8
        if not q:
            return Response({'data': {t: [] for t in TYPES}})
        results = Searcher(request.user, wids, names, request).run(q, limit=limit, types=types)
        return Response({'data': results})


class AskThrottle(UserRateThrottle):
    scope = 'search_ask'
    rate = '20/min'


class SearchAskView(APIView):
    """POST /api/search/ask/ {q, workspace, pages: [{to, label, desc}]}"""
    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = [UserRateThrottle, AskThrottle]

    def throttled(self, request, wait):
        seconds = max(1, math.ceil(wait or 1))
        raise Throttled(detail=f'You’re asking quickly. Try again in {seconds} seconds.')

    def post(self, request):
        q = str(request.data.get('q') or '').strip()
        if not q:
            return Response({'detail': 'Type a question first.'}, status=status.HTTP_400_BAD_REQUEST)
        if len(q) > 300:
            return Response({'detail': 'Keep the question under 300 characters.'},
                            status=status.HTTP_400_BAD_REQUEST)
        wids, names = search_scope(request.user, request.data.get('workspace'))
        pages = clean_pages(request.data.get('pages'))
        result = ask(Searcher(request.user, wids, names, request), q, pages)
        return Response({'data': result})
