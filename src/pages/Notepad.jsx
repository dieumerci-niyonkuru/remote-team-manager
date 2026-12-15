import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  AlertCircle, AlignLeft, ArrowLeft, Bold, CalendarDays, Check, ChevronDown, Code, Columns2, Copy, CopyPlus,
  Download, Eye, Heading1, Heading2, Italic, Link2, List, ListChecks, ListOrdered, Loader2, Lock, Minus,
  MoreHorizontal, PenLine, Pin, Plus, Quote, RotateCcw, Scissors, Search, Sparkles, SquareCode,
  StickyNote, Strikethrough, Table, Tag, Trash2, Type, Users, Wand2, X,
} from 'lucide-react';
import { useStore } from '../store';
import { ai, notes as notesApi, proj, task as taskApi, unwrapData } from '../services/api';
import errorText from '../utils/errorText';
import useLinkParam from '../hooks/useLinkParam';
import Avatar from '../components/common/Avatar';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { Modal } from '../components/common/Modal';
import Markdown, { CHECK_ITEM, checklistCounts } from '../components/notes/Markdown';
import {
  NOTE_TEMPLATES, browserNoteToNote, browserOnlyNotes, downloadNote, fullDate, keepBrowserOnlyNotes,
  noteSnippet, noteTitle, openChecklistItems, timeAgo, wordCount,
} from '../utils/notes';

const BLUE = '#1976D2';
const BLUE_DARK = '#0D47A1';
const SOFT = 'rgba(25,118,210,0.08)';
const SOFT_BORDER = 'rgba(25,118,210,0.22)';
const SAVE_DELAY = 800;
const SCOPES = [
  { key: 'mine', label: 'My notes' },
  { key: 'shared', label: 'Shared with me' },
  { key: 'trash', label: 'Trash' },
];
const SORTS = [
  { key: 'edited', label: 'Last edited' },
  { key: 'created', label: 'Newest first' },
  { key: 'title', label: 'Title A–Z' },
];
const MODES = [
  { key: 'write', label: 'Write', Icon: PenLine },
  { key: 'split', label: 'Side by side', Icon: Columns2, wide: true },
  { key: 'preview', label: 'Preview', Icon: Eye },
];
const AI_ACTIONS = [
  { key: 'improve', label: 'Improve writing', desc: 'Clearer, with spelling and grammar fixed', Icon: Wand2 },
  { key: 'summarize', label: 'Summarize', desc: 'The key points in a few sentences', Icon: AlignLeft },
  { key: 'checklist', label: 'Turn into a checklist', desc: 'One to-do for each action', Icon: ListChecks },
  { key: 'bullets', label: 'Bullet points', desc: 'One idea per line', Icon: List },
  { key: 'shorten', label: 'Make it shorter', desc: 'About half as long', Icon: Scissors },
  { key: 'expand', label: 'Make it longer', desc: 'More detail, no made-up facts', Icon: Type },
  { key: 'title', label: 'Suggest a title', desc: 'A short title for this note', Icon: Heading1 },
];

const card = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 14 };
const field = {
  width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 9, padding: '8px 11px',
  color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box',
};
const ghostBtn = {
  display: 'inline-flex', alignItems: 'center', gap: 6, padding: '7px 12px', borderRadius: 9,
  border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--text2)', fontSize: 12.5,
  fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
};
const primaryBtn = { ...ghostBtn, border: 'none', background: BLUE, color: '#fff' };
const iconBtn = {
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 32, height: 32, borderRadius: 8,
  border: '1px solid transparent', background: 'none', color: 'var(--text2)', cursor: 'pointer', flexShrink: 0,
};
const chip = {
  display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 600, padding: '2px 8px',
  borderRadius: 20, background: SOFT, color: 'var(--text2)', whiteSpace: 'nowrap', maxWidth: 160,
  overflow: 'hidden', textOverflow: 'ellipsis',
};
const menuStyle = {
  position: 'absolute', zIndex: 40, minWidth: 220, background: 'var(--bg2)', border: '1px solid var(--border)',
  borderRadius: 12, boxShadow: '0 12px 32px rgba(13,71,161,0.18)', padding: 6,
};
const menuItem = {
  display: 'flex', alignItems: 'center', gap: 10, width: '100%', padding: '8px 10px', borderRadius: 8, border: 'none',
  background: 'none', color: 'var(--text)', fontSize: 13, cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left',
};

function useMediaQuery(query) {
  const [match, setMatch] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = () => setMatch(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [query]);
  return match;
}

function useNow(ms) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

// A popover that closes on an outside click or Escape.
function Popover({ open, onClose, children, style, anchorRef }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (ref.current?.contains(e.target) || anchorRef?.current?.contains(e.target)) return;
      onClose();
    };
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open, onClose, anchorRef]);
  if (!open) return null;
  return <div ref={ref} role="menu" style={{ ...menuStyle, ...style }}>{children}</div>;
}

// Edits the textarea through the browser so Ctrl+Z still undoes them.
function replaceRange(ta, start, end, text, selStart, selEnd) {
  ta.focus();
  ta.setSelectionRange(start, end);
  let done = false;
  try { done = document.execCommand('insertText', false, text); } catch { done = false; }
  if (!done || ta.value.slice(start, start + text.length) !== text) {
    const value = ta.value;
    const next = value.slice(0, start) + text + value.slice(end);
    Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set.call(ta, next);
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  }
  const a = selStart ?? start + text.length;
  ta.setSelectionRange(a, selEnd ?? a);
}

const LIST_PREFIX = /^(\s*)([-*+] \[[ xX]\] |[-*+] |(\d{1,9})([.)]) |> )(.*)$/;

// ─── the list on the left ─────────────────────────────────────────────

const NoteRow = memo(function NoteRow({ note, active, scope, onOpen, now }) {
  const { done, total } = checklistCounts(note.content);
  const snippet = noteSnippet(note);
  return (
    <button type="button" onClick={() => onOpen(note.id)} data-note-id={note.id} aria-current={active ? 'true' : undefined}
      style={{
        display: 'block', width: '100%', textAlign: 'left', border: 'none', cursor: 'pointer', fontFamily: 'inherit',
        padding: '11px 12px 11px 13px', borderRadius: 10, marginBottom: 2,
        background: active ? SOFT : 'transparent', boxShadow: active ? `inset 3px 0 0 ${BLUE}` : 'none',
      }}
      onMouseEnter={e => { if (!active) e.currentTarget.style.background = 'var(--bg3)'; }}
      onMouseLeave={e => { if (!active) e.currentTarget.style.background = 'transparent'; }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        {note.is_pinned && scope === 'mine' && <Pin size={12} style={{ color: BLUE, flexShrink: 0 }} aria-label="Pinned" />}
        <span style={{ flex: 1, minWidth: 0, fontSize: 13.5, fontWeight: 700, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {noteTitle(note)}
        </span>
        <span style={{ fontSize: 11, color: 'var(--text3)', flexShrink: 0 }} title={fullDate(scope === 'trash' ? note.trashed_at : note.updated_at)}>
          {timeAgo(scope === 'trash' ? note.trashed_at : note.updated_at, now)}
        </span>
      </div>
      {snippet && (
        <div style={{ fontSize: 12, color: 'var(--text3)', marginTop: 3, lineHeight: 1.45, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
          {snippet}
        </div>
      )}
      {(scope === 'shared' || note.is_shared || total > 0 || note.tags?.length > 0) && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap', marginTop: 7 }}>
          {scope === 'shared' && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11, color: 'var(--text2)', fontWeight: 600 }}>
              <Avatar user={{ full_name: note.owner_name, avatar_url: note.owner_avatar_url }} size={16} /> {note.owner_name}
            </span>
          )}
          {scope !== 'shared' && note.is_shared && <span style={chip}><Users size={10} /> Shared</span>}
          {total > 0 && <span style={chip}><ListChecks size={10} /> {done}/{total}</span>}
          {(note.tags || []).slice(0, 3).map(t => <span key={t} style={chip}>#{t}</span>)}
        </div>
      )}
    </button>
  );
});

// ─── turning checklist items into tasks ───────────────────────────────

function TasksFromChecklist({ open, onClose, note, wid }) {
  const items = useMemo(() => (open && note ? openChecklistItems(note.content) : []), [open, note]);
  const [chosen, setChosen] = useState(() => new Set());
  const [projects, setProjects] = useState(null);
  const [projectId, setProjectId] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setChosen(new Set(items.map(i => i.line)));
    setProjects(null);
    proj.list(wid).then(res => {
      const data = unwrapData(res);
      const list = Array.isArray(data) ? data : data?.results || [];
      setProjects(list);
      setProjectId(prev => (list.some(p => String(p.id) === prev) ? prev : (list[0] ? String(list[0].id) : '')));
    }).catch(() => setProjects([]));
  }, [open, wid]); // eslint-disable-line react-hooks/exhaustive-deps

  const picked = items.filter(i => chosen.has(i.line));
  const projectName = projects?.find(p => String(p.id) === projectId)?.name || 'the project';

  const create = async () => {
    if (!projectId || !picked.length) return;
    setBusy(true);
    let made = 0;
    for (const item of picked) {
      try {
        await taskApi.create(wid, Number(projectId), { title: item.text.slice(0, 200) });
        made += 1;
      } catch (err) {
        toast.error(errorText(err, "Couldn't create a task."));
        break;
      }
    }
    setBusy(false);
    if (made) {
      toast.success(`Created ${made} task${made === 1 ? '' : 's'} in ${projectName}.`);
      onClose();
    }
  };

  return (
    <Modal isOpen={open} onClose={onClose} title="Make tasks from this checklist" size="md">
      {projects === null ? (
        <div style={{ padding: 24, display: 'flex', justifyContent: 'center' }}><LoadingSpinner size={18} /></div>
      ) : projects.length === 0 ? (
        <div style={{ padding: '6px 0 4px', fontSize: 13.5, color: 'var(--text2)', lineHeight: 1.6 }}>
          Tasks live in a project, and this workspace has none yet.{' '}
          <RouterLink to="/projects" style={{ color: BLUE, fontWeight: 600 }}>Create a project</RouterLink> first, then come back.
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 14 }}>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--text3)' }}>
            Each unticked item becomes a task. The note stays as it is.
          </p>
          <div>
            <label htmlFor="nt-project" style={{ display: 'block', fontSize: 11, fontWeight: 700, color: 'var(--text3)', marginBottom: 5 }}>Project</label>
            <select id="nt-project" value={projectId} onChange={e => setProjectId(e.target.value)} style={field}>
              {projects.map(p => <option key={p.id} value={String(p.id)}>{p.name}</option>)}
            </select>
          </div>
          <div style={{ border: '1px solid var(--border)', borderRadius: 10, maxHeight: 260, overflowY: 'auto' }}>
            {items.map(item => (
              <label key={item.line} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '9px 12px', borderBottom: '1px solid var(--border)', cursor: 'pointer', fontSize: 13.5, color: 'var(--text)' }}>
                <input type="checkbox" checked={chosen.has(item.line)} style={{ accentColor: BLUE, width: 16, height: 16, marginTop: 2 }}
                  onChange={() => setChosen(prev => { const next = new Set(prev); if (next.has(item.line)) next.delete(item.line); else next.add(item.line); return next; })} />
                <span style={{ lineHeight: 1.45 }}>{item.text}</span>
              </label>
            ))}
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" onClick={onClose} style={ghostBtn}>Cancel</button>
            <button type="button" onClick={create} disabled={busy || !picked.length} data-make-tasks
              style={{ ...primaryBtn, opacity: busy || !picked.length ? 0.6 : 1 }}>
              {busy ? <Loader2 size={14} className="animate-spin" /> : <ListChecks size={14} />}
              Create {picked.length} task{picked.length === 1 ? '' : 's'}
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}

// ─── the editor on the right ──────────────────────────────────────────

function ToolButton({ label, shortcut, onClick, children, active }) {
  return (
    <button type="button" onMouseDown={e => e.preventDefault()} onClick={onClick}
      aria-label={label} title={shortcut ? `${label} (${shortcut})` : label}
      style={{ ...iconBtn, width: 30, height: 30, background: active ? SOFT : 'none', color: active ? BLUE : 'var(--text2)' }}
      onMouseEnter={e => { if (!active) e.currentTarget.style.background = 'var(--bg3)'; }}
      onMouseLeave={e => { if (!active) e.currentTarget.style.background = 'none'; }}>
      {children}
    </button>
  );
}

const Divider = () => <span aria-hidden="true" style={{ width: 1, height: 18, background: 'var(--border)', margin: '0 4px', flexShrink: 0 }} />;

function TagEditor({ tags, onChange, suggestions }) {
  const [adding, setAdding] = useState(false);
  const [value, setValue] = useState('');
  const add = (raw) => {
    const tag = raw.trim().replace(/^#+/, '').trim().slice(0, 30);
    setValue('');
    if (!tag) return;
    if (tags.some(t => t.toLowerCase() === tag.toLowerCase())) return;
    if (tags.length >= 10) { toast.error('Up to 10 tags per note.'); return; }
    onChange([...tags, tag]);
  };
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
      <Tag size={13} style={{ color: 'var(--text3)' }} aria-hidden="true" />
      {tags.map(t => (
        <span key={t} style={{ ...chip, paddingRight: 4, maxWidth: 200 }}>
          #{t}
          <button type="button" onClick={() => onChange(tags.filter(x => x !== t))} aria-label={`Remove tag ${t}`}
            style={{ border: 'none', background: 'none', color: 'var(--text3)', cursor: 'pointer', padding: 0, display: 'flex', minHeight: 0 }}>
            <X size={11} />
          </button>
        </span>
      ))}
      {adding ? (
        <>
          <input autoFocus value={value} list="nt-tag-suggestions" placeholder="Tag name" aria-label="New tag" id="nt-tag-input"
            onChange={e => { const v = e.target.value; if (v.endsWith(',')) add(v.slice(0, -1)); else setValue(v); }}
            onKeyDown={e => {
              if (e.key === 'Enter') { e.preventDefault(); add(value); }
              if (e.key === 'Escape') { setAdding(false); setValue(''); }
              if (e.key === 'Backspace' && !value && tags.length) onChange(tags.slice(0, -1));
            }}
            onBlur={() => { add(value); setAdding(false); }}
            style={{ ...field, width: 120, padding: '3px 8px', fontSize: 12, borderRadius: 20 }} />
          <datalist id="nt-tag-suggestions">
            {suggestions.filter(s => !tags.includes(s)).map(s => <option key={s} value={s} />)}
          </datalist>
        </>
      ) : (
        <button type="button" onClick={() => setAdding(true)} data-add-tag
          style={{ ...chip, border: `1px dashed ${SOFT_BORDER}`, background: 'none', color: 'var(--text3)', cursor: 'pointer', fontFamily: 'inherit', minHeight: 26 }}>
          <Plus size={10} /> {tags.length ? 'Tag' : 'Add a tag'}
        </button>
      )}
    </div>
  );
}

function NoteEditor({
  note, where, isGuest, wid, narrow, saveState, saveError, focusTarget, tagSuggestions,
  onEdit, onSaveNow, onBack, onTogglePin, onToggleShare, onTrash, onRestore, onDeleteForever, onDuplicate,
}) {
  const now = useNow(30000);
  const textareaRef = useRef(null);
  const titleRef = useRef(null);
  const [mode, setMode] = useState(() => localStorage.getItem('rtm-notepad-mode') || 'write');
  const [menuOpen, setMenuOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiPos, setAiPos] = useState(null);
  const [aiState, setAiState] = useState(null);
  const aiBtnRef = useRef(null);
  const menuBtnRef = useRef(null);
  const [tasksOpen, setTasksOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const mine = where === 'mine';
  const readOnly = !mine;
  const viewMode = readOnly ? 'preview' : (narrow && mode === 'split' ? 'write' : mode);
  const words = useMemo(() => wordCount(note.content), [note.content]);
  const { done, total } = useMemo(() => checklistCounts(note.content), [note.content]);
  const openItems = useMemo(() => (mine && !isGuest ? openChecklistItems(note.content).length : 0), [mine, isGuest, note.content]);

  useEffect(() => { setAiState(null); setConfirmDelete(false); setMenuOpen(false); setAiOpen(false); }, [note.id]);

  useEffect(() => {
    if (!focusTarget || focusTarget.id !== note.id) return;
    const t = setTimeout(() => {
      if (focusTarget.where === 'title') { titleRef.current?.focus(); return; }
      const ta = textareaRef.current;
      if (!ta) return;
      ta.focus();
      const at = Math.max(0, focusTarget.caret ?? ta.value.length);
      ta.setSelectionRange(at, at);
    }, 30);
    return () => clearTimeout(t);
  }, [focusTarget, note.id]);

  // The toolbar scrolls sideways on small screens, so the AI menu is placed
  // on the page next to its button instead of inside the toolbar.
  const toggleAi = () => {
    if (aiOpen) { setAiOpen(false); return; }
    const r = aiBtnRef.current?.getBoundingClientRect();
    if (r) setAiPos({ top: r.bottom + 6, left: Math.max(8, Math.min(r.left, window.innerWidth - 300)) });
    setAiOpen(true);
  };

  const chooseMode = (m) => { setMode(m); try { localStorage.setItem('rtm-notepad-mode', m); } catch { /* ignore */ } };
  const setContent = (content) => onEdit({ content });

  // ── formatting helpers (all go through the textarea so Ctrl+Z works) ──
  const withTextarea = (fn) => {
    if (viewMode === 'preview') chooseMode('write');
    setTimeout(() => { const ta = textareaRef.current; if (ta) fn(ta); }, viewMode === 'preview' ? 30 : 0);
  };

  const wrap = (before, after = before, placeholder = 'text') => withTextarea(ta => {
    const { selectionStart: s, selectionEnd: e, value } = ta;
    const selected = value.slice(s, e);
    if (selected && value.slice(s - before.length, s) === before && value.slice(e, e + after.length) === after) {
      replaceRange(ta, s - before.length, e + after.length, selected, s - before.length, e - before.length);
      return;
    }
    const body = selected || placeholder;
    replaceRange(ta, s, e, before + body + after, s + before.length, s + before.length + body.length);
  });

  const prefixLines = (kind) => withTextarea(ta => {
    const { selectionStart: s, selectionEnd: e, value } = ta;
    const lineStart = value.lastIndexOf('\n', s - 1) + 1;
    let lineEnd = value.indexOf('\n', e > s && value[e - 1] === '\n' ? e - 1 : e);
    if (lineEnd === -1) lineEnd = value.length;
    const lines = value.slice(lineStart, lineEnd).split('\n');
    const MATCH = {
      h1: /^#\s+/, h2: /^##\s+/, quote: /^>\s?/,
      bullet: /^(\s*)[-*+]\s+(?!\[[ xX]\])/, check: /^(\s*)[-*+]\s+\[[ xX]\]\s?/, number: /^(\s*)\d{1,9}[.)]\s+/,
    };
    const filled = lines.filter(l => l.trim());
    const all = filled.length > 0 && filled.every(l => MATCH[kind].test(l));
    let n = 0;
    const out = lines.map(l => {
      if (!l.trim() && lines.length > 1) return l;
      if (all) return l.replace(MATCH[kind], ['bullet', 'check', 'number'].includes(kind) ? '$1' : '');
      const indent = (l.match(/^\s*/) || [''])[0];
      const bare = l.replace(/^\s*/, '').replace(/^#{1,6}\s+/, '').replace(/^>\s?/, '').replace(/^([-*+]\s+(\[[ xX]\]\s?)?|\d{1,9}[.)]\s+)/, '');
      n += 1;
      if (kind === 'h1') return `# ${bare}`;
      if (kind === 'h2') return `## ${bare}`;
      if (kind === 'quote') return `> ${bare}`;
      if (kind === 'number') return `${indent}${n}. ${bare}`;
      if (kind === 'check') return `${indent}- [ ] ${bare}`;
      return `${indent}- ${bare}`;
    });
    const text = out.join('\n');
    if (s === e) replaceRange(ta, lineStart, lineEnd, text);
    else replaceRange(ta, lineStart, lineEnd, text, lineStart, lineStart + text.length);
  });

  const insertBlock = (block, caretOffset) => withTextarea(ta => {
    const { selectionStart: s, selectionEnd: e, value } = ta;
    const before = value.slice(0, s);
    const lead = !before ? '' : before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n';
    const text = `${lead}${block}\n`;
    const caret = s + lead.length + (caretOffset ?? block.length + 1);
    replaceRange(ta, s, e, text, caret, caret);
  });

  const codeBlock = () => withTextarea(ta => {
    const { selectionStart: s, selectionEnd: e, value } = ta;
    const selected = value.slice(s, e);
    const before = value.slice(0, s);
    const lead = !before || before.endsWith('\n') ? '' : '\n';
    const text = `${lead}\`\`\`\n${selected}\n\`\`\`\n`;
    const caret = s + lead.length + 4;
    replaceRange(ta, s, e, text, caret, caret + selected.length);
  });

  const link = () => withTextarea(ta => {
    const { selectionStart: s, selectionEnd: e, value } = ta;
    const selected = value.slice(s, e);
    if (/^https?:\/\/\S+$/.test(selected)) {
      replaceRange(ta, s, e, `[link text](${selected})`, s + 1, s + 10);
    } else if (selected) {
      const text = `[${selected}](https://)`;
      replaceRange(ta, s, e, text, s + selected.length + 3, s + text.length - 1);
    } else {
      replaceRange(ta, s, e, '[link text](https://)', s + 1, s + 10);
    }
  });

  const insertDate = () => withTextarea(ta => {
    const text = new Date().toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    replaceRange(ta, ta.selectionStart, ta.selectionEnd, text);
  });

  const onKeyDown = (e) => {
    const ta = e.currentTarget;
    const mod = e.metaKey || e.ctrlKey;
    if (mod && !e.altKey) {
      const k = e.key.toLowerCase();
      if (k === 's') { e.preventDefault(); onSaveNow(); return; }
      if (!e.shiftKey && k === 'b') { e.preventDefault(); wrap('**', '**', 'bold text'); return; }
      if (!e.shiftKey && k === 'i') { e.preventDefault(); wrap('*', '*', 'italic text'); return; }
      if (!e.shiftKey && k === 'k') { e.preventDefault(); link(); return; }
      if (e.shiftKey && k === 'x') { e.preventDefault(); wrap('~~', '~~', 'text'); return; }
      if (e.shiftKey && (k === '7' || k === '&')) { e.preventDefault(); prefixLines('number'); return; }
      if (e.shiftKey && (k === '8' || k === '*')) { e.preventDefault(); prefixLines('bullet'); return; }
      if (e.shiftKey && (k === '9' || k === '(')) { e.preventDefault(); prefixLines('check'); return; }
    }
    const { selectionStart: s, selectionEnd: end, value } = ta;
    const lineStart = value.lastIndexOf('\n', s - 1) + 1;
    if (e.key === 'Enter' && !e.shiftKey && !mod && !e.altKey && !e.nativeEvent.isComposing && s === end) {
      const m = LIST_PREFIX.exec(value.slice(lineStart, s));
      if (!m) return;
      e.preventDefault();
      const [, indent, marker, num, delim, rest] = m;
      let lineEnd = value.indexOf('\n', s);
      if (lineEnd === -1) lineEnd = value.length;
      if (!rest.trim() && !value.slice(s, lineEnd).trim()) {
        replaceRange(ta, lineStart, lineEnd, '');   // an empty item ends the list
        return;
      }
      let next = marker;
      if (num) next = `${Number(num) + 1}${delim} `;
      else if (/\[[ xX]\]/.test(marker)) next = `${marker[0]} [ ] `;
      replaceRange(ta, s, s, `\n${indent}${next}`);
      return;
    }
    if (e.key === 'Tab' && !mod && !e.altKey) {
      const lineEnd = value.indexOf('\n', s) === -1 ? value.length : value.indexOf('\n', s);
      const line = value.slice(lineStart, lineEnd);
      if (!LIST_PREFIX.test(line) || line.trimStart().startsWith('>')) return;  // Tab leaves the editor elsewhere
      e.preventDefault();
      if (e.shiftKey) {
        const remove = Math.min(2, (line.match(/^ */) || [''])[0].length);
        if (remove) replaceRange(ta, lineStart, lineStart + remove, '', Math.max(lineStart, s - remove), Math.max(lineStart, end - remove));
      } else {
        replaceRange(ta, lineStart, lineStart, '  ', s + 2, end + 2);
      }
    }
  };

  const toggleLine = (lineNo) => {
    const lines = (note.content || '').split('\n');
    const m = CHECK_ITEM.exec(lines[lineNo] || '');
    if (!m) return;
    lines[lineNo] = lines[lineNo].replace(/\[( |x|X)\]/, m[3] === ' ' ? '[x]' : '[ ]');
    setContent(lines.join('\n'));
  };

  // ── AI help ──
  const runAi = async (action) => {
    setAiOpen(false);
    const ta = textareaRef.current;
    let range = null;
    if (ta && viewMode !== 'preview' && ta.selectionEnd > ta.selectionStart) {
      range = { start: ta.selectionStart, end: ta.selectionEnd, text: ta.value.slice(ta.selectionStart, ta.selectionEnd) };
    }
    const source = range ? range.text : action === 'title' && note.title ? `${note.title}\n\n${note.content}` : note.content;
    if (!source?.trim()) { toast.error('Write something first, then ask the AI to help.'); return; }
    const meta = AI_ACTIONS.find(a => a.key === action);
    setAiState({ action, label: meta.label, loading: true, range });
    try {
      const res = await ai.write({ text: source, action });
      const data = unwrapData(res);
      let result = String(typeof data === 'string' ? data : data?.result || '').trim();
      if (action === 'bullets') result = result.replace(/^\s*[•●▪‣◦]\s*/gm, '- ');
      if (action === 'title') result = result.replace(/^#+\s*/, '').replace(/^["“']|["”']$/g, '').trim();
      if (!result) throw new Error('empty');
      setAiState({ action, label: meta.label, loading: false, result, source: data?.source, range });
    } catch (err) {
      setAiState({ action, label: meta.label, loading: false, error: errorText(err, "The AI couldn't answer just now. Try again."), range });
    }
  };

  const applyAi = (how) => {
    const { result, range, action } = aiState;
    if (action === 'title') { onEdit({ title: result.slice(0, 200) }); setAiState(null); toast.success('Title updated.'); return; }
    const content = note.content || '';
    const rangeStillThere = range && content.slice(range.start, range.end) === range.text;
    let start; let end; let text;
    if (how === 'replace') {
      if (rangeStillThere) { start = range.start; end = range.end; text = result; }
      else { start = 0; end = content.length; text = result; }
    } else {
      const at = rangeStillThere ? range.end : content.length;
      const before = content.slice(0, at);
      const lead = !before ? '' : before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n';
      start = at; end = at; text = `${lead}${result}\n`;
    }
    const ta = textareaRef.current;
    if (ta && viewMode !== 'preview') replaceRange(ta, start, end, text);
    else setContent(content.slice(0, start) + text + content.slice(end));
    setAiState(null);
  };

  const copyText = async () => {
    setMenuOpen(false);
    const body = note.title?.trim() ? `# ${note.title.trim()}\n\n${note.content || ''}` : note.content || '';
    try { await navigator.clipboard.writeText(body); toast.success('Copied to the clipboard.'); }
    catch { toast.error("Couldn't copy. Select the text and copy it instead."); }
  };

  const saveLabel = {
    saved: <><Check size={12} /> Saved</>,
    dirty: <>Editing…</>,
    saving: <><Loader2 size={12} className="animate-spin" /> Saving…</>,
    error: <><AlertCircle size={12} /> Not saved</>,
  }[saveState];

  const editorPane = (
    <textarea ref={textareaRef} id="nt-body" className="nt-plain" value={note.content || ''} onChange={e => setContent(e.target.value)} onKeyDown={onKeyDown}
      placeholder={'Start writing…\n\nTips: "# " makes a heading, "- " a list, "- [ ] " a checklist. Select text and use the toolbar or Ctrl+B, Ctrl+I, Ctrl+K.'}
      aria-label="Note text" spellCheck
      style={{
        flex: 1, width: '100%', height: '100%', border: 'none', outline: 'none', resize: 'none', background: 'transparent',
        color: 'var(--text)', fontFamily: 'inherit', fontSize: 14.5, lineHeight: 1.7, padding: '16px 22px 40px', boxSizing: 'border-box',
      }} />
  );
  const previewPane = (
    <div data-note-preview style={{ flex: 1, overflowY: 'auto', padding: '16px 22px 40px', minWidth: 0 }}>
      <Markdown source={note.content} onToggle={readOnly ? undefined : toggleLine}
        empty={<p style={{ color: 'var(--text3)', fontSize: 14, margin: 0 }}>{readOnly ? 'This note is empty.' : 'Nothing here yet. Switch to Write to start.'}</p>} />
    </div>
  );

  return (
    <div style={{ ...card, display: 'flex', flexDirection: 'column', minHeight: 0, height: '100%', overflow: 'hidden' }} data-note-editor={note.id}>
      {/* Title and actions */}
      <div style={{ padding: '14px 16px 0 18px', display: 'flex', alignItems: 'flex-start', gap: 8, flexWrap: narrow ? 'wrap' : 'nowrap' }}>
        {narrow && (
          <button type="button" onClick={onBack} aria-label="Back to notes" style={{ ...iconBtn, marginTop: 2 }}><ArrowLeft size={18} /></button>
        )}
        <input ref={titleRef} id="nt-title" value={note.title || ''} readOnly={readOnly} maxLength={200}
          onChange={e => onEdit({ title: e.target.value })}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); const ta = textareaRef.current; if (ta) { ta.focus(); ta.setSelectionRange(0, 0); } } }}
          placeholder={readOnly ? noteTitle(note) : 'Untitled note'} aria-label="Note title"
          style={{ flex: 1, minWidth: 0, order: narrow ? 2 : 0, flexBasis: narrow ? '100%' : 'auto', border: 'none', outline: 'none', background: 'transparent', color: 'var(--text)', fontSize: narrow ? 20 : 22, fontWeight: 800, fontFamily: 'inherit', padding: '2px 0', letterSpacing: '-0.01em' }} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0, position: 'relative', order: 1, marginLeft: 'auto' }}>
          {mine && (
            <>
              <button type="button" onClick={onTogglePin} aria-pressed={note.is_pinned} aria-label={note.is_pinned ? 'Unpin note' : 'Pin note to the top'}
                title={note.is_pinned ? 'Unpin' : 'Pin to the top of your list'}
                style={{ ...iconBtn, color: note.is_pinned ? BLUE : 'var(--text2)', background: note.is_pinned ? SOFT : 'none' }}>
                <Pin size={16} fill={note.is_pinned ? 'currentColor' : 'none'} />
              </button>
              <button type="button" onClick={onToggleShare} disabled={isGuest && !note.is_shared} data-share
                title={isGuest ? 'Guests can keep private notes but can’t share them' : note.is_shared ? 'Everyone in the workspace can read this. Click to make it private.' : 'Only you can see this. Click to share it with the workspace (read only).'}
                style={{
                  ...ghostBtn, padding: '6px 11px', opacity: isGuest && !note.is_shared ? 0.55 : 1, cursor: isGuest && !note.is_shared ? 'not-allowed' : 'pointer',
                  ...(note.is_shared ? { background: SOFT, color: BLUE_DARK, borderColor: SOFT_BORDER } : {}),
                }}>
                {note.is_shared ? <Users size={14} /> : <Lock size={14} />}
                {!narrow && (note.is_shared ? 'Shared' : 'Private')}
              </button>
            </>
          )}
          {where === 'trash' && (
            <>
              <button type="button" onClick={onRestore} style={ghostBtn} data-restore><RotateCcw size={14} /> Restore</button>
              {confirmDelete ? (
                <button type="button" onClick={onDeleteForever} onBlur={() => setConfirmDelete(false)} autoFocus data-delete-forever
                  style={{ ...ghostBtn, background: '#C62828', borderColor: '#C62828', color: '#fff' }}>
                  <Trash2 size={14} /> Delete for good?
                </button>
              ) : (
                <button type="button" onClick={() => setConfirmDelete(true)} style={ghostBtn}><Trash2 size={14} /> Delete</button>
              )}
            </>
          )}
          {where === 'shared' && (
            <button type="button" onClick={onDuplicate} style={primaryBtn} data-copy-note><CopyPlus size={14} /> Make a copy</button>
          )}
          <button ref={menuBtnRef} type="button" onClick={() => setMenuOpen(o => !o)} aria-label="More actions" aria-haspopup="menu" aria-expanded={menuOpen} style={iconBtn} data-note-menu>
            <MoreHorizontal size={18} />
          </button>
          <Popover open={menuOpen} onClose={() => setMenuOpen(false)} anchorRef={menuBtnRef} style={{ top: 38, right: 0 }}>
            {mine && openItems > 0 && (
              <button type="button" role="menuitem" style={menuItem} onClick={() => { setMenuOpen(false); setTasksOpen(true); }} data-menu-tasks
                onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg3)'; }} onMouseLeave={e => { e.currentTarget.style.background = 'none'; }}>
                <ListChecks size={15} style={{ color: BLUE }} /> Make tasks from checklist ({openItems})
              </button>
            )}
            {[
              { label: 'Copy text', Icon: Copy, run: copyText },
              { label: 'Download as Markdown', Icon: Download, run: () => { setMenuOpen(false); downloadNote(note); } },
              ...(where !== 'trash' ? [{ label: 'Make a copy', Icon: CopyPlus, run: () => { setMenuOpen(false); onDuplicate(); } }] : []),
            ].map(({ label, Icon, run }) => (
              <button key={label} type="button" role="menuitem" style={menuItem} onClick={run}
                onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg3)'; }} onMouseLeave={e => { e.currentTarget.style.background = 'none'; }}>
                <Icon size={15} style={{ color: 'var(--text3)' }} /> {label}
              </button>
            ))}
            {mine && (
              <>
                <div style={{ height: 1, background: 'var(--border)', margin: '4px 6px' }} />
                <button type="button" role="menuitem" style={menuItem} onClick={() => { setMenuOpen(false); onTrash(); }} data-menu-trash
                  onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg3)'; }} onMouseLeave={e => { e.currentTarget.style.background = 'none'; }}>
                  <Trash2 size={15} style={{ color: 'var(--text3)' }} /> Move to trash
                </button>
              </>
            )}
          </Popover>
        </div>
      </div>

      {/* Details line */}
      <div style={{ padding: '6px 18px 0', display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', fontSize: 12, color: 'var(--text3)' }}>
        {where === 'shared' && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--text2)', fontWeight: 600 }}>
            <Avatar user={{ full_name: note.owner_name, avatar_url: note.owner_avatar_url }} size={18} /> {note.owner_name}
          </span>
        )}
        <span title={fullDate(note.updated_at)}>Edited {timeAgo(note.updated_at, now)}</span>
        <span aria-hidden="true">·</span>
        <span>{words} word{words === 1 ? '' : 's'}{words > 200 ? ` · ${Math.round(words / 220)} min read` : ''}</span>
        {total > 0 && (<><span aria-hidden="true">·</span><span>{done} of {total} done</span></>)}
        {mine && (
          <span role="status" data-save-state={saveState} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, marginLeft: 'auto', color: saveState === 'error' ? '#C62828' : 'var(--text3)', fontWeight: 600 }}>
            {saveLabel}
            {saveState === 'error' && (
              <button type="button" onClick={onSaveNow} title={saveError}
                style={{ border: 'none', background: 'none', color: BLUE, fontWeight: 700, cursor: 'pointer', fontSize: 12, fontFamily: 'inherit', padding: '0 0 0 4px' }}>
                Retry
              </button>
            )}
          </span>
        )}
      </div>
      {mine && saveState === 'error' && saveError && (
        <div style={{ margin: '8px 18px 0', fontSize: 12, color: '#C62828' }}>{saveError}</div>
      )}

      {/* Tags */}
      <div style={{ padding: '10px 18px 0' }}>
        {mine ? (
          <TagEditor tags={note.tags || []} onChange={tags => onEdit({ tags })} suggestions={tagSuggestions} />
        ) : (note.tags || []).length > 0 && (
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{note.tags.map(t => <span key={t} style={chip}>#{t}</span>)}</div>
        )}
      </div>

      {where === 'shared' && (
        <div style={{ margin: '12px 18px 0', padding: '9px 12px', borderRadius: 10, background: SOFT, color: 'var(--text2)', fontSize: 12.5, display: 'flex', gap: 8, alignItems: 'center' }}>
          <Eye size={14} style={{ color: BLUE, flexShrink: 0 }} />
          {note.owner_name} shared this with the workspace. You can read it, or make a copy to change it.
        </div>
      )}
      {where === 'trash' && (
        <div style={{ margin: '12px 18px 0', padding: '9px 12px', borderRadius: 10, background: SOFT, color: 'var(--text2)', fontSize: 12.5, display: 'flex', gap: 8, alignItems: 'center' }}>
          <Trash2 size={14} style={{ color: BLUE, flexShrink: 0 }} />
          In the trash since {fullDate(note.trashed_at)}. It's deleted for good after 30 days. Restore it to change it.
        </div>
      )}

      {/* Toolbar */}
      {mine && (
        <div role="toolbar" aria-label="Formatting" style={{ margin: '12px 12px 0', padding: '4px 6px', borderRadius: 10, background: 'var(--bg3)', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 2, rowGap: 4, position: 'relative', flexShrink: 0 }}>
          <ToolButton label="Heading" onClick={() => prefixLines('h1')}><Heading1 size={16} /></ToolButton>
          <ToolButton label="Subheading" onClick={() => prefixLines('h2')}><Heading2 size={16} /></ToolButton>
          <Divider />
          <ToolButton label="Bold" shortcut="Ctrl+B" onClick={() => wrap('**', '**', 'bold text')}><Bold size={16} /></ToolButton>
          <ToolButton label="Italic" shortcut="Ctrl+I" onClick={() => wrap('*', '*', 'italic text')}><Italic size={16} /></ToolButton>
          <ToolButton label="Strikethrough" shortcut="Ctrl+Shift+X" onClick={() => wrap('~~', '~~', 'text')}><Strikethrough size={16} /></ToolButton>
          <ToolButton label="Inline code" onClick={() => wrap('`', '`', 'code')}><Code size={16} /></ToolButton>
          <ToolButton label="Link" shortcut="Ctrl+K" onClick={link}><Link2 size={16} /></ToolButton>
          <Divider />
          <ToolButton label="Bulleted list" shortcut="Ctrl+Shift+8" onClick={() => prefixLines('bullet')}><List size={16} /></ToolButton>
          <ToolButton label="Numbered list" shortcut="Ctrl+Shift+7" onClick={() => prefixLines('number')}><ListOrdered size={16} /></ToolButton>
          <ToolButton label="Checklist" shortcut="Ctrl+Shift+9" onClick={() => prefixLines('check')}><ListChecks size={16} /></ToolButton>
          <ToolButton label="Quote" onClick={() => prefixLines('quote')}><Quote size={16} /></ToolButton>
          <ToolButton label="Code block" onClick={codeBlock}><SquareCode size={16} /></ToolButton>
          <ToolButton label="Table" onClick={() => insertBlock('| Column 1 | Column 2 | Column 3 |\n| --- | --- | --- |\n|  |  |  |', 2)}><Table size={16} /></ToolButton>
          <ToolButton label="Divider" onClick={() => insertBlock('---')}><Minus size={16} /></ToolButton>
          <ToolButton label="Today's date" onClick={insertDate}><CalendarDays size={16} /></ToolButton>
          <Divider />
          <div style={{ position: 'relative' }}>
            <button ref={aiBtnRef} type="button" onMouseDown={e => e.preventDefault()} onClick={toggleAi} data-ai-button
              aria-haspopup="menu" aria-expanded={aiOpen}
              style={{ ...ghostBtn, padding: '5px 10px', background: aiOpen ? SOFT : 'var(--bg2)', color: BLUE_DARK, borderColor: SOFT_BORDER }}>
              <Sparkles size={14} style={{ color: BLUE }} /> AI help <ChevronDown size={12} />
            </button>
          </div>
          <span style={{ flex: 1 }} />
          <div role="radiogroup" aria-label="View" style={{ display: 'flex', gap: 2, background: 'var(--bg2)', borderRadius: 8, padding: 2, border: '1px solid var(--border)', flexShrink: 0 }}>
            {MODES.filter(m => !(m.wide && narrow)).map(({ key, label, Icon }) => (
              <button key={key} type="button" role="radio" aria-checked={viewMode === key} onClick={() => chooseMode(key)} title={label} aria-label={label} data-mode={key}
                style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 30, height: 26, borderRadius: 6, border: 'none', cursor: 'pointer', background: viewMode === key ? BLUE : 'transparent', color: viewMode === key ? '#fff' : 'var(--text2)' }}>
                <Icon size={14} />
              </button>
            ))}
          </div>
        </div>
      )}
      {mine && (
        <div>
          <Popover open={aiOpen} onClose={() => setAiOpen(false)} anchorRef={aiBtnRef}
            style={{ position: 'fixed', top: aiPos?.top ?? 120, left: aiPos?.left ?? 16, width: 290 }}>
            <div style={{ padding: '6px 10px 8px', fontSize: 11.5, color: 'var(--text3)', lineHeight: 1.45 }}>
              Works on the text you select, or the whole note when nothing is selected.
            </div>
            {AI_ACTIONS.map(({ key, label, desc, Icon }) => (
              <button key={key} type="button" role="menuitem" onClick={() => runAi(key)} data-ai-action={key}
                style={{ ...menuItem, alignItems: 'flex-start' }}
                onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg3)'; }} onMouseLeave={e => { e.currentTarget.style.background = 'none'; }}>
                <Icon size={15} style={{ color: BLUE, marginTop: 2, flexShrink: 0 }} />
                <span>
                  <span style={{ display: 'block', fontWeight: 600 }}>{label}</span>
                  <span style={{ display: 'block', fontSize: 11.5, color: 'var(--text3)' }}>{desc}</span>
                </span>
              </button>
            ))}
          </Popover>
        </div>
      )}

      {/* AI result */}
      {aiState && (
        <div data-ai-result style={{ margin: '10px 12px 0', border: `1px solid ${SOFT_BORDER}`, borderRadius: 12, background: 'rgba(25,118,210,0.04)', padding: '10px 12px', flexShrink: 0, maxHeight: '38%', display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
            <Sparkles size={14} style={{ color: BLUE }} />
            <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text)' }}>{aiState.label}</span>
            <span style={{ fontSize: 11.5, color: 'var(--text3)' }}>· {aiState.range ? 'selected text' : 'whole note'}</span>
            <span style={{ flex: 1 }} />
            <button type="button" onClick={() => setAiState(null)} aria-label="Close AI result" style={{ ...iconBtn, width: 26, height: 26 }}><X size={14} /></button>
          </div>
          {aiState.loading ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--text3)', padding: '6px 0' }}>
              <Loader2 size={14} className="animate-spin" /> Writing…
            </div>
          ) : aiState.error ? (
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 13, color: 'var(--text2)', padding: '4px 0', lineHeight: 1.5 }}>
              <AlertCircle size={15} style={{ color: '#C62828', flexShrink: 0, marginTop: 2 }} /> <span data-ai-error>{aiState.error}</span>
            </div>
          ) : (
            <>
              <div style={{ overflowY: 'auto', fontSize: 13.5, background: 'var(--bg2)', borderRadius: 8, padding: '8px 12px', border: '1px solid var(--border)' }}>
                {aiState.action === 'title'
                  ? <div style={{ fontWeight: 700, color: 'var(--text)', fontSize: 15 }}>{aiState.result}</div>
                  : <Markdown source={aiState.result} style={{ fontSize: 13.5 }} />}
              </div>
              {aiState.source === 'rules' && (
                <div style={{ fontSize: 11.5, color: 'var(--text3)', marginTop: 6 }}>Made without AI (the AI isn't set up on this server), by splitting your text into lines.</div>
              )}
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                {aiState.action === 'title' ? (
                  <button type="button" onClick={() => applyAi('replace')} style={primaryBtn} data-ai-apply><Check size={14} /> Use as title</button>
                ) : (
                  <>
                    <button type="button" onClick={() => applyAi('replace')} style={primaryBtn} data-ai-apply>
                      <Check size={14} /> {aiState.range ? 'Replace selection' : 'Replace note'}
                    </button>
                    <button type="button" onClick={() => applyAi('insert')} style={ghostBtn} data-ai-insert><Plus size={14} /> Insert below</button>
                  </>
                )}
                <button type="button" style={ghostBtn}
                  onClick={async () => { try { await navigator.clipboard.writeText(aiState.result); toast.success('Copied.'); } catch { toast.error("Couldn't copy."); } }}>
                  <Copy size={14} /> Copy
                </button>
                <button type="button" onClick={() => setAiState(null)} style={ghostBtn}>Discard</button>
              </div>
            </>
          )}
        </div>
      )}

      {/* Body */}
      <div style={{ flex: 1, minHeight: 0, display: 'flex', marginTop: 4 }}>
        {viewMode === 'write' && editorPane}
        {viewMode === 'preview' && previewPane}
        {viewMode === 'split' && (
          <>
            <div style={{ flex: 1, minWidth: 0, display: 'flex', borderRight: '1px solid var(--border)' }}>{editorPane}</div>
            {previewPane}
          </>
        )}
      </div>

      <TasksFromChecklist open={tasksOpen} onClose={() => setTasksOpen(false)} note={note} wid={wid} />
    </div>
  );
}

// ─── empty editor: pick a template ────────────────────────────────────

function StartPanel({ onCreate, creating, isEmpty, narrow }) {
  return (
    <div style={{ ...card, height: '100%', overflowY: 'auto', padding: narrow ? 18 : '40px 32px', boxSizing: 'border-box' }} data-start-panel>
      <div style={{ maxWidth: 620, margin: '0 auto', textAlign: 'center' }}>
        <div style={{ width: 64, height: 64, borderRadius: 18, background: SOFT, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: 14 }}>
          <StickyNote size={30} style={{ color: BLUE }} />
        </div>
        <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: 'var(--text)' }}>{isEmpty ? 'Your notepad is empty' : 'Pick a note, or start a new one'}</h2>
        <p style={{ margin: '6px auto 22px', fontSize: 13.5, color: 'var(--text3)', maxWidth: 460, lineHeight: 1.6 }}>
          Notes are private to you. Share one with the workspace when you want others to read it.
          Checklists can become tasks, and AI help can tidy up what you write.
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: 10, textAlign: 'left' }}>
          {NOTE_TEMPLATES.map(t => (
            <button key={t.key} type="button" disabled={creating} onClick={() => onCreate(t)} data-template={t.key}
              style={{ ...card, padding: '14px 14px 12px', cursor: creating ? 'wait' : 'pointer', fontFamily: 'inherit', textAlign: 'left', display: 'grid', gap: 6, transition: 'border-color .15s, transform .15s' }}
              onMouseEnter={e => { e.currentTarget.style.borderColor = BLUE; e.currentTarget.style.transform = 'translateY(-1px)'; }}
              onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.transform = 'none'; }}>
              <span style={{ width: 32, height: 32, borderRadius: 9, background: SOFT, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                <t.Icon size={16} style={{ color: BLUE }} />
              </span>
              <span style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text)' }}>{t.label}</span>
              <span style={{ fontSize: 12, color: 'var(--text3)', lineHeight: 1.45 }}>{t.desc}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── the page ─────────────────────────────────────────────────────────

export default function Notepad() {
  const { activeWorkspace } = useStore();
  const wid = activeWorkspace?.id;
  const isGuest = activeWorkspace?.role === 'viewer';
  const location = useLocation();
  const navigate = useNavigate();
  const narrow = useMediaQuery('(max-width: 860px)');
  const now = useNow(60000);

  const [lists, setLists] = useState({ mine: [], shared: [], trash: [] });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [scope, setScope] = useState('mine');
  const [selectedId, setSelectedId] = useState(null);
  const [query, setQuery] = useState('');
  const [tagFilter, setTagFilter] = useState('');
  const [sort, setSort] = useState(() => localStorage.getItem('rtm-notepad-sort') || 'edited');
  const [pane, setPane] = useState('list');
  const [creating, setCreating] = useState(false);
  const [newMenu, setNewMenu] = useState(false);
  const [focusTarget, setFocusTarget] = useState(null);
  const [saveState, setSaveState] = useState('saved');
  const [saveError, setSaveError] = useState('');
  const [confirmEmpty, setConfirmEmpty] = useState(false);
  const [oldNotes, setOldNotes] = useState(() => browserOnlyNotes());
  const [moving, setMoving] = useState(false);

  const listsRef = useRef(lists);
  listsRef.current = lists;
  const selectedRef = useRef(selectedId);
  selectedRef.current = selectedId;
  const pendingRef = useRef(new Map());
  const timerRef = useRef(null);
  const chainRef = useRef(Promise.resolve());
  const searchRef = useRef(null);
  const newBtnRef = useRef(null);

  const patchNote = useCallback((id, fields) => {
    setLists(ls => ({ ...ls, mine: ls.mine.map(n => (n.id === id ? { ...n, ...fields } : n)) }));
  }, []);

  // ── saving: edits are queued per note and sent shortly after typing stops ──
  const flush = useCallback(() => {
    clearTimeout(timerRef.current);
    const pending = pendingRef.current;
    if (!pending.size) return chainRef.current;
    const jobs = [...pending.entries()];
    pending.clear();
    chainRef.current = chainRef.current.then(async () => {
      setSaveState('saving');
      let failure = '';
      for (const [id, fields] of jobs) {
        try {
          const res = await notesApi.update(id, fields);
          const saved = unwrapData(res);
          if (saved) patchNote(id, { updated_at: saved.updated_at, ...(fields.tags ? { tags: saved.tags } : {}) });
          if (res?.message) toast.success(res.message, { id: `note-share-${id}` });
        } catch (err) {
          const status = err?.response?.status;
          const msg = errorText(err, "Couldn't save. Check your connection, then retry.");
          if (status === 404) {
            setLists(ls => ({ ...ls, mine: ls.mine.filter(n => n.id !== id) }));
            toast.error('That note was deleted somewhere else.');
            continue;
          }
          const { is_shared: shared, is_pinned: pinned, ...text } = fields;
          if (status && status < 500 && (shared !== undefined || pinned !== undefined)) {
            patchNote(id, { ...(shared !== undefined ? { is_shared: !shared } : {}), ...(pinned !== undefined ? { is_pinned: !pinned } : {}) });
            toast.error(msg);
          }
          if (Object.keys(text).length) {
            pending.set(id, { ...text, ...(pending.get(id) || {}) });
            failure = msg;
          }
        }
      }
      if (failure) { setSaveState('error'); setSaveError(failure); }
      else { setSaveError(''); setSaveState(pending.size ? 'dirty' : 'saved'); }
    });
    return chainRef.current;
  }, [patchNote]);

  const editNote = useCallback((id, fields) => {
    patchNote(id, fields);
    const pending = pendingRef.current;
    pending.set(id, { ...(pending.get(id) || {}), ...fields });
    setSaveState('dirty');
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => flush(), SAVE_DELAY);
  }, [flush, patchNote]);

  useEffect(() => {
    const onBeforeUnload = (e) => {
      if (!pendingRef.current.size) return;
      flush();
      e.preventDefault();
      e.returnValue = '';
    };
    const onHide = () => { if (document.visibilityState === 'hidden') flush(); };
    window.addEventListener('beforeunload', onBeforeUnload);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      document.removeEventListener('visibilitychange', onHide);
      flush();
    };
  }, [flush]);

  // A note left completely empty isn't worth keeping.
  const discardIfEmpty = useCallback((id) => {
    const note = listsRef.current.mine.find(n => n.id === id);
    if (!note || note.title?.trim() || note.content?.trim() || note.tags?.length || note.is_shared) return;
    pendingRef.current.delete(id);
    setLists(ls => ({ ...ls, mine: ls.mine.filter(n => n.id !== id) }));
    chainRef.current = chainRef.current.then(() => notesApi.remove(id).catch(() => {}));
  }, []);

  const openNote = useCallback((id) => {
    const prev = selectedRef.current;
    if (prev != null && prev !== id) { discardIfEmpty(prev); flush(); }
    setSelectedId(id);
    setPane('editor');
  }, [discardIfEmpty, flush]);

  // ── loading ──
  const load = useCallback(async () => {
    if (!wid) return;
    setLoadError('');
    try {
      const [mine, shared, trash] = await Promise.all(
        ['mine', 'shared', 'trash'].map(s => notesApi.list(wid, { scope: s }).then(res => unwrapData(res) || [])),
      );
      setLists({ mine, shared, trash });
    } catch (err) {
      setLoadError(errorText(err, "Couldn't load your notes."));
    } finally {
      setLoading(false);
    }
  }, [wid]);

  useEffect(() => {
    flush();
    setLoading(true);
    setSelectedId(null);
    setPane('list');
    setQuery('');
    setTagFilter('');
    load();
  }, [load]); // eslint-disable-line react-hooks/exhaustive-deps

  // Shared notes change while you're away; pick them up when you come back.
  useEffect(() => {
    if (!wid) return undefined;
    const onFocus = () => {
      notesApi.list(wid, { scope: 'shared' }).then(res => setLists(ls => ({ ...ls, shared: unwrapData(res) || [] }))).catch(() => {});
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [wid]);

  // /notepad?note=12 opens that note (links from search and the dashboard).
  useEffect(() => {
    if (loading) return;
    const params = new URLSearchParams(location.search);
    const id = Number(params.get('note'));
    if (!id) return;
    const where = ['mine', 'shared', 'trash'].find(k => lists[k].some(n => n.id === id));
    if (where) { setScope(where); openNote(id); }
    else toast.error('That note was deleted, or it isn’t shared with you.');
    params.delete('note');
    navigate({ pathname: location.pathname, search: params.toString() ? `?${params}` : '' }, { replace: true });
  }, [loading, location.search]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keyboard: "/" jumps to search, Alt+N starts a note.
  useEffect(() => {
    const onKey = (e) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;
      if (e.key === '/' && !typing) { e.preventDefault(); searchRef.current?.focus(); }
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'n') { e.preventDefault(); createNote(NOTE_TEMPLATES[0]); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }); // re-bound each render so it sees the current state

  // ── actions ──
  const createNote = async (template) => {
    if (!wid || creating) return;
    setNewMenu(false);
    setCreating(true);
    const prev = selectedRef.current;
    if (prev != null) { discardIfEmpty(prev); flush(); }
    try {
      const built = template.build();
      const caret = built.content.indexOf('{cursor}');
      const content = built.content.replace('{cursor}', '');
      const res = await notesApi.create({ workspace: wid, title: built.title, content, tags: built.tags || [] });
      const note = unwrapData(res);
      setLists(ls => ({ ...ls, mine: [note, ...ls.mine] }));
      setScope('mine');
      setQuery('');
      setTagFilter('');
      setSelectedId(note.id);
      setPane('editor');
      setFocusTarget({ id: note.id, where: built.title ? 'body' : 'title', caret: caret >= 0 ? caret : undefined });
    } catch (err) {
      toast.error(errorText(err, "Couldn't create the note."));
    } finally {
      setCreating(false);
    }
  };
  // /notepad?new=1 (quick search's "New note") starts a blank note.
  useLinkParam('new', () => createNote(NOTE_TEMPLATES[0]), !loading && !!wid);

  const moveOut = (from, id) => setLists(ls => ({ ...ls, [from]: ls[from].filter(n => n.id !== id) }));

  const trashNote = async (id) => {
    await flush();
    try {
      const res = await notesApi.trash(id);
      const note = unwrapData(res);
      setLists(ls => ({ ...ls, mine: ls.mine.filter(n => n.id !== id), trash: [note, ...ls.trash] }));
      setSelectedId(null);
      setPane('list');
      toast(t => (
        <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          Moved to trash.
          <button type="button" onClick={() => { toast.dismiss(t.id); restoreNote(id, true); }}
            style={{ border: 'none', background: 'none', color: BLUE, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
            Undo
          </button>
        </span>
      ), { duration: 6000 });
    } catch (err) {
      toast.error(errorText(err, "Couldn't move it to the trash."));
    }
  };

  const restoreNote = async (id, reopen = false) => {
    try {
      const res = await notesApi.restore(id);
      const note = unwrapData(res);
      setLists(ls => ({ ...ls, trash: ls.trash.filter(n => n.id !== id), mine: [note, ...ls.mine.filter(n => n.id !== id)] }));
      if (reopen) { setScope('mine'); setSelectedId(id); setPane('editor'); }
      else { setSelectedId(null); setPane('list'); toast.success('Restored to My notes.'); }
    } catch (err) {
      toast.error(errorText(err, "Couldn't restore it."));
    }
  };

  const deleteForever = async (id) => {
    try {
      await notesApi.remove(id);
      moveOut('trash', id);
      setSelectedId(null);
      setPane('list');
      toast.success('Deleted for good.');
    } catch (err) {
      toast.error(errorText(err, "Couldn't delete it."));
    }
  };

  const emptyTrash = async () => {
    setConfirmEmpty(false);
    try {
      const res = await notesApi.emptyTrash(wid);
      setLists(ls => ({ ...ls, trash: [] }));
      setSelectedId(null);
      toast.success(res?.message || 'Trash emptied.');
    } catch (err) {
      toast.error(errorText(err, "Couldn't empty the trash."));
    }
  };

  const duplicateNote = async (id) => {
    await flush();
    try {
      const res = await notesApi.duplicate(id);
      const note = unwrapData(res);
      setLists(ls => ({ ...ls, mine: [note, ...ls.mine] }));
      setScope('mine');
      setSelectedId(note.id);
      setPane('editor');
      toast.success(res?.message || 'Copied to your notes.');
    } catch (err) {
      toast.error(errorText(err, "Couldn't copy the note."));
    }
  };

  const moveOldNotes = async () => {
    setMoving(true);
    const left = [...oldNotes];
    const added = [];
    while (left.length) {
      try {
        const res = await notesApi.create({ workspace: wid, ...browserNoteToNote(left[0]) });
        added.push(unwrapData(res));
        left.shift();
      } catch (err) {
        toast.error(errorText(err, "Couldn't move every note. Try again."));
        break;
      }
    }
    keepBrowserOnlyNotes(left);
    setOldNotes(left);
    setLists(ls => ({ ...ls, mine: [...added, ...ls.mine] }));
    setMoving(false);
    if (!left.length) toast.success(`Moved ${added.length} note${added.length === 1 ? '' : 's'}. They're saved to your account now.`);
  };

  // ── what the list shows ──
  const selected = useMemo(() => {
    if (selectedId == null) return null;
    for (const where of ['mine', 'shared', 'trash']) {
      const note = lists[where].find(n => n.id === selectedId);
      if (note) return { note, where };
    }
    return null;
  }, [lists, selectedId]);

  const tagCounts = useMemo(() => {
    const counts = new Map();
    for (const n of lists[scope] || []) for (const t of n.tags || []) counts.set(t, (counts.get(t) || 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [lists, scope]);
  const allMyTags = useMemo(() => [...new Set(lists.mine.flatMap(n => n.tags || []))].sort(), [lists.mine]);

  const visible = useMemo(() => {
    let list = lists[scope] || [];
    const q = query.trim().toLowerCase();
    if (q) list = list.filter(n => `${n.title}\n${n.content}\n${(n.tags || []).join(' ')}\n${n.owner_name || ''}`.toLowerCase().includes(q));
    if (tagFilter) list = list.filter(n => (n.tags || []).some(t => t.toLowerCase() === tagFilter.toLowerCase()));
    const time = (n, f) => new Date(n[f] || 0).getTime();
    let cmp;
    if (scope === 'trash') cmp = (a, b) => time(b, 'trashed_at') - time(a, 'trashed_at');
    else if (sort === 'title') {
      const titles = new Map(list.map(n => [n.id, noteTitle(n)]));
      cmp = (a, b) => titles.get(a.id).localeCompare(titles.get(b.id), undefined, { sensitivity: 'base' });
    }
    else if (sort === 'created') cmp = (a, b) => time(b, 'created_at') - time(a, 'created_at');
    else cmp = (a, b) => time(b, 'updated_at') - time(a, 'updated_at');
    const pins = scope === 'mine';
    return [...list].sort((a, b) => (pins ? Number(b.is_pinned) - Number(a.is_pinned) : 0) || cmp(a, b));
  }, [lists, scope, query, tagFilter, sort]);

  if (!wid) {
    return (
      <div className="p-4 md:p-6" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
        <div style={{ ...card, padding: 32, textAlign: 'center', color: 'var(--text3)' }}>Choose a workspace to see your notes.</div>
      </div>
    );
  }

  const changeScope = (key) => { setScope(key); setTagFilter(''); setConfirmEmpty(false); };
  const showList = !narrow || pane === 'list';
  const showEditor = !narrow || pane === 'editor';

  return (
    <div className="p-4 md:p-6" style={{ background: 'var(--bg)', minHeight: '100vh', display: 'grid', gap: 14, alignContent: 'start' }}>
      {/* The app styles every textarea as a grey field; the note body is a page. */}
      <style>{'textarea.nt-plain{background:transparent!important}'}</style>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 220 }}>
          <h1 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 10, fontSize: 22, fontWeight: 800, color: 'var(--text)' }}>
            <StickyNote size={22} style={{ color: BLUE }} /> Notepad
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text3)' }}>
            Your own notes, saved as you type. Share one when the team should read it.
          </p>
        </div>
        <div style={{ position: 'relative', display: 'flex' }}>
          <button type="button" onClick={() => createNote(NOTE_TEMPLATES[0])} disabled={creating} data-new-note
            title="New note (Alt+N)" style={{ ...primaryBtn, borderRadius: '9px 0 0 9px', padding: '9px 14px', opacity: creating ? 0.7 : 1 }}>
            {creating ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />} New note
          </button>
          <button ref={newBtnRef} type="button" onClick={() => setNewMenu(o => !o)} aria-label="Start from a template" aria-haspopup="menu" aria-expanded={newMenu} data-new-menu
            style={{ ...primaryBtn, borderRadius: '0 9px 9px 0', padding: '9px 9px', marginLeft: 1, background: BLUE_DARK }}>
            <ChevronDown size={15} />
          </button>
          <Popover open={newMenu} onClose={() => setNewMenu(false)} anchorRef={newBtnRef} style={{ top: 44, right: 0, width: 270 }}>
            <div style={{ padding: '4px 10px 6px', fontSize: 11, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Start from</div>
            {NOTE_TEMPLATES.map(t => (
              <button key={t.key} type="button" role="menuitem" onClick={() => createNote(t)} style={{ ...menuItem, alignItems: 'flex-start' }} data-template-menu={t.key}
                onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg3)'; }} onMouseLeave={e => { e.currentTarget.style.background = 'none'; }}>
                <t.Icon size={15} style={{ color: BLUE, marginTop: 2, flexShrink: 0 }} />
                <span>
                  <span style={{ display: 'block', fontWeight: 600 }}>{t.label}</span>
                  <span style={{ display: 'block', fontSize: 11.5, color: 'var(--text3)' }}>{t.desc}</span>
                </span>
              </button>
            ))}
          </Popover>
        </div>
      </div>

      {oldNotes.length > 0 && (
        <div data-old-notes style={{ ...card, padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', borderColor: SOFT_BORDER, background: 'rgba(25,118,210,0.05)' }}>
          <StickyNote size={18} style={{ color: BLUE, flexShrink: 0 }} />
          <span style={{ flex: 1, minWidth: 220, fontSize: 13, color: 'var(--text2)', lineHeight: 1.5 }}>
            <strong style={{ color: 'var(--text)' }}>{oldNotes.length} note{oldNotes.length === 1 ? ' is' : 's are'} only saved in this browser</strong> (from the old Quick Notes card).
            Move {oldNotes.length === 1 ? 'it' : 'them'} here so {oldNotes.length === 1 ? 'it’s' : 'they’re'} backed up and on every device.
          </span>
          <button type="button" onClick={moveOldNotes} disabled={moving} style={primaryBtn} data-move-old>
            {moving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />} Move to my notes
          </button>
        </div>
      )}

      <div style={{
        display: 'grid', gridTemplateColumns: narrow ? '1fr' : 'minmax(270px, 330px) 1fr', gap: 14,
        height: narrow ? 'calc(100vh - 170px)' : 'calc(100vh - 175px)', minHeight: 520,
      }}>
        {showList && (
          <div style={{ ...card, display: 'flex', flexDirection: 'column', minHeight: 0, overflow: 'hidden' }} data-note-list>
            <div role="tablist" aria-label="Notes" style={{ display: 'flex', gap: 2, padding: 6, borderBottom: '1px solid var(--border)' }}>
              {SCOPES.map(({ key, label }) => {
                const count = lists[key].length;
                const on = scope === key;
                return (
                  <button key={key} type="button" role="tab" aria-selected={on} onClick={() => changeScope(key)} data-scope={key}
                    style={{ flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5, padding: '7px 4px', borderRadius: 8, border: 'none', cursor: 'pointer', fontFamily: 'inherit', fontSize: 12, fontWeight: 700, background: on ? SOFT : 'transparent', color: on ? BLUE_DARK : 'var(--text3)', whiteSpace: 'nowrap' }}>
                    {key === 'trash' && <Trash2 size={12} />}{label}
                    {count > 0 && <span style={{ fontSize: 10.5, fontWeight: 700, padding: '0 6px', borderRadius: 10, background: on ? BLUE : 'var(--bg3)', color: on ? '#fff' : 'var(--text3)' }}>{count}</span>}
                  </button>
                );
              })}
            </div>
            <div style={{ padding: '10px 10px 6px', display: 'grid', gap: 8 }}>
              <div style={{ position: 'relative' }}>
                <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
                <input ref={searchRef} value={query} onChange={e => setQuery(e.target.value)} placeholder="Search notes  ( / )" aria-label="Search notes" id="nt-search"
                  style={{ ...field, paddingLeft: 32, paddingRight: query ? 30 : 11 }} />
                {query && (
                  <button type="button" onClick={() => setQuery('')} aria-label="Clear search"
                    style={{ position: 'absolute', right: 6, top: '50%', transform: 'translateY(-50%)', border: 'none', background: 'none', color: 'var(--text3)', cursor: 'pointer', display: 'flex' }}>
                    <X size={14} />
                  </button>
                )}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                {scope !== 'trash' ? (
                  <select value={sort} onChange={e => { setSort(e.target.value); try { localStorage.setItem('rtm-notepad-sort', e.target.value); } catch { /* ignore */ } }}
                    aria-label="Sort notes" style={{ ...field, width: 'auto', padding: '5px 8px', fontSize: 12 }}>
                    {SORTS.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
                  </select>
                ) : (
                  <span style={{ fontSize: 12, color: 'var(--text3)' }}>Deleted for good after 30 days</span>
                )}
                <span style={{ flex: 1 }} />
                {scope === 'trash' && lists.trash.length > 0 && (confirmEmpty ? (
                  <button type="button" onClick={emptyTrash} onBlur={() => setConfirmEmpty(false)} autoFocus data-empty-trash-confirm
                    style={{ ...ghostBtn, padding: '5px 10px', background: '#C62828', borderColor: '#C62828', color: '#fff' }}>Empty for good?</button>
                ) : (
                  <button type="button" onClick={() => setConfirmEmpty(true)} style={{ ...ghostBtn, padding: '5px 10px' }} data-empty-trash>Empty trash</button>
                ))}
              </div>
              {tagCounts.length > 0 && (
                <div style={{ display: 'flex', gap: 5, overflowX: 'auto', paddingBottom: 2 }} aria-label="Filter by tag">
                  {tagCounts.slice(0, 20).map(([t, c]) => {
                    const on = tagFilter.toLowerCase() === t.toLowerCase();
                    return (
                      <button key={t} type="button" onClick={() => setTagFilter(on ? '' : t)} aria-pressed={on} data-tag-filter={t}
                        style={{ ...chip, cursor: 'pointer', border: 'none', fontFamily: 'inherit', flexShrink: 0, minHeight: 26, background: on ? BLUE : SOFT, color: on ? '#fff' : 'var(--text2)' }}>
                        #{t} <span style={{ opacity: 0.7 }}>{c}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            <div style={{ flex: 1, overflowY: 'auto', padding: '2px 6px 8px' }}>
              {loading ? (
                <div style={{ padding: 30, display: 'flex', justifyContent: 'center' }}><LoadingSpinner size={18} /></div>
              ) : loadError ? (
                <div style={{ padding: 20, textAlign: 'center', fontSize: 13, color: 'var(--text2)' }}>
                  {loadError}
                  <div><button type="button" onClick={load} style={{ ...ghostBtn, marginTop: 10 }}>Try again</button></div>
                </div>
              ) : visible.length === 0 ? (
                <div style={{ padding: '28px 16px', textAlign: 'center', fontSize: 13, color: 'var(--text3)', lineHeight: 1.6 }} data-list-empty>
                  {query || tagFilter ? 'No notes match.' : {
                    mine: 'No notes yet. Start one with “New note”.',
                    shared: 'Nobody has shared a note with the workspace yet.',
                    trash: 'The trash is empty.',
                  }[scope]}
                </div>
              ) : (
                visible.map(n => <NoteRow key={n.id} note={n} scope={scope} active={n.id === selectedId} onOpen={openNote} now={now} />)
              )}
            </div>
          </div>
        )}

        {showEditor && (
          <div style={{ minHeight: 0, minWidth: 0 }}>
            {selected ? (
              <NoteEditor
                key={selected.note.id}
                note={selected.note}
                where={selected.where}
                isGuest={isGuest}
                wid={wid}
                narrow={narrow}
                saveState={saveState}
                saveError={saveError}
                focusTarget={focusTarget}
                tagSuggestions={allMyTags}
                onEdit={fields => editNote(selected.note.id, fields)}
                onSaveNow={() => flush()}
                onBack={() => { discardIfEmpty(selected.note.id); flush(); setPane('list'); setSelectedId(null); }}
                onTogglePin={() => { editNote(selected.note.id, { is_pinned: !selected.note.is_pinned }); flush(); }}
                onToggleShare={() => { editNote(selected.note.id, { is_shared: !selected.note.is_shared }); flush(); }}
                onTrash={() => trashNote(selected.note.id)}
                onRestore={() => restoreNote(selected.note.id)}
                onDeleteForever={() => deleteForever(selected.note.id)}
                onDuplicate={() => duplicateNote(selected.note.id)}
              />
            ) : (
              <StartPanel onCreate={createNote} creating={creating} isEmpty={!loading && lists.mine.length === 0} narrow={narrow} />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
