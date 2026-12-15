import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search, Sparkles, X, Clock, ArrowRight, Loader2, Plus, StickyNote, FolderPlus, UserPlus,
  Timer, Sun, Moon, Gamepad2, LayoutGrid, FileText, ArrowLeft, AlertCircle,
} from 'lucide-react';
import { useStore } from '../../store';
import { search as searchApi, unwrapData } from '../../services/api';
import errorText from '../../utils/errorText';
import Avatar from './Avatar';
import {
  RESULT_TYPES, TYPE_INFO, pageByPath, matchPages, pagesForAI, itemDetail, looksLikeQuestion,
  searchWords, recentSearches, rememberSearch, recentItems, rememberItem, MOD_KEY,
} from '../../utils/searchKit';

// Quick search: Ctrl+K (Cmd+K on a Mac) or the search box in the top bar.
// As you type it lists matching pages, actions and things in the workspace
// (tasks, projects, people, notes, wiki, files, messages, channels). Questions
// can go to the AI helper, which answers and picks the right links.

const JUMP_TO = ['/dashboard', '/tasks', '/chat', '/notepad', '/time-tracker', '/calendar'];
const rowId = (i) => `qs-row-${i}`;
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const CSS = `
.qs-wrap{position:fixed;inset:0;z-index:600;display:flex;justify-content:center;align-items:flex-start;padding:9vh 16px 16px;background:rgba(10,25,55,.45);backdrop-filter:blur(3px)}
.qs-panel{width:100%;max-width:680px;max-height:min(660px,82vh);display:flex;flex-direction:column;background:var(--bg2);border:1px solid var(--border);border-radius:16px;box-shadow:0 24px 70px rgba(13,71,161,.28);overflow:hidden;animation:qsIn .14s ease-out}
@keyframes qsIn{from{opacity:0;transform:translateY(-6px) scale(.99)}to{opacity:1;transform:none}}
.qs-top{display:flex;align-items:center;gap:10px;padding:14px 16px;border-bottom:1px solid var(--border)}
.qs-input{flex:1;min-width:0;border:none;outline:none;background:transparent!important;color:var(--text);font-size:16px;font-family:inherit;padding:2px 0}
.qs-input::placeholder{color:var(--text3)}
.qs-input:focus{border:none!important;box-shadow:none!important;outline:none!important}
.qs-clear{display:flex;align-items:center;justify-content:center;width:26px;height:26px;min-height:0!important;border:none;border-radius:7px;background:var(--bg3);color:var(--text3);cursor:pointer}
.qs-close-sm{display:none;min-height:0!important;border:none;background:none;padding:4px 2px;color:#1976D2;font-size:14px;font-weight:600;cursor:pointer;font-family:inherit}
.qs-kbd{font-size:11px;font-weight:600;font-family:inherit;padding:2px 6px;border:1px solid var(--border);border-radius:6px;color:var(--text3);background:var(--bg);white-space:nowrap}
.qs-list{flex:1;overflow-y:auto;padding:4px 8px 8px;overscroll-behavior:contain}
.qs-section{font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--text3);padding:12px 10px 4px}
.qs-row{display:flex;align-items:center;gap:12px;padding:8px 10px;border-radius:10px;color:var(--text);cursor:pointer;user-select:none}
.qs-row[aria-selected="true"]{background:var(--brand-bg)}
.qs-row[aria-selected="true"] .qs-title{color:#1565C0}
[data-theme="dark"] .qs-row[aria-selected="true"] .qs-title,.dark .qs-row[aria-selected="true"] .qs-title{color:#90CAF9}
.qs-icon{width:32px;height:32px;border-radius:9px;display:flex;align-items:center;justify-content:center;background:var(--bg3);color:#1976D2;flex-shrink:0}
.qs-icon-ai{background:linear-gradient(135deg,#1565C0,#42A5F5);color:#fff}
.qs-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px}
.qs-line{display:flex;align-items:center;gap:8px;min-width:0}
.qs-title{font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.qs-sub,.qs-snip{font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.qs-sub{color:var(--text3)}
.qs-snip{color:var(--text2)}
.qs-mark{background:rgba(33,150,243,.22);color:inherit;border-radius:3px;padding:0 1px}
.qs-chip{flex-shrink:0;font-size:10.5px;font-weight:700;padding:2px 7px;border-radius:999px;background:rgba(25,118,210,.1);color:#1565C0;white-space:nowrap}
.qs-type{flex-shrink:0;font-size:11px;color:var(--text3);white-space:nowrap}
.qs-enter{flex-shrink:0;font-size:11px;font-weight:700;color:#1976D2;white-space:nowrap}
.qs-answer{margin:10px 8px 2px;padding:14px 16px;border-radius:12px;background:linear-gradient(135deg,rgba(21,101,192,.08),rgba(66,165,245,.1));border:1px solid rgba(25,118,210,.2)}
.qs-answer-head{display:flex;align-items:center;gap:8px;font-size:12px;font-weight:700;color:#1565C0;text-transform:uppercase;letter-spacing:.05em}
.qs-question{font-size:13px;color:var(--text2);margin:6px 0 0;font-style:italic}
.qs-answer-text{font-size:14.5px;line-height:1.55;color:var(--text);margin:8px 0 0}
.qs-note{display:flex;gap:6px;align-items:flex-start;font-size:12px;color:var(--text2);margin:8px 0 0}
.qs-back{display:inline-flex;align-items:center;gap:6px;margin-top:10px;min-height:0!important;border:none;background:none;padding:0;color:#1976D2;font-size:12.5px;font-weight:600;cursor:pointer;font-family:inherit}
.qs-shimmer{height:12px;border-radius:6px;margin-top:10px;background:linear-gradient(90deg,rgba(25,118,210,.08),rgba(25,118,210,.2),rgba(25,118,210,.08));background-size:200% 100%;animation:qsShim 1.2s linear infinite}
@keyframes qsShim{from{background-position:200% 0}to{background-position:-200% 0}}
.qs-empty{padding:18px 12px 6px;font-size:13px;color:var(--text2)}
.qs-error{display:flex;gap:8px;align-items:center;margin:10px 8px 0;padding:10px 12px;border-radius:10px;background:rgba(198,40,40,.08);color:#C62828;font-size:13px}
.qs-foot{display:flex;align-items:center;gap:14px;flex-wrap:wrap;padding:9px 16px;border-top:1px solid var(--border);font-size:12px;color:var(--text3)}
.qs-foot b{font-weight:600;color:var(--text2)}
.qs-spin{animation:qsSpin .8s linear infinite;color:#1976D2}
@keyframes qsSpin{to{transform:rotate(360deg)}}
@media (max-width:640px){.qs-wrap{padding:0}.qs-panel{max-width:none;max-height:none;height:100%;border-radius:0}.qs-hide-sm{display:none!important}.qs-close-sm{display:block}}
@media (prefers-reduced-motion:reduce){.qs-panel,.qs-shimmer,.qs-spin{animation:none}}
`;

function Highlight({ text, words }) {
  if (!text) return null;
  const parts = words?.length ? String(text).split(new RegExp(`(${words.map(escapeRe).join('|')})`, 'ig')) : [text];
  return parts.map((part, i) => (i % 2 ? <mark key={i} className="qs-mark">{part}</mark> : <Fragment key={i}>{part}</Fragment>));
}

function RowIcon({ row }) {
  if (row.kind === 'item' && row.item.type === 'person') {
    const name = row.item.title.replace(/ \(you\)$/, '');
    return <Avatar user={{ full_name: name, username: name, avatar_url: row.item.avatar_url || undefined }} size={32} />;
  }
  let Icon = ArrowRight;
  if (row.kind === 'item') Icon = row.item.type === 'page' ? (pageByPath(row.item.url)?.Icon || LayoutGrid) : (TYPE_INFO[row.item.type]?.Icon || FileText);
  else if (row.kind === 'page') Icon = row.page.Icon || LayoutGrid;
  else if (row.kind === 'action') Icon = row.action.Icon;
  else if (row.kind === 'ask') Icon = Sparkles;
  else if (row.kind === 'query') Icon = Clock;
  return <span className={`qs-icon${row.kind === 'ask' ? ' qs-icon-ai' : ''}`}><Icon size={16} /></span>;
}

function Row({ row, index, selected, words, showType, onPick, onHover }) {
  let title; let sub = ''; let snip = ''; let chip = '';
  if (row.kind === 'item') {
    const { item } = row;
    title = <Highlight text={item.title} words={words} />;
    sub = row.recent ? (item.subtitle || TYPE_INFO[item.type]?.one || '') : item.type === 'page' ? item.subtitle : itemDetail(item);
    snip = item.snippet || '';
    chip = item.reason || '';
  } else if (row.kind === 'page') {
    title = <Highlight text={row.page.label} words={words} />;
    sub = row.page.desc;
  } else if (row.kind === 'action') {
    title = <Highlight text={row.action.label} words={words} />;
    sub = row.action.desc;
  } else if (row.kind === 'ask') {
    title = <>Ask AI: “{row.q}”</>;
    sub = 'Get a short answer and the right links from this workspace';
  } else if (row.kind === 'query') {
    title = row.q;
    sub = 'Recent search';
  } else {
    title = <>See all results for “{row.q}”</>;
    sub = 'Open the Search page, with filters';
  }
  const type = row.kind === 'item' && showType ? TYPE_INFO[row.item.type]?.one : '';
  return (
    <div id={rowId(index)} role="option" aria-selected={selected} className="qs-row"
      data-row-kind={row.kind} data-row-type={row.item?.type || row.page?.to || row.action?.id || undefined}
      onMouseDown={e => e.preventDefault()} onMouseMove={() => onHover(index)} onClick={() => onPick(row)}>
      <RowIcon row={row} />
      <span className="qs-main">
        <span className="qs-line">
          <span className="qs-title">{title}</span>
          {chip && <span className="qs-chip">{chip}</span>}
        </span>
        {sub && <span className="qs-sub">{sub}</span>}
        {snip && <span className="qs-snip"><Highlight text={snip} words={words} /></span>}
      </span>
      {type && <span className="qs-type qs-hide-sm">{type}</span>}
      {selected && <span className="qs-enter qs-hide-sm">{row.kind === 'ask' ? 'Enter' : '↵'}</span>}
    </div>
  );
}

export default function QuickSearch() {
  const navigate = useNavigate();
  const { activeWorkspace, theme, setTheme } = useStore();
  const wid = activeWorkspace?.id;
  const role = activeWorkspace?.role;
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [ai, setAi] = useState(null);
  const [active, setActive] = useState(0);
  const [recent, setRecent] = useState({ items: [], searches: [] });
  const inputRef = useRef(null);
  const openRef = useRef(false);
  const reqRef = useRef(0);
  const returnFocus = useRef(null);

  const show = useCallback((initial = '') => {
    returnFocus.current = document.activeElement;
    setQ(initial);
    setResults(null);
    setAi(null);
    setError('');
    setActive(0);
    setRecent({ items: recentItems().slice(0, 4), searches: recentSearches().slice(0, 3) });
    setOpen(true);
  }, []);
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => { openRef.current = open; }, [open]);

  // Esc still closes it when focus has left the search box (e.g. after
  // clicking the AI answer to copy it).
  useEffect(() => {
    if (!open) return undefined;
    const onEsc = (e) => { if (e.key === 'Escape' && !e.defaultPrevented) { e.preventDefault(); setOpen(false); } };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [open]);

  // Ctrl/Cmd+K opens and closes it; the top bar's search box sends an event.
  useEffect(() => {
    const onKey = (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || (e.key || '').toLowerCase() !== 'k') return;
      if (e.defaultPrevented) return; // Ctrl+K already used, e.g. to add a link in the Notepad
      e.preventDefault();
      if (openRef.current) setOpen(false); else show('');
    };
    const onOpen = (e) => show(e.detail?.q || '');
    window.addEventListener('keydown', onKey);
    window.addEventListener('rtm:open-search', onOpen);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('rtm:open-search', onOpen);
    };
  }, [show]);

  // Focus the box when it opens; give focus back when it closes.
  useEffect(() => {
    if (open) {
      const t = setTimeout(() => inputRef.current?.focus(), 0);
      return () => clearTimeout(t);
    }
    const el = returnFocus.current;
    if (el && document.contains(el) && typeof el.focus === 'function') el.focus();
    return undefined;
  }, [open]);

  // Search the workspace as you type (a short pause first).
  useEffect(() => {
    if (!open) return undefined;
    const text = q.trim();
    setAi(null);
    setActive(0);
    if (text.length < 2) {
      reqRef.current += 1;
      setResults(null);
      setLoading(false);
      setError('');
      return undefined;
    }
    const id = ++reqRef.current;
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const res = await searchApi.global(text, { workspace: wid, limit: 5 });
        if (id === reqRef.current) { setResults(unwrapData(res)); setError(''); }
      } catch (err) {
        if (id === reqRef.current) { setResults(null); setError(errorText(err, 'Search isn’t working right now. Try again in a moment.')); }
      } finally {
        if (id === reqRef.current) setLoading(false);
      }
    }, 200);
    return () => clearTimeout(t);
  }, [q, open, wid]);

  const actions = useMemo(() => {
    const canEdit = !!role && role !== 'viewer';
    const canInvite = role === 'owner' || role === 'manager';
    const dark = theme === 'dark';
    return [
      canEdit && { id: 'new-task', label: 'New task', desc: 'Add a task to a project', words: 'create add task todo', Icon: Plus, to: '/tasks?new=1' },
      { id: 'new-note', label: 'New note', desc: 'Start a blank note in the Notepad', words: 'create write add note notepad', Icon: StickyNote, to: '/notepad?new=1' },
      canEdit && { id: 'new-project', label: 'New project', desc: 'Group related work together', words: 'create add project', Icon: FolderPlus, to: '/projects?new=1' },
      canInvite && { id: 'invite', label: 'Invite people', desc: 'Send an invitation link to join this workspace', words: 'invite add member teammate people link join', Icon: UserPlus, to: '/invitations' },
      { id: 'track-time', label: 'Track time', desc: 'Start a timer or log hours', words: 'timer start time tracking clock hours log', Icon: Timer, to: '/time-tracker' },
      { id: 'theme', label: dark ? 'Switch to light theme' : 'Switch to dark theme', desc: 'Change how RemoTeam looks', words: 'theme dark light mode appearance colors', Icon: dark ? Sun : Moon, run: () => setTheme?.(dark ? 'light' : 'dark') },
      { id: 'games', label: 'Take a break', desc: 'Play a quick game in the Game Room', words: 'game games play break fun', Icon: Gamepad2, to: '/games' },
    ].filter(Boolean);
  }, [role, theme, setTheme]);

  const words = useMemo(() => searchWords(q), [q]);

  const rows = useMemo(() => {
    const text = q.trim();
    const out = [];
    if (ai) {
      (ai.items || []).forEach(item => out.push({ kind: 'item', item, section: ai.used ? 'Suggested links' : 'Keyword matches' }));
      return out;
    }
    if (!text) {
      recent.items.forEach(item => out.push({ kind: 'item', item, recent: true, section: 'Recently opened' }));
      recent.searches.forEach(s => out.push({ kind: 'query', q: s, section: 'Recent searches' }));
      JUMP_TO.map(pageByPath).filter(Boolean).forEach(page => out.push({ kind: 'page', page, section: 'Go to' }));
      actions.slice(0, 4).forEach(action => out.push({ kind: 'action', action, section: 'Actions' }));
      return out;
    }
    const question = looksLikeQuestion(text);
    if (question) out.push({ kind: 'ask', q: text, section: 'Ask AI' });
    matchPages(text, 4).forEach(page => out.push({ kind: 'page', page, section: 'Pages' }));
    actions.filter(a => { const hay = `${a.label} ${a.words}`.toLowerCase(); return words.every(w => hay.includes(w)); })
      .slice(0, 3).forEach(action => out.push({ kind: 'action', action, section: 'Actions' }));
    if (results) {
      RESULT_TYPES.forEach(t => (results[t.key] || []).forEach(item => out.push({ kind: 'item', item, section: t.label })));
    }
    if (!question) out.push({ kind: 'ask', q: text, section: 'Ask AI' });
    if (text.length >= 2) out.push({ kind: 'all', q: text, section: '' });
    return out;
  }, [q, ai, results, recent, actions, words]);

  const current = rows.length ? Math.min(active, rows.length - 1) : -1;

  useEffect(() => {
    if (current >= 0) document.getElementById(rowId(current))?.scrollIntoView({ block: 'nearest' });
  }, [current]);

  const ask = async (text) => {
    const question = (text || '').trim();
    if (!question) return;
    rememberSearch(question);
    setAi({ q: question, loading: true, items: [] });
    setActive(0);
    try {
      const res = await searchApi.ask({ q: question, workspace: wid, pages: pagesForAI() });
      const d = unwrapData(res) || {};
      setAi(cur => (cur?.q === question
        ? { q: question, loading: false, used: !!d.ai, answer: d.answer || '', notice: d.notice || '', items: d.items || [] }
        : cur));
    } catch (err) {
      setAi(cur => (cur?.q === question
        ? { q: question, loading: false, items: [], error: errorText(err, 'The AI helper couldn’t answer just now. Try again.') }
        : cur));
    }
  };

  const go = (url) => { close(); navigate(url); };

  const pick = (row) => {
    if (!row) return;
    const text = q.trim();
    if (row.kind === 'item') { rememberItem(row.item); if (text) rememberSearch(text); go(row.item.url); }
    else if (row.kind === 'page') { if (text) rememberSearch(text); go(row.page.to); }
    else if (row.kind === 'action') { close(); if (row.action.run) row.action.run(); else navigate(row.action.to); }
    else if (row.kind === 'ask') ask(row.q);
    else if (row.kind === 'query') { setQ(row.q); inputRef.current?.focus(); }
    else if (row.kind === 'all') { rememberSearch(row.q); go(`/search?q=${encodeURIComponent(row.q)}`); }
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!rows.length) return;
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setActive(i => (Math.min(i, rows.length - 1) + step + rows.length) % rows.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if ((e.ctrlKey || e.metaKey) && q.trim()) ask(q);
      else pick(rows[current]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      if (ai) setAi(null); else close();
    } else if (e.key === 'Tab') {
      e.preventDefault(); // keep focus in the search box
    }
  };

  if (!open) return null;

  const text = q.trim();
  const nothingFound = !ai && !loading && !error && results && text.length >= 2
    && RESULT_TYPES.every(t => !(results[t.key] || []).length)
    && !rows.some(r => r.kind === 'page' || r.kind === 'action');
  let lastSection = null;

  return (
    <div className="qs-wrap" onMouseDown={e => { if (e.target === e.currentTarget) close(); }} data-quick-search>
      <style>{CSS}</style>
      <div className="qs-panel no-sheet" role="dialog" aria-modal="true" aria-label="Quick search" onKeyDown={onKeyDown}>
        <div className="qs-top">
          {loading ? <Loader2 size={18} className="qs-spin" /> : <Search size={18} style={{ color: '#1976D2', flexShrink: 0 }} />}
          <input ref={inputRef} className="qs-input" value={q} onChange={e => setQ(e.target.value)}
            placeholder={activeWorkspace ? `Search ${activeWorkspace.name} or ask a question…` : 'Search pages or ask a question…'}
            role="combobox" aria-expanded="true" aria-controls="qs-list" aria-autocomplete="list"
            aria-activedescendant={current >= 0 ? rowId(current) : undefined}
            autoComplete="off" spellCheck={false} maxLength={300} data-quick-search-input />
          {q && <button type="button" className="qs-clear" aria-label="Clear search" onClick={() => { setQ(''); inputRef.current?.focus(); }}><X size={14} /></button>}
          <kbd className="qs-kbd qs-hide-sm">Esc</kbd>
          <button type="button" className="qs-close-sm" onClick={close}>Close</button>
        </div>

        {error && <div className="qs-error" role="alert"><AlertCircle size={15} /> {error}</div>}

        <div className="qs-list" id="qs-list" role="listbox" aria-label="Search results">
          {ai && (
            <div className="qs-answer" data-ai-answer aria-live="polite">
              <div className="qs-answer-head"><Sparkles size={14} /> {ai.loading ? 'Looking through your workspace…' : ai.used ? 'AI answer' : 'Keyword matches'}</div>
              <p className="qs-question">“{ai.q}”</p>
              {ai.loading ? (
                <><div className="qs-shimmer" /><div className="qs-shimmer" style={{ width: '70%' }} /></>
              ) : ai.error ? (
                <p className="qs-answer-text" style={{ color: '#C62828' }}>{ai.error}</p>
              ) : (
                <>
                  {ai.answer && <p className="qs-answer-text" data-ai-text>{ai.answer}</p>}
                  {ai.notice && <p className="qs-note"><AlertCircle size={14} style={{ flexShrink: 0, marginTop: 1 }} /> {ai.notice}</p>}
                  {!ai.answer && !ai.items.length && <p className="qs-answer-text">Nothing in this workspace matches. Try other words.</p>}
                </>
              )}
              <button type="button" className="qs-back" onClick={() => { setAi(null); inputRef.current?.focus(); }}>
                <ArrowLeft size={13} /> Back to results
              </button>
            </div>
          )}
          {nothingFound && (
            <div className="qs-empty">Nothing in {activeWorkspace?.name || 'your workspaces'} matches “{text}”. Try fewer words, or ask AI.</div>
          )}
          {rows.map((row, i) => {
            const header = row.section && row.section !== lastSection ? <div className="qs-section" role="presentation">{row.section}</div> : null;
            lastSection = row.section;
            return (
              <Fragment key={`${row.kind}-${row.item?.type || ''}-${row.item?.id ?? row.page?.to ?? row.action?.id ?? row.q ?? i}`}>
                {header}
                <Row row={row} index={i} selected={i === current} words={row.kind === 'query' ? [] : words}
                  showType={!!ai || !text} onPick={pick} onHover={setActive} />
              </Fragment>
            );
          })}
        </div>

        <div className="qs-foot">
          <span className="qs-hide-sm"><b>↑↓</b> move</span>
          <span className="qs-hide-sm"><b>Enter</b> open</span>
          <span className="qs-hide-sm"><b>{MOD_KEY}Enter</b> ask AI</span>
          <span className="qs-hide-sm"><b>Esc</b> {ai ? 'back' : 'close'}</span>
          <span style={{ marginLeft: 'auto' }}>{activeWorkspace ? <>Searching <b>{activeWorkspace.name}</b></> : 'Pages and actions'}</span>
        </div>
      </div>
    </div>
  );
}
