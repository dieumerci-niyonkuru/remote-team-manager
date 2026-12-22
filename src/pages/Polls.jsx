import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import {
  BarChart3, Check, Clock, EyeOff, Loader2, Lock, ListChecks, MoreHorizontal, Pencil, Plus, Square,
  Trash2, Upload, X, Circle, CheckCircle2, CheckSquare, Ban,
} from 'lucide-react';
import { useStore } from '../store';
import { polls as pollsApi, unwrapData } from '../services/api';
import errorText from '../utils/errorText';
import useLinkParam from '../hooks/useLinkParam';
import Avatar from '../components/common/Avatar';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { Modal } from '../components/common/Modal';

const BLUE = '#1976D2';
const DARK = '#0D47A1';
const SOFT = 'rgba(25,118,210,0.08)';
const SOFT_BORDER = 'rgba(25,118,210,0.22)';
const RED = '#C62828';
const MAX_OPTIONS = 10;
const REFRESH_MS = 30000;

const card = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 14 };
const field = {
  width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 9, padding: '9px 11px',
  color: 'var(--text)', fontSize: 13.5, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box',
};
const ghostBtn = {
  display: 'inline-flex', alignItems: 'center', gap: 6, padding: '7px 12px', borderRadius: 9,
  border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--text2)', fontSize: 12.5,
  fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
};
const primaryBtn = { ...ghostBtn, border: `1px solid ${BLUE}`, background: BLUE, color: '#fff' };
const chip = {
  display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 600, padding: '2px 8px',
  borderRadius: 20, background: SOFT, color: 'var(--text2)', whiteSpace: 'nowrap',
};
const label = { display: 'block', fontSize: 12, fontWeight: 700, color: 'var(--text2)', marginBottom: 6 };

// ─── time words ───────────────────────────────────────────────────────

const timeOf = d => d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
const sameDay = (a, b) => a.toDateString() === b.toDateString();

function ago(iso, now) {
  const mins = Math.round((now - new Date(iso).getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'yesterday';
  if (days < 7) return `${days} days ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

function whenText(iso, now) {
  const d = new Date(iso);
  const today = new Date(now);
  const tomorrow = new Date(now + 86400000);
  if (sameDay(d, today)) return `today at ${timeOf(d)}`;
  if (sameDay(d, tomorrow)) return `tomorrow at ${timeOf(d)}`;
  return `${d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}, ${timeOf(d)}`;
}

function closingText(poll, now) {
  if (poll.is_closed) {
    const when = poll.ended_at ? ago(poll.ended_at, now) : '';
    return poll.closed_by_name ? `Closed by ${poll.closed_by_name} ${when}` : `Closed ${when}`;
  }
  if (!poll.closes_at) return 'Open until someone closes it';
  const mins = Math.round((new Date(poll.closes_at).getTime() - now) / 60000);
  if (mins < 60) return `Closes in ${Math.max(mins, 1)} min`;
  return `Closes ${whenText(poll.closes_at, now)}`;
}

// <input type="datetime-local"> wants local "YYYY-MM-DDTHH:mm".
function localInput(date) {
  const pad = n => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function useNow(ms) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

// ─── polls left in this browser by the old page ───────────────────────

const OLD_KEY = 'rtm-polls';

// Ids under 100 were the sample polls the old page showed; they are ignored.
function browserPolls() {
  try {
    const list = JSON.parse(localStorage.getItem(OLD_KEY) || '[]');
    return Array.isArray(list)
      ? list.filter(p => p && !(typeof p.id === 'number' && p.id < 100) && String(p.title || p.question || '').trim())
      : [];
  } catch {
    return [];
  }
}

function keepBrowserPolls(list) {
  try {
    if (list.length) localStorage.setItem(OLD_KEY, JSON.stringify(list));
    else localStorage.removeItem(OLD_KEY);
  } catch { /* storage unavailable */ }
}

function browserPollToPoll(old) {
  const seen = new Set();
  const options = (Array.isArray(old.options) ? old.options : [])
    .map(o => String((o && o.text) || '').trim().slice(0, 120))
    .filter(t => t && !seen.has(t.toLowerCase()) && seen.add(t.toLowerCase()))
    .slice(0, MAX_OPTIONS);
  return {
    question: String(old.title || old.question || '').trim().slice(0, 200),
    details: String(old.description || '').trim().slice(0, 1000),
    options,
    anonymous: !!old.anonymous,
    multiple: !!old.multiVote,
    notify: false,
  };
}

// ─── the form for a new poll, or changes to one ───────────────────────

function PollForm({ open, onClose, poll, wid, onSaved }) {
  const editing = !!poll;
  const locked = editing && poll.voter_count > 0;
  const [question, setQuestion] = useState('');
  const [details, setDetails] = useState('');
  const [options, setOptions] = useState(['', '']);
  const [multiple, setMultiple] = useState(false);
  const [anonymous, setAnonymous] = useState(false);
  const [hideResults, setHideResults] = useState(false);
  const [autoClose, setAutoClose] = useState(false);
  const [closesAt, setClosesAt] = useState('');
  const [notify, setNotify] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const optionRefs = useRef([]);

  useEffect(() => {
    if (!open) return;
    setError('');
    setSaving(false);
    if (poll) {
      setQuestion(poll.question);
      setDetails(poll.details || '');
      setOptions(poll.options.map(o => o.text));
      setMultiple(poll.multiple);
      setAnonymous(poll.anonymous);
      setHideResults(poll.hide_results);
      setAutoClose(!!poll.closes_at);
      setClosesAt(poll.closes_at ? localInput(new Date(poll.closes_at)) : localInput(new Date(Date.now() + 86400000)));
    } else {
      setQuestion(''); setDetails(''); setOptions(['', '']);
      setMultiple(false); setAnonymous(false); setHideResults(false);
      setAutoClose(false); setClosesAt(localInput(new Date(Date.now() + 86400000))); setNotify(true);
    }
  }, [open, poll]);

  const filled = options.map(o => o.trim()).filter(Boolean);
  const ready = question.trim() && filled.length >= 2;

  const setOption = (i, value) => setOptions(list => list.map((o, j) => (j === i ? value : o)));
  const addOption = () => {
    if (options.length >= MAX_OPTIONS) return;
    setOptions(list => [...list, '']);
    setTimeout(() => optionRefs.current[options.length]?.focus(), 0);
  };

  const submit = async (e) => {
    e?.preventDefault();
    if (!ready || saving) return;
    setSaving(true);
    setError('');
    const closes = autoClose && closesAt ? new Date(closesAt).toISOString() : null;
    try {
      let res;
      if (editing) {
        const body = { closes_at: closes };
        if (!locked) Object.assign(body, { question, details, options: filled, multiple, anonymous, hide_results: hideResults });
        res = await pollsApi.update(poll.id, body);
      } else {
        res = await pollsApi.create({
          workspace: wid, question, details, options: filled, multiple, anonymous,
          hide_results: hideResults, closes_at: closes, notify,
        });
      }
      onSaved(unwrapData(res), res?.message);
      onClose();
    } catch (err) {
      setError(errorText(err, "Couldn't save the poll. Try again."));
      setSaving(false);
    }
  };

  const toggle = (checked, onChange, text, hint, disabled = false) => (
    <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', cursor: disabled ? 'default' : 'pointer', opacity: disabled ? 0.6 : 1 }}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={e => onChange(e.target.checked)}
        style={{ marginTop: 3, accentColor: BLUE, width: 15, height: 15, flexShrink: 0 }} />
      <span>
        <span style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>{text}</span>
        {hint && <span style={{ display: 'block', fontSize: 12, color: 'var(--text3)', marginTop: 1 }}>{hint}</span>}
      </span>
    </label>
  );

  return (
    <Modal isOpen={open} onClose={onClose} title={editing ? 'Change poll' : 'New poll'} size="md"
      footer={(
        <>
          <button type="button" onClick={onClose} style={ghostBtn}>Cancel</button>
          <button type="submit" form="poll-form" disabled={!ready || saving} data-save-poll
            style={{ ...primaryBtn, opacity: !ready || saving ? 0.55 : 1, cursor: !ready || saving ? 'default' : 'pointer' }}>
            {saving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />} {editing ? 'Save changes' : 'Post poll'}
          </button>
        </>
      )}>
      <form id="poll-form" onSubmit={submit} style={{ display: 'grid', gap: 16 }}>
        {locked && (
          <div style={{ fontSize: 12.5, color: 'var(--text2)', background: SOFT, border: `1px solid ${SOFT_BORDER}`, borderRadius: 9, padding: '9px 12px', lineHeight: 1.5 }}>
            People have already voted, so the question and options stay as they are. You can still change when it closes.
          </div>
        )}
        <div>
          <label htmlFor="poll-question" style={label}>Question</label>
          <input id="poll-question" value={question} onChange={e => setQuestion(e.target.value)} maxLength={200} disabled={locked}
            placeholder="What should the team decide?" autoFocus={!locked} style={field} />
        </div>
        <div>
          <label htmlFor="poll-details" style={label}>Details <span style={{ fontWeight: 500, color: 'var(--text3)' }}>(optional)</span></label>
          <textarea id="poll-details" value={details} onChange={e => setDetails(e.target.value)} maxLength={1000} disabled={locked} rows={2}
            placeholder="Anything people should know before they vote" style={{ ...field, resize: 'vertical' }} />
        </div>
        <fieldset style={{ border: 'none', margin: 0, padding: 0 }}>
          <legend style={label}>Options</legend>
          <div style={{ display: 'grid', gap: 7 }}>
            {options.map((opt, i) => (
              <div key={i} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <span style={{ width: 22, textAlign: 'right', fontSize: 12, fontWeight: 700, color: 'var(--text3)', flexShrink: 0 }}>{i + 1}</span>
                <input ref={el => { optionRefs.current[i] = el; }} value={opt} disabled={locked} maxLength={120}
                  aria-label={`Option ${i + 1}`} placeholder={`Option ${i + 1}`} style={field} data-poll-option
                  onChange={e => setOption(i, e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') { e.preventDefault(); if (i === options.length - 1) addOption(); else optionRefs.current[i + 1]?.focus(); }
                  }} />
                {!locked && options.length > 2 && (
                  <button type="button" aria-label={`Remove option ${i + 1}`} onClick={() => setOptions(list => list.filter((_, j) => j !== i))}
                    style={{ ...ghostBtn, padding: 7, border: 'none', background: 'none' }}>
                    <X size={15} />
                  </button>
                )}
              </div>
            ))}
          </div>
          {!locked && options.length < MAX_OPTIONS && (
            <button type="button" onClick={addOption} style={{ ...ghostBtn, marginTop: 8, marginLeft: 28, borderStyle: 'dashed' }} data-add-option>
              <Plus size={14} /> Add option
            </button>
          )}
        </fieldset>
        <div style={{ display: 'grid', gap: 11, padding: '14px 14px', background: 'var(--bg3)', borderRadius: 11, border: '1px solid var(--border)' }}>
          {toggle(multiple, setMultiple, 'People can pick more than one', null, locked)}
          {toggle(anonymous, setAnonymous, 'Anonymous', 'Nobody sees who voted for what, not even you.', locked)}
          {toggle(hideResults, setHideResults, 'Hide results until the poll closes', 'People see how many have voted, but not the counts.', locked)}
          {toggle(autoClose, setAutoClose, 'Close automatically')}
          {autoClose && (
            <input type="datetime-local" value={closesAt} onChange={e => setClosesAt(e.target.value)} aria-label="Closing time"
              min={localInput(new Date(Date.now() + 120000))} style={{ ...field, maxWidth: 260, marginLeft: 25 }} />
          )}
          {!editing && toggle(notify, setNotify, 'Tell everyone in the workspace', 'They get a notification that opens this poll.')}
        </div>
        {error && <div role="alert" style={{ fontSize: 13, color: RED }}>{error}</div>}
      </form>
    </Modal>
  );
}

// ─── one poll ─────────────────────────────────────────────────────────

function Voters({ people }) {
  if (!people.length) return null;
  const shown = people.slice(0, 4);
  const names = people.map(p => p.name).join(', ');
  return (
    <span title={names} aria-label={`Voted: ${names}`} style={{ display: 'inline-flex', alignItems: 'center', flexShrink: 0 }}>
      {shown.map((p, i) => (
        <span key={p.id} style={{ marginLeft: i ? -7 : 0, borderRadius: '50%', boxShadow: '0 0 0 2px var(--bg2)', display: 'inline-flex' }}>
          <Avatar user={{ full_name: p.name, avatar_url: p.avatar }} size={20} />
        </span>
      ))}
      {people.length > shown.length && <span style={{ fontSize: 11, color: 'var(--text3)', marginLeft: 4 }}>+{people.length - shown.length}</span>}
    </span>
  );
}

function PollCard({ poll, now, highlight, onVote, onEdit, onClose, onDelete, busy }) {
  const [menu, setMenu] = useState(false);
  const menuRef = useRef(null);
  useEffect(() => {
    if (!menu) return undefined;
    const onDown = e => { if (!menuRef.current?.contains(e.target)) setMenu(false); };
    const onKey = e => { if (e.key === 'Escape') setMenu(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [menu]);

  const mine = new Set(poll.my_votes);
  const total = poll.results_hidden ? 0 : poll.options.reduce((s, o) => s + (o.votes || 0), 0);
  const top = poll.results_hidden ? 0 : Math.max(0, ...poll.options.map(o => o.votes || 0));
  const tied = top > 0 && poll.options.filter(o => o.votes === top).length > 1;
  const voted = mine.size > 0;
  const open = !poll.is_closed;

  const choose = (id) => {
    if (!open || busy) return;
    let next;
    if (poll.multiple) next = mine.has(id) ? [...mine].filter(x => x !== id) : [...mine, id];
    else next = mine.has(id) ? [] : [id];
    onVote(poll, next);
  };

  const Mark = poll.multiple ? (o => (mine.has(o) ? CheckSquare : Square)) : (o => (mine.has(o) ? CheckCircle2 : Circle));
  const hasMenu = poll.can_edit || poll.can_manage;

  return (
    <article id={`poll-${poll.id}`} data-poll={poll.id} aria-label={poll.question}
      style={{ ...card, padding: 'clamp(14px,2vw,20px)', borderColor: highlight ? BLUE : 'var(--border)', boxShadow: highlight ? `0 0 0 3px ${SOFT_BORDER}` : 'none', transition: 'box-shadow .3s, border-color .3s' }}>
      <header style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
        <Avatar user={{ full_name: poll.created_by_name, avatar_url: poll.created_by_avatar }} size={30} />
        <div style={{ flex: 1, minWidth: 0, fontSize: 12.5, color: 'var(--text3)', lineHeight: 1.35 }}>
          <span style={{ fontWeight: 700, color: 'var(--text)' }}>{poll.is_mine ? 'You' : poll.created_by_name}</span> asked · {ago(poll.created_at, now)}
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: open ? 'var(--text3)' : 'var(--text2)' }}>
            {open ? <Clock size={11} /> : <Ban size={11} />} {closingText(poll, now)}
          </div>
        </div>
        {hasMenu && (
          <div ref={menuRef} style={{ position: 'relative' }}>
            <button type="button" aria-label="Poll actions" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu(m => !m)}
              style={{ ...ghostBtn, padding: 6, border: 'none', background: menu ? 'var(--bg3)' : 'none' }} data-poll-menu>
              <MoreHorizontal size={17} />
            </button>
            {menu && (
              <div role="menu" style={{ position: 'absolute', right: 0, top: 36, zIndex: 30, minWidth: 190, ...card, borderRadius: 11, padding: 5, boxShadow: '0 12px 32px rgba(13,71,161,0.18)' }}>
                {poll.can_edit && (
                  <MenuItem icon={Pencil} onClick={() => { setMenu(false); onEdit(poll); }}>Change poll</MenuItem>
                )}
                {open && poll.can_manage && (
                  <MenuItem icon={Ban} onClick={() => { setMenu(false); onClose(poll); }}>Close poll now</MenuItem>
                )}
                {poll.can_manage && (
                  <MenuItem icon={Trash2} danger onClick={() => { setMenu(false); onDelete(poll); }}>Delete poll</MenuItem>
                )}
              </div>
            )}
          </div>
        )}
      </header>

      <h3 style={{ margin: 0, fontSize: 16.5, fontWeight: 800, color: 'var(--text)', lineHeight: 1.35, overflowWrap: 'anywhere' }}>{poll.question}</h3>
      {poll.details && <p style={{ margin: '5px 0 0', fontSize: 13, color: 'var(--text2)', lineHeight: 1.55, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{poll.details}</p>}

      {(poll.multiple || poll.anonymous || poll.results_hidden) && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 9 }}>
          {poll.multiple && <span style={chip}><ListChecks size={11} /> Pick any</span>}
          {poll.anonymous && <span style={chip}><Lock size={11} /> Anonymous</span>}
          {poll.results_hidden && <span style={chip}><EyeOff size={11} /> Results shown when it closes</span>}
        </div>
      )}

      <div role="group" aria-label={`Options for: ${poll.question}`} style={{ display: 'grid', gap: 7, marginTop: 13 }}>
        {poll.options.map(o => {
          const pct = total ? Math.round(((o.votes || 0) / total) * 100) : 0;
          const chosen = mine.has(o.id);
          const leading = !poll.results_hidden && top > 0 && o.votes === top;
          const Icon = Mark(o.id);
          return (
            <button key={o.id} type="button" onClick={() => choose(o.id)} disabled={!open || busy} aria-pressed={chosen} data-option={o.text}
              style={{
                position: 'relative', overflow: 'hidden', display: 'flex', alignItems: 'center', gap: 10, width: '100%', textAlign: 'left',
                padding: '10px 12px', borderRadius: 10, fontFamily: 'inherit', background: 'var(--bg3)',
                border: chosen ? `1.5px solid ${BLUE}` : '1.5px solid var(--border)', cursor: open && !busy ? 'pointer' : 'default',
              }}>
              {!poll.results_hidden && (
                <span aria-hidden style={{ position: 'absolute', inset: '0 auto 0 0', width: `${pct}%`, background: chosen ? 'rgba(25,118,210,0.18)' : 'rgba(25,118,210,0.09)', transition: 'width .35s' }} />
              )}
              <Icon size={17} style={{ position: 'relative', color: chosen ? BLUE : 'var(--text3)', flexShrink: 0 }} />
              <span style={{ position: 'relative', flex: 1, minWidth: 0, fontSize: 13.5, fontWeight: chosen || (leading && !open) ? 700 : 500, color: 'var(--text)', overflowWrap: 'anywhere' }}>
                {o.text}
                {leading && !open && <span style={{ ...chip, marginLeft: 8, background: BLUE, color: '#fff' }}>{tied ? 'Tied' : 'Most votes'}</span>}
              </span>
              <span style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                <Voters people={o.voters} />
                {!poll.results_hidden && (
                  <span style={{ fontSize: 12.5, fontWeight: 700, color: leading ? DARK : 'var(--text3)', minWidth: 52, textAlign: 'right' }}>
                    {pct}% <span style={{ fontWeight: 500 }}>({o.votes})</span>
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>

      <footer style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 11, fontSize: 12, color: 'var(--text3)' }}>
        <span>{poll.voter_count} {poll.voter_count === 1 ? 'person' : 'people'} voted</span>
        {voted && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: BLUE, fontWeight: 600 }}><Check size={12} /> You voted</span>}
        {open && !voted && <span>· Pick {poll.multiple ? 'one or more options' : 'an option'} to vote</span>}
        {open && voted && <span>· {poll.multiple ? 'Click an option to add or remove it' : 'Click your choice again to take it back'}</span>}
        {busy && <Loader2 size={12} className="animate-spin" style={{ color: BLUE }} />}
      </footer>
    </article>
  );
}

function MenuItem({ icon: Icon, children, onClick, danger }) {
  return (
    <button type="button" role="menuitem" onClick={onClick}
      onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg3)'; }} onMouseLeave={e => { e.currentTarget.style.background = 'none'; }}
      style={{ display: 'flex', alignItems: 'center', gap: 9, width: '100%', padding: '8px 10px', borderRadius: 8, border: 'none', background: 'none', color: danger ? RED : 'var(--text)', fontSize: 13, cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left' }}>
      <Icon size={14} /> {children}
    </button>
  );
}

// ─── the page ─────────────────────────────────────────────────────────

const TABS = [
  { key: 'open', label: 'Open' },
  { key: 'todo', label: 'Waiting for my vote' },
  { key: 'closed', label: 'Closed' },
];

export default function Polls() {
  const { activeWorkspace } = useStore();
  const wid = activeWorkspace?.id;
  const now = useNow(30000);
  const [list, setList] = useState([]);
  const [canAsk, setCanAsk] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [tab, setTab] = useState('open');
  const [form, setForm] = useState(null); // {poll} for a change, {} for a new one
  const [confirm, setConfirm] = useState(null); // {poll, kind: 'close' | 'delete'}
  const [working, setWorking] = useState(false);
  const [busy, setBusy] = useState(null);
  const [highlight, setHighlight] = useState(null);
  const [oldPolls, setOldPolls] = useState(() => browserPolls());
  const [moving, setMoving] = useState(false);

  const load = useCallback(async (quiet = false) => {
    if (!wid) return;
    if (!quiet) setLoadError('');
    try {
      const res = await pollsApi.list(wid);
      setList(unwrapData(res) || []);
      setCanAsk(!!res?.meta?.can_ask);
      setLoadError('');
    } catch (err) {
      if (!quiet) setLoadError(errorText(err, "Couldn't load the polls."));
    } finally {
      setLoading(false);
    }
  }, [wid]);

  useEffect(() => { setLoading(true); setList([]); load(); }, [load]);

  // Other people vote while you're here: refresh now and then, and on return.
  useEffect(() => {
    if (!wid) return undefined;
    const tick = () => { if (document.visibilityState === 'visible') load(true); };
    const timer = setInterval(tick, REFRESH_MS);
    window.addEventListener('focus', tick);
    return () => { clearInterval(timer); window.removeEventListener('focus', tick); };
  }, [wid, load]);

  const replace = (poll) => setList(ls => ls.map(p => (p.id === poll.id ? poll : p)));

  // /polls?poll=12 (from a notification) opens the right tab and shows that poll.
  useLinkParam('poll', (value) => {
    const id = Number(value);
    const poll = list.find(p => p.id === id);
    if (!poll) { toast.error('That poll was deleted.'); return; }
    setTab(poll.is_closed ? 'closed' : 'open');
    setHighlight(id);
    setTimeout(() => document.getElementById(`poll-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80);
    setTimeout(() => setHighlight(h => (h === id ? null : h)), 4000);
  }, !loading && !!wid);

  const vote = async (poll, options) => {
    setBusy(poll.id);
    try {
      const res = await pollsApi.vote(poll.id, options);
      replace(unwrapData(res));
      if (!options.length) toast.success(res?.message || 'Your vote is taken back.', { id: `poll-vote-${poll.id}` });
    } catch (err) {
      toast.error(errorText(err, "Couldn't save your vote. Try again."));
      if (err?.response?.status === 400 || err?.response?.status === 404) load(true);
    } finally {
      setBusy(null);
    }
  };

  const saved = (poll, message) => {
    setList(ls => (ls.some(p => p.id === poll.id) ? ls.map(p => (p.id === poll.id ? poll : p)) : [poll, ...ls]));
    setTab(poll.is_closed ? 'closed' : 'open');
    if (message) toast.success(message);
  };

  const runConfirm = async () => {
    if (!confirm) return;
    const { poll, kind } = confirm;
    setWorking(true);
    try {
      if (kind === 'delete') {
        const res = await pollsApi.remove(poll.id);
        setList(ls => ls.filter(p => p.id !== poll.id));
        toast.success(res?.message || 'Poll deleted.');
      } else {
        const res = await pollsApi.close(poll.id);
        replace(unwrapData(res));
        toast.success(res?.message || 'Poll closed.');
      }
      setConfirm(null);
    } catch (err) {
      toast.error(errorText(err, 'That didn’t work. Try again.'));
    } finally {
      setWorking(false);
    }
  };

  const moveOldPolls = async () => {
    setMoving(true);
    const left = [...oldPolls];
    const added = [];
    let skipped = 0;
    while (left.length) {
      const body = browserPollToPoll(left[0]);
      if (body.options.length < 2) { skipped += 1; left.shift(); continue; }
      try {
        const res = await pollsApi.create({ workspace: wid, ...body });
        added.push(unwrapData(res));
        left.shift();
      } catch (err) {
        toast.error(errorText(err, "Couldn't post every poll. Try again."));
        break;
      }
    }
    keepBrowserPolls(left);
    setOldPolls(left);
    setList(ls => [...added, ...ls]);
    setMoving(false);
    if (!left.length) {
      const n = added.length;
      toast.success(`Posted ${n} poll${n === 1 ? '' : 's'} to the team.${skipped ? ` ${skipped} had fewer than two options and ${skipped === 1 ? 'was' : 'were'} left out.` : ''}`);
      setTab('open');
    }
  };

  const forgetOldPolls = () => {
    keepBrowserPolls([]);
    setOldPolls([]);
    toast.success('Removed from this browser.');
  };

  const counts = useMemo(() => ({
    open: list.filter(p => !p.is_closed).length,
    todo: list.filter(p => !p.is_closed && !p.my_votes.length).length,
    closed: list.filter(p => p.is_closed).length,
  }), [list]);

  const shown = useMemo(() => {
    if (tab === 'closed') {
      const end = p => new Date(p.ended_at || p.created_at).getTime();
      return list.filter(p => p.is_closed).sort((a, b) => end(b) - end(a));
    }
    const open = list.filter(p => !p.is_closed && (tab === 'open' || !p.my_votes.length));
    // Polls closing soonest first, then the newest.
    const closes = p => (p.closes_at ? new Date(p.closes_at).getTime() : Infinity);
    return open.sort((a, b) => closes(a) - closes(b) || new Date(b.created_at) - new Date(a.created_at));
  }, [list, tab]);

  if (!wid) {
    return (
      <div className="p-4 md:p-6" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
        <div style={{ ...card, padding: 32, textAlign: 'center', color: 'var(--text3)' }}>Choose a workspace to see its polls.</div>
      </div>
    );
  }

  const empty = {
    open: canAsk ? 'No open polls. Ask the team something.' : 'No open polls right now.',
    todo: 'You’ve voted on every open poll.',
    closed: 'No closed polls yet.',
  }[tab];

  return (
    <div className="p-4 md:p-6" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ maxWidth: 860, margin: '0 auto', display: 'grid', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: 220 }}>
            <h1 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 10, fontSize: 22, fontWeight: 800, color: 'var(--text)' }}>
              <BarChart3 size={22} style={{ color: BLUE }} /> Polls
            </h1>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text3)' }}>
              Quick team votes. Everyone in {activeWorkspace?.name || 'the workspace'} sees each poll and can vote.
            </p>
          </div>
          {canAsk && (
            <button type="button" onClick={() => setForm({})} style={{ ...primaryBtn, padding: '9px 14px' }} data-new-poll>
              <Plus size={15} /> New poll
            </button>
          )}
        </div>

        {oldPolls.length > 0 && (
          <div data-old-polls style={{ ...card, padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', borderColor: SOFT_BORDER, background: 'rgba(25,118,210,0.05)' }}>
            <BarChart3 size={18} style={{ color: BLUE, flexShrink: 0 }} />
            <span style={{ flex: 1, minWidth: 220, fontSize: 13, color: 'var(--text2)', lineHeight: 1.5 }}>
              <strong style={{ color: 'var(--text)' }}>{oldPolls.length} poll{oldPolls.length === 1 ? ' is' : 's are'} only saved in this browser</strong>, so nobody else can see or vote on {oldPolls.length === 1 ? 'it' : 'them'}.
              {canAsk ? ' Post them to the team to start voting. Votes cast here aren’t carried over.' : ' Only members can post polls, so ask one to post them.'}
            </span>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {canAsk && (
                <button type="button" onClick={moveOldPolls} disabled={moving} style={primaryBtn} data-move-old>
                  {moving ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />} Post to the team
                </button>
              )}
              <button type="button" onClick={forgetOldPolls} disabled={moving} style={ghostBtn} data-forget-old>Remove from this browser</button>
            </div>
          </div>
        )}

        <div role="tablist" aria-label="Polls" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {TABS.map(t => {
            const on = tab === t.key;
            return (
              <button key={t.key} type="button" role="tab" aria-selected={on} onClick={() => setTab(t.key)} data-tab={t.key}
                style={{ ...ghostBtn, borderRadius: 20, padding: '6px 13px', background: on ? SOFT : 'var(--bg2)', border: `1px solid ${on ? BLUE : 'var(--border)'}`, color: on ? DARK : 'var(--text2)' }}>
                {t.label}
                <span style={{ fontSize: 11, fontWeight: 700, padding: '0 6px', borderRadius: 10, background: on ? BLUE : 'var(--bg3)', color: on ? '#fff' : 'var(--text3)' }}>{counts[t.key]}</span>
              </button>
            );
          })}
        </div>

        {loading ? (
          <div style={{ padding: 40, display: 'flex', justifyContent: 'center' }}><LoadingSpinner /></div>
        ) : loadError ? (
          <div role="alert" style={{ ...card, padding: 24, textAlign: 'center', color: 'var(--text2)' }}>
            <p style={{ margin: '0 0 12px' }}>{loadError}</p>
            <button type="button" onClick={() => { setLoading(true); load(); }} style={ghostBtn}>Try again</button>
          </div>
        ) : shown.length === 0 ? (
          <div style={{ ...card, padding: '40px 20px', textAlign: 'center' }}>
            <BarChart3 size={30} style={{ color: BLUE, opacity: 0.5, display: 'block', margin: '0 auto 10px' }} />
            <p style={{ margin: 0, fontSize: 14, color: 'var(--text2)' }}>{empty}</p>
            {tab === 'open' && canAsk && (
              <button type="button" onClick={() => setForm({})} style={{ ...primaryBtn, marginTop: 14 }}><Plus size={14} /> New poll</button>
            )}
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 12 }}>
            {shown.map(poll => (
              <PollCard key={poll.id} poll={poll} now={now} highlight={highlight === poll.id} busy={busy === poll.id}
                onVote={vote} onEdit={p => setForm({ poll: p })}
                onClose={p => setConfirm({ poll: p, kind: 'close' })} onDelete={p => setConfirm({ poll: p, kind: 'delete' })} />
            ))}
          </div>
        )}
      </div>

      <PollForm open={!!form} poll={form?.poll || null} wid={wid} onClose={() => setForm(null)} onSaved={saved} />

      <Modal isOpen={!!confirm} onClose={() => !working && setConfirm(null)} size="sm"
        title={confirm?.kind === 'delete' ? 'Delete this poll?' : 'Close this poll?'}
        footer={(
          <>
            <button type="button" onClick={() => setConfirm(null)} disabled={working} style={ghostBtn}>Cancel</button>
            <button type="button" onClick={runConfirm} disabled={working} data-confirm
              style={{ ...primaryBtn, ...(confirm?.kind === 'delete' ? { background: RED, borderColor: RED } : {}) }}>
              {working && <Loader2 size={14} className="animate-spin" />}
              {confirm?.kind === 'delete' ? 'Delete poll' : 'Close poll'}
            </button>
          </>
        )}>
        <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text2)', lineHeight: 1.6 }}>
          {confirm?.kind === 'delete'
            ? <>“{confirm?.poll.question}” and all {confirm?.poll.voter_count === 1 ? 'its vote' : 'its votes'} will be deleted for everyone. This can’t be undone.</>
            : <>Nobody can vote after this and the results become final{confirm?.poll.results_hidden ? ', and they’ll be shown to everyone' : ''}. Everyone who voted is told the result.</>}
        </p>
      </Modal>
    </div>
  );
}
