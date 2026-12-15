import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Search as SearchIcon, Sparkles, X, Clock, Loader2, AlertCircle, ArrowRight, LayoutGrid, FileText,
  Keyboard, RotateCcw,
} from 'lucide-react';
import { useStore } from '../store';
import { search as searchApi, unwrapData } from '../services/api';
import errorText from '../utils/errorText';
import Avatar from '../components/common/Avatar';
import {
  RESULT_TYPES, TYPE_INFO, pageByPath, matchPages, pagesForAI, itemDetail, isOverdue, looksLikeQuestion,
  searchWords, recentSearches, rememberSearch, forgetSearch, clearSearches, rememberItem, MOD_KEY,
} from '../utils/searchKit';

// The Search page: everything in your workspace (or all of them) that
// matches, with a filter per kind, and an AI answer for questions.
// /search?q=budget&type=tasks&scope=all

const PER_TYPE = 8;
const EXAMPLES = ['my tasks', 'overdue', 'Where do I request time off?', 'What is due this week?'];

const CSS = `
.sp-wrap{max-width:1000px;margin:0 auto;padding:24px 20px 48px}
.sp-h1{font-size:22px;font-weight:800;color:var(--text);margin:0;display:flex;align-items:center;gap:10px}
.sp-lead{font-size:13.5px;color:var(--text3);margin:4px 0 0}
.sp-form{display:flex;gap:8px;margin-top:18px;flex-wrap:wrap}
.sp-box{flex:1;min-width:240px;position:relative;display:flex;align-items:center}
.sp-input{width:100%;box-sizing:border-box;background:var(--bg2)!important;border:1px solid var(--border);border-radius:12px;padding:13px 40px 13px 42px;color:var(--text);font-size:15px;font-family:inherit;outline:none;transition:border-color .15s,box-shadow .15s}
.sp-input:focus{border-color:#1976D2;box-shadow:0 0 0 3px rgba(25,118,210,.14)}
.sp-btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;padding:0 18px;min-height:46px;border-radius:12px;font-size:14px;font-weight:700;font-family:inherit;cursor:pointer;border:1px solid transparent;white-space:nowrap}
.sp-btn-main{background:#1976D2;color:#fff}.sp-btn-main:hover{background:#1565C0}
.sp-btn-ai{background:var(--bg2);color:#1565C0;border-color:rgba(25,118,210,.35)}.sp-btn-ai:hover{background:var(--brand-bg)}
.sp-btn:disabled{opacity:.55;cursor:default}
.sp-tools{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:14px}
.sp-chip{display:inline-flex;align-items:center;gap:6px;padding:6px 12px;min-height:0!important;border-radius:999px;border:1px solid var(--border);background:var(--bg2);color:var(--text2);font-size:12.5px;font-weight:600;font-family:inherit;cursor:pointer;white-space:nowrap}
.sp-chip:hover{border-color:rgba(25,118,210,.45)}
.sp-chip[aria-pressed="true"]{background:#1976D2;border-color:#1976D2;color:#fff}
.sp-count{font-size:11px;font-weight:700;padding:0 6px;border-radius:999px;background:rgba(25,118,210,.12);color:#1565C0}
.sp-chip[aria-pressed="true"] .sp-count{background:rgba(255,255,255,.22);color:#fff}
.sp-select{margin-left:auto;background:var(--bg2);border:1px solid var(--border);border-radius:10px;padding:6px 10px;color:var(--text);font-size:12.5px;font-weight:600;font-family:inherit}
.sp-section{display:flex;align-items:center;gap:8px;margin:22px 0 8px;font-size:12px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--text3)}
.sp-section-line{flex:1;height:1px;background:var(--border)}
.sp-more{min-height:0!important;border:none;background:none;color:#1976D2;font-size:12px;font-weight:700;cursor:pointer;font-family:inherit;text-transform:none;letter-spacing:0;padding:0}
.sp-list{display:flex;flex-direction:column;gap:6px}
.sp-row{display:flex;align-items:center;gap:12px;padding:11px 14px;border-radius:12px;background:var(--bg2);border:1px solid var(--border);color:var(--text);text-decoration:none;transition:border-color .15s,box-shadow .15s}
.sp-row:hover,.sp-row:focus-visible{border-color:rgba(25,118,210,.55);box-shadow:0 4px 14px -6px rgba(13,71,161,.25);outline:none}
.sp-icon{width:36px;height:36px;border-radius:10px;display:flex;align-items:center;justify-content:center;background:var(--brand-bg);color:#1976D2;flex-shrink:0}
.sp-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.sp-title{font-size:14px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sp-sub{font-size:12px;color:var(--text3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sp-snip{font-size:12.5px;color:var(--text2);overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.sp-mark{background:rgba(33,150,243,.22);color:inherit;border-radius:3px;padding:0 1px}
.sp-tag{flex-shrink:0;font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;background:rgba(25,118,210,.1);color:#1565C0;white-space:nowrap}
.sp-tag-warn{background:rgba(198,40,40,.08);color:#C62828}
.sp-card{background:var(--bg2);border:1px solid var(--border);border-radius:14px;padding:18px}
.sp-answer{margin-top:18px;padding:18px 20px;border-radius:14px;background:linear-gradient(135deg,rgba(21,101,192,.08),rgba(66,165,245,.1));border:1px solid rgba(25,118,210,.22)}
.sp-answer-head{display:flex;align-items:center;gap:8px;font-size:12px;font-weight:800;color:#1565C0;text-transform:uppercase;letter-spacing:.05em}
.sp-answer-text{font-size:15px;line-height:1.6;color:var(--text);margin:10px 0 0}
.sp-note{display:flex;gap:6px;font-size:12.5px;color:var(--text2);margin:8px 0 0}
.sp-shimmer{height:12px;border-radius:6px;margin-top:12px;background:linear-gradient(90deg,rgba(25,118,210,.08),rgba(25,118,210,.2),rgba(25,118,210,.08));background-size:200% 100%;animation:spShim 1.2s linear infinite}
@keyframes spShim{from{background-position:200% 0}to{background-position:-200% 0}}
.sp-error{display:flex;align-items:center;gap:10px;margin-top:18px;padding:12px 14px;border-radius:12px;background:rgba(198,40,40,.07);color:#C62828;font-size:13.5px}
.sp-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:14px;margin-top:22px}
.sp-h2{font-size:13px;font-weight:800;color:var(--text);margin:0 0 10px;display:flex;align-items:center;gap:8px}
.sp-recent{display:flex;align-items:center;gap:8px;padding:7px 8px;border-radius:9px;cursor:pointer;color:var(--text);font-size:13.5px}
.sp-recent:hover{background:var(--brand-bg)}
.sp-x{min-height:0!important;margin-left:auto;border:none;background:none;color:var(--text3);cursor:pointer;display:flex;padding:3px;border-radius:6px}
.sp-x:hover{color:#1565C0;background:var(--bg3)}
.sp-kbd{font-size:11px;font-weight:700;padding:1px 6px;border:1px solid var(--border);border-radius:6px;background:var(--bg);color:var(--text2)}
.sp-spin{animation:spSpin .8s linear infinite}@keyframes spSpin{to{transform:rotate(360deg)}}
@media (max-width:640px){.sp-wrap{padding:16px 14px 40px}.sp-select{margin-left:0}.sp-btn{flex:1}}
@media (prefers-reduced-motion:reduce){.sp-shimmer,.sp-spin{animation:none}}
`;

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function Highlight({ text, words }) {
  if (!text) return null;
  const parts = words?.length ? String(text).split(new RegExp(`(${words.map(escapeRe).join('|')})`, 'ig')) : [text];
  return parts.map((part, i) => (i % 2 ? <mark key={i} className="sp-mark">{part}</mark> : <Fragment key={i}>{part}</Fragment>));
}

function ResultRow({ item, words, showWorkspace, onOpen }) {
  const info = item.type === 'page' ? TYPE_INFO.page : TYPE_INFO[item.type];
  const Icon = item.type === 'page' ? (pageByPath(item.url)?.Icon || LayoutGrid) : (info?.Icon || FileText);
  const detail = item.type === 'page' ? item.subtitle : itemDetail({ ...item, showWorkspace });
  const overdue = isOverdue(item);
  return (
    <a href={item.url} className="sp-row" data-result={item.type} onClick={e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; // let the browser open a new tab
      e.preventDefault();
      onOpen(item);
    }}>
      {item.type === 'person'
        ? <Avatar user={{ full_name: item.title.replace(/ \(you\)$/, ''), username: item.title, avatar_url: item.avatar_url || undefined }} size={36} />
        : <span className="sp-icon"><Icon size={17} /></span>}
      <span className="sp-main">
        <span className="sp-title"><Highlight text={item.title} words={words} /></span>
        {detail && <span className="sp-sub">{detail}</span>}
        {item.snippet && <span className="sp-snip"><Highlight text={item.snippet} words={words} /></span>}
      </span>
      {item.reason && <span className="sp-tag">{item.reason}</span>}
      {overdue && !item.reason && <span className="sp-tag sp-tag-warn">Overdue</span>}
      <ArrowRight size={15} style={{ color: 'var(--text3)', flexShrink: 0 }} />
    </a>
  );
}

export default function SearchPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { activeWorkspace, workspaces } = useStore();
  const wid = activeWorkspace?.id;
  const q = (params.get('q') || '').trim();
  const type = RESULT_TYPES.some(t => t.key === params.get('type')) ? params.get('type') : 'all';
  const scope = params.get('scope') === 'all' ? 'all' : 'workspace';
  const manyWorkspaces = (workspaces?.length || 0) > 1;

  const [text, setText] = useState(q);
  const [all, setAll] = useState(null);         // every kind, PER_TYPE each
  const [one, setOne] = useState(null);         // the filtered kind, up to 30
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [ai, setAi] = useState(null);
  const [recent, setRecent] = useState(recentSearches);
  const inputRef = useRef(null);
  const reqRef = useRef(0);
  const askedRef = useRef('');
  const pendingAsk = useRef('');

  useEffect(() => { setText(q); }, [q]);
  useEffect(() => { if (!q) inputRef.current?.focus(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const setParam = (changes, replace = true) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) => { if (v) next.set(k, v); else next.delete(k); });
    setParams(next, { replace });
  };

  // Every kind, a few each (also gives the counts on the filter chips).
  useEffect(() => {
    if (!q) { setAll(null); setError(''); return; }
    const id = ++reqRef.current;
    setLoading(true);
    setError('');
    searchApi.global(q, { workspace: scope === 'all' ? undefined : wid, limit: PER_TYPE })
      .then(res => { if (id === reqRef.current) setAll(unwrapData(res)); })
      .catch(err => { if (id === reqRef.current) { setAll(null); setError(errorText(err, 'Search isn’t working right now. Try again in a moment.')); } })
      .finally(() => { if (id === reqRef.current) setLoading(false); });
  }, [q, scope, wid, retry]);

  // One kind, more of it, when a filter is picked.
  useEffect(() => {
    setOne(null);
    if (!q || type === 'all') return undefined;
    let live = true;
    searchApi.global(q, { workspace: scope === 'all' ? undefined : wid, types: type, limit: 30 })
      .then(res => { if (live) setOne(unwrapData(res)?.[type] || []); })
      .catch(() => { if (live) setOne(null); });
    return () => { live = false; };
  }, [q, scope, wid, type, retry]);

  const ask = async (question) => {
    const asked = (question || '').trim();
    if (!asked) return;
    askedRef.current = asked;
    setAi({ q: asked, loading: true, items: [] });
    try {
      const res = await searchApi.ask({ q: asked, workspace: scope === 'all' ? undefined : wid, pages: pagesForAI() });
      const d = unwrapData(res) || {};
      if (askedRef.current === asked) setAi({ q: asked, loading: false, used: !!d.ai, answer: d.answer || '', notice: d.notice || '', items: d.items || [] });
    } catch (err) {
      if (askedRef.current === asked) setAi({ q: asked, loading: false, items: [], error: errorText(err, 'The AI helper couldn’t answer just now. Try again.') });
    }
  };

  // Questions get an AI answer as well as the keyword results (and so does
  // anything sent with the Ask AI button).
  // A short wait first: right after the page loads, the workspace can still
  // change once, and each question costs an AI call.
  useEffect(() => {
    if (!(q && (pendingAsk.current === q || looksLikeQuestion(q)))) { askedRef.current = ''; setAi(null); return undefined; }
    setAi({ q, loading: true, items: [] });
    const t = setTimeout(() => { pendingAsk.current = ''; ask(q); }, 450);
    return () => clearTimeout(t);
  }, [q, scope, wid]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = (e, override) => {
    e?.preventDefault();
    const value = (override ?? text).trim();
    if (!value) { inputRef.current?.focus(); return; }
    rememberSearch(value);
    setRecent(recentSearches());
    if (value === q) { setRetry(n => n + 1); if (looksLikeQuestion(value)) ask(value); return; }
    const next = new URLSearchParams(params);
    next.set('q', value);
    setParams(next);
  };

  const open = (item) => { rememberItem(item); navigate(item.url); };

  const words = useMemo(() => searchWords(q), [q]);
  const pages = useMemo(() => (q ? matchPages(q, 4) : []), [q]);
  const counts = useMemo(() => Object.fromEntries(RESULT_TYPES.map(t => [t.key, all?.[t.key]?.length || 0])), [all]);
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const showWorkspace = scope === 'all' && manyWorkspaces;
  const where = scope === 'all' ? 'all your workspaces' : (activeWorkspace?.name || 'your workspace');

  return (
    <div className="sp-wrap">
      <style>{CSS}</style>
      <h1 className="sp-h1"><SearchIcon size={22} style={{ color: '#1976D2' }} /> Search</h1>
      <p className="sp-lead">Find tasks, projects, people, notes, wiki pages, files and messages in {where}, or ask a question.</p>

      <form className="sp-form" onSubmit={submit} role="search">
        <div className="sp-box">
          <SearchIcon size={18} style={{ position: 'absolute', left: 14, color: 'var(--text3)', pointerEvents: 'none' }} />
          <input ref={inputRef} className="sp-input" value={text} onChange={e => setText(e.target.value)}
            placeholder="Search, or ask something like “what is due this week?”" aria-label="Search"
            autoComplete="off" maxLength={300} data-search-input />
          {text && (
            <button type="button" className="sp-x" aria-label="Clear search" style={{ position: 'absolute', right: 10 }}
              onClick={() => { setText(''); setParams(new URLSearchParams(), { replace: true }); inputRef.current?.focus(); }}>
              <X size={16} />
            </button>
          )}
        </div>
        <button type="submit" className="sp-btn sp-btn-main" disabled={loading && text.trim() === q} data-search-submit>
          {loading ? <Loader2 size={16} className="sp-spin" /> : <SearchIcon size={16} />} Search
        </button>
        <button type="button" className="sp-btn sp-btn-ai" disabled={!text.trim() || ai?.loading} data-ask-ai
          onClick={() => {
            const v = text.trim();
            if (!v) return;
            rememberSearch(v);
            setRecent(recentSearches());
            if (v !== q) { pendingAsk.current = v; setParam({ q: v }, false); } else ask(v);
          }}>
          <Sparkles size={16} /> Ask AI
        </button>
      </form>

      {q && (
        <div className="sp-tools">
          <button type="button" className="sp-chip" aria-pressed={type === 'all'} onClick={() => setParam({ type: '' })}>
            All {all && <span className="sp-count">{total}</span>}
          </button>
          {RESULT_TYPES.map(t => (
            <button key={t.key} type="button" className="sp-chip" aria-pressed={type === t.key} data-filter={t.key}
              onClick={() => setParam({ type: t.key })}>
              <t.Icon size={13} /> {t.label}
              {all && counts[t.key] > 0 && <span className="sp-count">{counts[t.key] >= PER_TYPE ? `${PER_TYPE}+` : counts[t.key]}</span>}
            </button>
          ))}
          {manyWorkspaces && (
            <select className="sp-select" value={scope} aria-label="Where to search" onChange={e => setParam({ scope: e.target.value === 'all' ? 'all' : '' })}>
              <option value="workspace">{activeWorkspace ? `In ${activeWorkspace.name}` : 'This workspace'}</option>
              <option value="all">In all my workspaces</option>
            </select>
          )}
        </div>
      )}

      {ai && (
        <div className="sp-answer" data-ai-answer aria-live="polite">
          <div className="sp-answer-head"><Sparkles size={15} /> {ai.loading ? 'Looking through your workspace…' : ai.used ? 'AI answer' : 'Keyword matches'}</div>
          {ai.loading ? (
            <><div className="sp-shimmer" /><div className="sp-shimmer" style={{ width: '65%' }} /></>
          ) : ai.error ? (
            <p className="sp-answer-text" style={{ color: '#C62828' }}>{ai.error}</p>
          ) : (
            <>
              {ai.answer && <p className="sp-answer-text" data-ai-text>{ai.answer}</p>}
              {ai.notice && <p className="sp-note"><AlertCircle size={14} style={{ flexShrink: 0, marginTop: 2 }} /> {ai.notice}</p>}
              {ai.items.length > 0 && (
                <div className="sp-list" style={{ marginTop: 12 }}>
                  {ai.items.map(item => <ResultRow key={`ai-${item.type}-${item.id}`} item={item} words={words} showWorkspace={showWorkspace} onOpen={open} />)}
                </div>
              )}
              {!ai.answer && !ai.items.length && <p className="sp-answer-text">Nothing in {where} answers that. Try other words.</p>}
            </>
          )}
        </div>
      )}

      {error && (
        <div className="sp-error" role="alert">
          <AlertCircle size={16} /> {error}
          <button type="button" className="sp-chip" style={{ marginLeft: 'auto' }} onClick={() => setRetry(n => n + 1)}><RotateCcw size={13} /> Try again</button>
        </div>
      )}

      {q && !error && (
        <div data-results>
          {type === 'all' && pages.length > 0 && (
            <>
              <div className="sp-section">Pages <span className="sp-section-line" /></div>
              <div className="sp-list">
                {pages.map(p => (
                  <ResultRow key={p.to} item={{ type: 'page', id: p.to, title: p.label, subtitle: p.desc, url: p.to }} words={words} onOpen={item => navigate(item.url)} />
                ))}
              </div>
            </>
          )}

          {type === 'all' ? (
            all && RESULT_TYPES.filter(t => counts[t.key]).map(t => (
              <Fragment key={t.key}>
                <div className="sp-section">
                  <t.Icon size={14} style={{ color: '#1976D2' }} /> {t.label}
                  <span className="sp-section-line" />
                  {counts[t.key] >= PER_TYPE && <button type="button" className="sp-more" onClick={() => setParam({ type: t.key })}>Show more {t.label.toLowerCase()}</button>}
                </div>
                <div className="sp-list">
                  {all[t.key].map(item => <ResultRow key={`${item.type}-${item.id}`} item={item} words={words} showWorkspace={showWorkspace} onOpen={open} />)}
                </div>
              </Fragment>
            ))
          ) : (
            <>
              <div className="sp-section">{TYPE_INFO[RESULT_TYPES.find(t => t.key === type).type].label} <span className="sp-section-line" /></div>
              {one === null ? (
                <div className="sp-sub" style={{ padding: 8 }}><Loader2 size={14} className="sp-spin" /> Searching…</div>
              ) : one.length ? (
                <div className="sp-list">
                  {one.map(item => <ResultRow key={`${item.type}-${item.id}`} item={item} words={words} showWorkspace={showWorkspace} onOpen={open} />)}
                </div>
              ) : (
                <div className="sp-card" style={{ fontSize: 13.5, color: 'var(--text2)' }}>No {RESULT_TYPES.find(t => t.key === type).label.toLowerCase()} match “{q}”.</div>
              )}
            </>
          )}

          {all && !loading && total === 0 && !pages.length && !(ai && (ai.loading || ai.items.length || ai.answer)) && (
            <div className="sp-card" style={{ marginTop: 22, textAlign: 'center' }} data-no-results>
              <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)' }}>Nothing in {where} matches “{q}”</div>
              <p style={{ fontSize: 13, color: 'var(--text2)', margin: '6px 0 14px' }}>
                Try fewer or different words{manyWorkspaces && scope !== 'all' ? ', search all your workspaces,' : ''} or ask the AI helper.
              </p>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
                {!ai && <button type="button" className="sp-btn sp-btn-ai" onClick={() => ask(q)}><Sparkles size={15} /> Ask AI</button>}
                {manyWorkspaces && scope !== 'all' && <button type="button" className="sp-btn sp-btn-ai" onClick={() => setParam({ scope: 'all' })}>Search all workspaces</button>}
              </div>
            </div>
          )}
        </div>
      )}

      {!q && (
        <div className="sp-grid">
          <div className="sp-card">
            <h2 className="sp-h2"><Clock size={15} style={{ color: '#1976D2' }} /> Recent searches
              {recent.length > 0 && <button type="button" className="sp-more" style={{ marginLeft: 'auto' }} onClick={() => { clearSearches(); setRecent([]); }}>Clear</button>}
            </h2>
            {recent.length ? recent.map(s => (
              <div key={s} className="sp-recent" role="button" tabIndex={0} onClick={() => submit(null, s)}
                onKeyDown={e => { if (e.key === 'Enter') submit(null, s); }}>
                <Clock size={13} style={{ color: 'var(--text3)', flexShrink: 0 }} />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s}</span>
                <button type="button" className="sp-x" aria-label={`Remove “${s}”`} onClick={e => { e.stopPropagation(); forgetSearch(s); setRecent(recentSearches()); }}><X size={13} /></button>
              </div>
            )) : <p style={{ fontSize: 13, color: 'var(--text3)', margin: 0 }}>Your searches show up here.</p>}
          </div>
          <div className="sp-card">
            <h2 className="sp-h2"><Sparkles size={15} style={{ color: '#1976D2' }} /> Try</h2>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {EXAMPLES.map(ex => <button key={ex} type="button" className="sp-chip" onClick={() => submit(null, ex)}>{ex}</button>)}
            </div>
            <p style={{ fontSize: 12.5, color: 'var(--text2)', margin: '14px 0 0', lineHeight: 1.6 }}>
              “my tasks” lists what’s assigned to you and “overdue” what’s late. Ask a question and the AI helper answers with links.
            </p>
          </div>
          <div className="sp-card">
            <h2 className="sp-h2"><Keyboard size={15} style={{ color: '#1976D2' }} /> From anywhere</h2>
            <p style={{ fontSize: 13, color: 'var(--text2)', margin: 0, lineHeight: 1.7 }}>
              Press <span className="sp-kbd">{MOD_KEY}K</span> on any page to search without leaving it. Use <span className="sp-kbd">↑</span> <span className="sp-kbd">↓</span> and <span className="sp-kbd">Enter</span> to open a result, or <span className="sp-kbd">{MOD_KEY}Enter</span> to ask AI.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
