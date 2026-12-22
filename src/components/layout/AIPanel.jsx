// RemoTeam AI: the button in the top bar and the panel it opens. Ask about
// your work or how to do something in RemoTeam; the answers follow the rules
// listed under "How RemoTeam AI works", which the server enforces.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowUp, Check, ChevronDown, ChevronUp, Loader2, RotateCcw, ShieldCheck, X } from 'lucide-react';
import { useStore } from '../../store';
import { ai } from '../../services/api';
import RemoTeamAILogo from '../brand/RemoTeamAILogo';

export const OPEN_AI = 'rtm:open-ai';
export const openAI = prompt => window.dispatchEvent(new CustomEvent(OPEN_AI, { detail: { prompt } }));

const STORE_KEY = 'rtm-ai-panel';
const MAX_INPUT = 2000;

// Shown in the panel; the same rules are given to the model on the server.
export const AI_RULES = [
  'Answers from your workspace and RemoTeam itself. When it doesn’t know, it says so instead of guessing.',
  'Never makes up tasks, people, dates, numbers or pages.',
  'Only sees what you can already see: your tasks, your projects and your workspace’s people. It doesn’t read private messages.',
  'Never asks for passwords or payment details, and never shares anyone’s email or phone number.',
  'Suggests; you decide. It doesn’t change anything for you.',
  'Stays respectful and on work topics.',
];

const SUGGESTIONS = [
  [/^\/(dashboard)?$/, ['Run me through today', 'What’s overdue?', 'What should I focus on first?']],
  [/^\/(tasks|projects|sprints)/, ['What’s overdue?', 'Which tasks are due this week?', 'Help me break a task into steps']],
  [/^\/(calendar|schedule)/, ['What deadlines are coming up?', 'Help me plan my week', 'What’s due today?']],
  [/^\/chat/, ['How do I record a video clip?', 'How do I forward a message?', 'How do pins work?']],
  [/^\/time-tracker/, ['How do I track time on a task?', 'How do I add time I forgot to track?', 'How do reports work?']],
  [/^\/(team|org-chart|directory)/, ['Who is on my team?', 'How do I invite someone?', 'How do roles work?']],
  [/^\/games/, ['Which games can we play?', 'How do levels work?', 'How does the leaderboard work?']],
];
const DEFAULT_SUGGESTIONS = ['Run me through today', 'What can RemoTeam do for my team?', 'Where do I start?'];

const readSaved = () => { try { return JSON.parse(sessionStorage.getItem(STORE_KEY)) || []; } catch { return []; } };
const save = msgs => { try { sessionStorage.setItem(STORE_KEY, JSON.stringify(msgs.slice(-30))); } catch { /* private mode */ } };

function problemText(err) {
  const status = err?.response?.status;
  if (status === 503) return 'RemoTeam AI isn’t set up on this server yet. An admin can add an AI key in the server settings.';
  if (status === 429) return 'That’s a lot of questions in a short time. Try again in a minute.';
  if (status === 400) return err?.response?.data?.detail || err?.response?.data?.error || 'That question couldn’t be sent. Try shorter wording.';
  return 'The AI service didn’t answer just now. Try again in a moment.';
}

// Plain text with **bold**, "• " lists and [links](/page) to RemoTeam pages.
export function Answer({ text, onGo }) {
  const lines = String(text || '').split('\n');
  const inline = (line, key) => {
    const out = [];
    const re = /\*\*([^*]+)\*\*|\[([^\]]+)\]\((\/[^)\s]*)\)/g;
    let last = 0;
    let m;
    let i = 0;
    while ((m = re.exec(line))) {
      if (m.index > last) out.push(line.slice(last, m.index));
      if (m[1]) out.push(<strong key={`${key}-${i++}`}>{m[1]}</strong>);
      else {
        const to = m[3];
        out.push(<a key={`${key}-${i++}`} href={to} onClick={e => { e.preventDefault(); onGo(to); }} style={{ color: '#1976D2', fontWeight: 700 }}>{m[2]}</a>);
      }
      last = m.index + m[0].length;
    }
    if (last < line.length) out.push(line.slice(last));
    return out;
  };
  return (
    <div style={{ display: 'grid', gap: 4 }}>
      {lines.map((l, i) => {
        if (!l.trim()) return <div key={i} style={{ height: 4 }} />;
        const bullet = /^\s*(?:[•*-]|\d+[.)])\s+/.exec(l);
        if (bullet) {
          return <div key={i} style={{ display: 'flex', gap: 7 }}><span style={{ color: '#1976D2', fontWeight: 800 }}>{/\d/.test(bullet[0]) ? bullet[0].trim() : '•'}</span><span>{inline(l.slice(bullet[0].length), i)}</span></div>;
        }
        return <div key={i}>{inline(l, i)}</div>;
      })}
    </div>
  );
}

export function AILauncher() {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState('');

  useEffect(() => {
    const onOpen = e => { setOpen(true); if (e.detail?.prompt) setPending(e.detail.prompt); };
    window.addEventListener(OPEN_AI, onOpen);
    return () => window.removeEventListener(OPEN_AI, onOpen);
  }, []);

  return (
    <>
      <button type="button" className="topbar-ai" onClick={() => setOpen(o => !o)} aria-expanded={open} aria-label="Ask RemoTeam AI" title="Ask RemoTeam AI" data-ai-launcher>
        <span className="topbar-ai-mark"><RemoTeamAILogo size={22} white /></span>
        <span className="topbar-ai-text">Ask AI</span>
      </button>
      {open && <AIPanel onClose={() => setOpen(false)} pending={pending} clearPending={() => setPending('')} />}
    </>
  );
}

function AIPanel({ onClose, pending, clearPending }) {
  const { user, activeWorkspace } = useStore();
  const location = useLocation();
  const navigate = useNavigate();
  const [msgs, setMsgs] = useState(readSaved);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const first = (user?.first_name || '').trim();

  const suggestions = useMemo(() => (SUGGESTIONS.find(([re]) => re.test(location.pathname))?.[1]) || DEFAULT_SUGGESTIONS, [location.pathname]);

  useEffect(() => { inputRef.current?.focus(); }, []);
  useEffect(() => { save(msgs); listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' }); }, [msgs]);
  useEffect(() => {
    const esc = e => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [onClose]);

  const ask = useCallback(async question => {
    const q = question.trim().slice(0, MAX_INPUT);
    if (!q || busy) return;
    const history = msgs.filter(m => !m.error).slice(-8).map(m => ({ role: m.role, content: String(m.content).slice(0, 1500) }));
    setMsgs(m => [...m, { role: 'user', content: q }]);
    setText('');
    setBusy(true);
    try {
      const res = await ai.chat({ message: q, history, page: location.pathname, workspace: activeWorkspace?.id || undefined });
      const data = res?.data;
      const reply = typeof data === 'string' ? data : data?.message || '';
      setMsgs(m => [...m, reply ? { role: 'assistant', content: reply } : { role: 'assistant', error: true, content: 'The answer came back empty. Try asking another way.' }]);
    } catch (err) {
      setMsgs(m => [...m, { role: 'assistant', error: true, content: problemText(err) }]);
    } finally {
      setBusy(false);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [busy, msgs, location.pathname, activeWorkspace]);

  useEffect(() => {
    if (pending) { ask(pending); clearPending(); }
  }, [pending]); // eslint-disable-line react-hooks/exhaustive-deps

  const go = to => { navigate(to); if (window.innerWidth < 700) onClose(); };
  const fresh = () => { setMsgs([]); save([]); inputRef.current?.focus(); };

  return createPortal(
    <>
      <div onMouseDown={onClose} className="ai-panel-scrim" aria-hidden="true" />
      <aside role="dialog" aria-label="RemoTeam AI" className="ai-panel no-sheet" data-ai-panel>
        <header style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 14px', borderBottom: '1px solid var(--border)' }}>
          <RemoTeamAILogo size={26} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 800, fontSize: 15, color: 'var(--text)' }}>RemoTeam AI</div>
            <div style={{ fontSize: 11.5, color: 'var(--text3)' }}>{activeWorkspace?.name ? `Working in ${activeWorkspace.name}` : 'Your guide to RemoTeam'}</div>
          </div>
          {msgs.length > 0 && <button type="button" onClick={fresh} className="ai-icon-btn" title="New chat" aria-label="New chat" data-ai-new><RotateCcw size={16} /></button>}
          <button type="button" onClick={onClose} className="ai-icon-btn" title="Close (Esc)" aria-label="Close" data-ai-close><X size={17} /></button>
        </header>

        <div ref={listRef} style={{ flex: 1, overflowY: 'auto', padding: '16px 14px' }} data-ai-messages>
          {!msgs.length ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', padding: '28px 8px 8px' }}>
              <div className="ai-hero-mark"><RemoTeamAILogo size={46} /></div>
              <div style={{ fontWeight: 800, fontSize: 17, color: 'var(--text)', marginTop: 14 }}>{first ? `Hi ${first}, how can I help?` : 'How can I help?'}</div>
              <div style={{ fontSize: 13.5, color: 'var(--text2)', marginTop: 6, lineHeight: 1.5, maxWidth: 300 }}>
                Ask about your tasks, deadlines and team, or how to do something in RemoTeam.
              </div>
              <div style={{ display: 'grid', gap: 8, width: '100%', marginTop: 18 }}>
                {suggestions.map(s => (
                  <button key={s} type="button" onClick={() => ask(s)} className="ai-suggestion" data-ai-suggestion>{s}</button>
                ))}
              </div>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 12 }}>
              {msgs.map((m, i) => (m.role === 'user' ? (
                <div key={i} style={{ justifySelf: 'end', maxWidth: '86%', background: '#1976D2', color: '#fff', padding: '9px 12px', borderRadius: '14px 14px 4px 14px', fontSize: 13.5, lineHeight: 1.5, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }} data-ai-question>{m.content}</div>
              ) : (
                <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }} data-ai-answer={m.error ? 'error' : 'ok'}>
                  <RemoTeamAILogo size={22} style={{ marginTop: 2 }} />
                  <div style={{ flex: 1, minWidth: 0, background: m.error ? 'rgba(198,40,40,0.06)' : 'var(--bg)', border: `1px solid ${m.error ? 'rgba(198,40,40,0.25)' : 'var(--border)'}`, padding: '9px 12px', borderRadius: '4px 14px 14px 14px', fontSize: 13.5, lineHeight: 1.55, color: m.error ? '#C62828' : 'var(--text)', wordBreak: 'break-word' }}>
                    <Answer text={m.content} onGo={go} />
                  </div>
                </div>
              )))}
              {busy && (
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', color: 'var(--text3)', fontSize: 13 }} data-ai-thinking>
                  <RemoTeamAILogo size={22} /> <Loader2 size={15} className="rtm-spin" /> Thinking…
                </div>
              )}
            </div>
          )}
        </div>

        <div style={{ padding: '10px 12px 12px', borderTop: '1px solid var(--border)' }}>
          <button type="button" onClick={() => setShowRules(s => !s)} className="ai-rules-toggle" aria-expanded={showRules} data-ai-rules-toggle>
            <ShieldCheck size={14} /> How RemoTeam AI works {showRules ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
          </button>
          {showRules && (
            <ul style={{ listStyle: 'none', margin: '2px 0 10px', padding: 0, display: 'grid', gap: 6 }} data-ai-rules>
              {AI_RULES.map(r => (
                <li key={r} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 12.5, color: 'var(--text2)', lineHeight: 1.45 }}>
                  <Check size={14} style={{ color: '#1976D2', flexShrink: 0, marginTop: 2 }} />
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          )}
          <form onSubmit={e => { e.preventDefault(); ask(text); }} className="ai-composer">
            <textarea ref={inputRef} value={text} rows={1} maxLength={MAX_INPUT} placeholder="Ask RemoTeam AI…" aria-label="Ask RemoTeam AI" data-ai-input
              onChange={e => setText(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(text); } }} />
            <button type="submit" disabled={!text.trim() || busy} aria-label="Send" data-ai-send><ArrowUp size={16} /></button>
          </form>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginTop: 7, fontSize: 11.5, color: 'var(--text3)' }}>
            <span>RemoTeam AI can make mistakes. Check important details.</span>
            <a href="/ai" onClick={e => { e.preventDefault(); go('/ai'); }} style={{ color: '#1976D2', fontWeight: 700, whiteSpace: 'nowrap' }}>Full assistant</a>
          </div>
        </div>
      </aside>
    </>,
    document.body,
  );
}
