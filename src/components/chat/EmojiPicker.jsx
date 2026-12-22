// The emoji picker: search by name, the emoji you use most, a "getting work
// done" set for quick answers, then every emoji by group. Pointing at one shows
// its name at the bottom. The full emoji list (with names) loads the first
// time a picker opens, so it never slows down the first page.
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Apple, Car, CheckCircle2, Clock, Flag, Heart, Lightbulb, Loader2, PawPrint, Search, Smile, Trophy, X,
} from 'lucide-react';

const BLUE = '#1976D2';
const DARK = '#0D47A1';
const SOFT = 'rgba(25,118,210,0.10)';

// Quick answers at work, each with a plain meaning.
const WORK = [
  { e: '✅', n: 'Done', d: 'Mark it as done' },
  { e: '👀', n: 'Looking', d: "Show you're looking into it" },
  { e: '🙌', n: 'Nice work', d: 'Celebrate a win' },
  { e: '🙏', n: 'Thank you', d: 'Say thanks' },
  { e: '➕', n: 'I agree', d: 'Show you agree' },
  { e: '👏', n: 'Well done', d: 'Applaud the effort' },
  { e: '💡', n: 'Good idea', d: 'Point out a good idea' },
  { e: '🎯', n: 'On target', d: 'Right on the mark' },
  { e: '👋', n: 'Hello', d: 'Say hello' },
  { e: '👍', n: 'Sounds good', d: 'Give a thumbs up' },
  { e: '🎉', n: 'Celebrate', d: 'Celebrate together' },
  { e: '1️⃣', n: 'Option 1', d: 'Vote for option 1' },
  { e: '2️⃣', n: 'Option 2', d: 'Vote for option 2' },
  { e: '3️⃣', n: 'Option 3', d: 'Vote for option 3' },
  { e: '📣', n: 'Heads up', d: 'Call attention to it' },
  { e: '⏳', n: 'In progress', d: "Show it's being worked on" },
];

// Group names in the data, and the tab each one goes under.
const GROUPS = [
  { key: 'smileys', label: 'Smileys & People', icon: Smile, from: ['smileys_emotion', 'people_body'] },
  { key: 'animals', label: 'Animals & Nature', icon: PawPrint, from: ['animals_nature'] },
  { key: 'food', label: 'Food & Drink', icon: Apple, from: ['food_drink'] },
  { key: 'travel', label: 'Travel & Places', icon: Car, from: ['travel_places'] },
  { key: 'activities', label: 'Activities', icon: Trophy, from: ['activities'] },
  { key: 'objects', label: 'Objects', icon: Lightbulb, from: ['objects'] },
  { key: 'symbols', label: 'Symbols', icon: Heart, from: ['symbols'] },
  { key: 'flags', label: 'Flags', icon: Flag, from: ['flags'] },
];

// Common words people search for that aren't in the official names.
const ALIASES = {
  '+1': ['👍'], thumbsup: ['👍'], yes: ['✅', '👍'], no: ['❌', '👎'], ok: ['👌', '🆗'], lol: ['😂', '🤣', '😆'],
  haha: ['😂', '😆', '😄'], love: ['❤️', '😍', '🥰'], thanks: ['🙏'], agree: ['➕', '👍'], done: ['✅'],
  party: ['🎉', '🥳'], fire: ['🔥'], wow: ['😮', '🤯'], sad: ['😢', '😭'], angry: ['😠', '😡'], check: ['✅', '✔️'],
  cool: ['😎', '🆒'], hi: ['👋'], hello: ['👋'], bye: ['👋'], idea: ['💡'], rocket: ['🚀'], ship: ['🚀'], bug: ['🐛'],
};

const FREQ_KEY = 'rtm-emoji-frequent';
const OLD_RECENT_KEY = 'rtm-recent-emoji';
const DEFAULT_FREQUENT = ['👍', '❤️', '😂', '🎉', '🙏', '👀', '✅', '🔥', '😊'];

function readFrequent() {
  try {
    const raw = JSON.parse(localStorage.getItem(FREQ_KEY) || 'null');
    if (raw && typeof raw === 'object') return raw;
    // Carry over the older "recently used" list.
    const old = JSON.parse(localStorage.getItem(OLD_RECENT_KEY) || '[]');
    const now = Date.now();
    return Object.fromEntries((Array.isArray(old) ? old : []).map((e, i) => [e, [1, now - i]]));
  } catch { return {}; }
}

function countUse(emoji) {
  const freq = readFrequent();
  const [count = 0] = freq[emoji] || [];
  freq[emoji] = [count + 1, Date.now()];
  // Keep the 40 most used.
  const kept = Object.entries(freq).sort((a, b) => b[1][0] - a[1][0] || b[1][1] - a[1][1]).slice(0, 40);
  try { localStorage.setItem(FREQ_KEY, JSON.stringify(Object.fromEntries(kept))); } catch { /* private window */ }
}

function frequentList() {
  const list = Object.entries(readFrequent())
    .sort((a, b) => b[1][0] - a[1][0] || b[1][1] - a[1][1])
    .map(([e]) => e).slice(0, 18);
  return list.length ? list : DEFAULT_FREQUENT;
}

// Newer emoji don't exist on older systems (Windows 10 stops at Emoji 12) and
// would show as empty boxes or as several pictures side by side. Those are
// checked once by drawing them, and left out where the system can't draw them.
function makeChecker() {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.font = '32px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';
    ctx.textBaseline = 'top';
    const one = ctx.measureText('😀').width;
    const colour = text => {
      const pixel = fill => {
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = fill;
        ctx.save(); ctx.scale(1 / 32, 1 / 32); ctx.fillText(text, 0, 0); ctx.restore();
        return ctx.getImageData(0, 0, 1, 1).data.join(',');
      };
      // A colour picture draws the same whatever the text colour is.
      return pixel('#fff') === pixel('#000');
    };
    return text => ctx.measureText(text).width < one * 1.4 && colour(text);
  } catch { return () => true; }
}

let groupsCache = null;
let loading = null;
function loadGroups() {
  if (groupsCache) return Promise.resolve(groupsCache);
  if (!loading) {
    loading = import('unicode-emoji-json/data-by-group.json').then(mod => {
      const data = mod.default || mod;
      const bySlug = Object.fromEntries(data.map(g => [g.slug, g.emojis]));
      const drawable = makeChecker();
      groupsCache = GROUPS.map(g => ({
        ...g,
        items: g.from.flatMap(slug => bySlug[slug] || [])
          .filter(x => parseFloat(x.emoji_version) <= 12.1 || drawable(x.emoji))
          .map(x => ({ e: x.emoji, n: x.name.replace(/^flag: /, '') + (x.name.startsWith('flag: ') ? ' flag' : '') })),
      }));
      return groupsCache;
    }).catch(err => { loading = null; throw err; });
  }
  return loading;
}

const CSS = `
.rtm-ep-cell { width: 100%; aspect-ratio: 1; border: none; background: none; border-radius: 8px; cursor: pointer; font-size: 22px; line-height: 1; padding: 0; display: flex; align-items: center; justify-content: center; }
.rtm-ep-cell:hover, .rtm-ep-cell:focus-visible { background: ${SOFT}; outline: none; }
.rtm-ep-tab { flex: 1; min-width: 0; height: 36px; border: none; background: none; cursor: pointer; color: var(--text3); display: flex; align-items: center; justify-content: center; border-bottom: 2px solid transparent; padding: 0; }
.rtm-ep-tab:hover { color: ${DARK}; }
.rtm-ep-tab.is-on { color: ${BLUE}; border-bottom-color: ${BLUE}; }
.rtm-ep-body::-webkit-scrollbar { width: 8px; }
.rtm-ep-body::-webkit-scrollbar-thumb { background: var(--border); border-radius: 4px; }
`;

const sectionHead = {
  position: 'sticky', top: 0, zIndex: 1, background: 'var(--bg2)', padding: '8px 4px 4px', fontSize: 12.5, fontWeight: 800, color: 'var(--text)',
};

export default function EmojiPicker({ onSelect, onClose, position = 'bottom-left', anchorRect }) {
  const [groups, setGroups] = useState(groupsCache);
  const [failed, setFailed] = useState(false);
  const [search, setSearch] = useState('');
  const [hover, setHover] = useState(null); // {e, n, d}
  const [activeTab, setActiveTab] = useState('frequent');
  const [frequent] = useState(frequentList);
  const ref = useRef(null);
  const bodyRef = useRef(null);
  const searchRef = useRef(null);

  useEffect(() => {
    searchRef.current?.focus({ preventScroll: true });
    if (!groupsCache) loadGroups().then(setGroups).catch(() => setFailed(true));
    const outside = e => { if (ref.current && !ref.current.contains(e.target)) onClose(); };
    const esc = e => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    document.addEventListener('mousedown', outside);
    document.addEventListener('keydown', esc, true);
    return () => { document.removeEventListener('mousedown', outside); document.removeEventListener('keydown', esc, true); };
  }, [onClose]);

  const names = useMemo(() => {
    const map = new Map();
    (groups || []).forEach(g => g.items.forEach(x => map.set(x.e, x.n)));
    WORK.forEach(w => { if (!map.has(w.e)) map.set(w.e, w.n.toLowerCase()); });
    return map;
  }, [groups]);

  const sections = useMemo(() => [
    { key: 'frequent', label: 'Frequently used', icon: Clock, items: frequent.map(e => ({ e, n: names.get(e) || '' })) },
    { key: 'work', label: 'Getting work done', icon: CheckCircle2, items: WORK },
    ...(groups || []),
  ], [frequent, groups, names]);

  const results = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return null;
    const seen = new Set();
    const out = [];
    const add = item => { if (!seen.has(item.e)) { seen.add(item.e); out.push(item); } };
    (ALIASES[q] || []).forEach(e => add({ e, n: names.get(e) || q }));
    WORK.forEach(w => { if (w.n.toLowerCase().includes(q) || w.d.toLowerCase().includes(q)) add(w); });
    const starts = [];
    const contains = [];
    (groups || []).forEach(g => g.items.forEach(x => {
      const n = x.n.toLowerCase();
      if (n.startsWith(q) || n.split(/[\s:-]+/).some(w => w.startsWith(q))) starts.push(x);
      else if (n.includes(q)) contains.push(x);
    }));
    [...starts, ...contains].forEach(add);
    return out.slice(0, 180);
  }, [search, groups, names]);

  const pick = item => {
    countUse(item.e);
    onSelect(item.e);
  };

  const jump = key => {
    setSearch('');
    setActiveTab(key);
    requestAnimationFrame(() => {
      const el = bodyRef.current?.querySelector(`[data-section="${key}"]`);
      if (el && bodyRef.current) bodyRef.current.scrollTop = el.offsetTop - bodyRef.current.offsetTop;
    });
  };

  // Scrolling moves the highlighted tab along.
  const onScroll = () => {
    const body = bodyRef.current;
    if (!body || results) return;
    const top = body.scrollTop + 8;
    let current = 'frequent';
    body.querySelectorAll('[data-section]').forEach(el => { if (el.offsetTop - body.offsetTop <= top) current = el.dataset.section; });
    if (current !== activeTab) setActiveTab(current);
  };

  // One handler for every cell: which emoji is under the pointer.
  const onOver = e => {
    const cell = e.target.closest?.('[data-emoji]');
    if (!cell) return;
    const em = cell.dataset.emoji;
    const work = WORK.find(w => w.e === em && cell.dataset.work);
    setHover(work || { e: em, n: names.get(em) || '' });
  };

  const width = Math.min(352, (typeof window !== 'undefined' ? window.innerWidth : 400) - 16);
  const height = 430;
  let containerStyle;
  if (anchorRect) {
    let top = anchorRect.bottom + 6;
    let left = anchorRect.left;
    if (top + height > window.innerHeight - 8) top = Math.max(8, anchorRect.top - height - 6);
    if (left + width > window.innerWidth - 8) left = window.innerWidth - width - 8;
    if (left < 8) left = 8;
    containerStyle = { position: 'fixed', top, left, zIndex: 9999 };
  } else {
    const at = position === 'top-right' ? { bottom: '100%', right: 0, marginBottom: 6 }
      : position === 'top-left' ? { bottom: '100%', left: 0, marginBottom: 6 } : { top: '100%', left: 0, marginTop: 6 };
    containerStyle = { position: 'absolute', ...at, zIndex: 50 };
  }

  const grid = (items, work = false) => (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(9, 1fr)', gap: 1 }}>
      {items.map(item => (
        <button key={item.e} type="button" className="rtm-ep-cell" data-emoji={item.e} data-work={work ? '1' : undefined}
          aria-label={work ? `${item.n}: ${item.e}` : item.n || item.e} onClick={() => pick(item)} onFocus={() => setHover(work ? item : { e: item.e, n: item.n || names.get(item.e) || '' })}>
          {item.e}
        </button>
      ))}
    </div>
  );

  const tabs = [{ key: 'frequent', label: 'Frequently used', icon: Clock }, { key: 'work', label: 'Getting work done', icon: CheckCircle2 }, ...GROUPS];

  const picker = (
    <div ref={ref} onClick={e => e.stopPropagation()} role="dialog" aria-label="Emoji picker" data-emoji-picker
      style={{ ...containerStyle, width, height, background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 14, boxShadow: '0 16px 44px rgba(13,71,161,0.18)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      <style>{CSS}</style>
      <div role="tablist" aria-label="Emoji groups" style={{ display: 'flex', borderBottom: '1px solid var(--border)', padding: '0 4px', flexShrink: 0 }}>
        {tabs.map(t => (
          <button key={t.key} type="button" role="tab" aria-selected={!results && activeTab === t.key} title={t.label} aria-label={t.label}
            className={`rtm-ep-tab${!results && activeTab === t.key ? ' is-on' : ''}`} onClick={() => jump(t.key)}>
            <t.icon size={17} />
          </button>
        ))}
      </div>

      <div style={{ padding: '10px 10px 6px', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '0 10px', height: 36, borderRadius: 9, border: `1.5px solid ${BLUE}`, boxShadow: '0 0 0 3px rgba(25,118,210,0.12)', background: 'var(--bg)' }}>
          <Search size={15} style={{ color: 'var(--text3)', flexShrink: 0 }} />
          <input ref={searchRef} value={search} onChange={e => setSearch(e.target.value)} placeholder="Search all emoji" aria-label="Search all emoji"
            onKeyDown={e => { if (e.key === 'Enter' && results?.length) { e.preventDefault(); pick(results[0]); } }}
            style={{ border: 'none', outline: 'none', background: 'none', fontSize: 14, color: 'var(--text)', width: '100%', fontFamily: 'inherit' }} />
          {search && (
            <button type="button" onClick={() => { setSearch(''); searchRef.current?.focus(); }} aria-label="Clear search"
              style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: 'var(--text3)', display: 'flex' }}><X size={14} /></button>
          )}
        </div>
      </div>

      <div ref={bodyRef} className="rtm-ep-body" onScroll={onScroll} onMouseOver={onOver} onMouseLeave={() => setHover(null)}
        style={{ flex: 1, overflowY: 'auto', padding: '0 8px 8px', position: 'relative' }}>
        {results ? (
          results.length ? (
            <>
              <div style={sectionHead}>Results</div>
              {grid(results)}
            </>
          ) : (
            <div style={{ textAlign: 'center', padding: '36px 16px', color: 'var(--text3)', fontSize: 13 }}>
              {groups ? `No emoji match "${search.trim()}".` : 'Loading emoji…'}
            </div>
          )
        ) : (
          sections.map(s => (
            <section key={s.key} data-section={s.key} aria-label={s.label}>
              <div style={sectionHead}>{s.label}</div>
              {grid(s.items, s.key === 'work')}
            </section>
          ))
        )}
        {!groups && !results && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 20, color: 'var(--text3)', fontSize: 13 }}>
            {failed ? "Couldn't load every emoji. Check your connection and open the picker again." : <><Loader2 size={15} className="rtm-spin" /> Loading every emoji…</>}
          </div>
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '0 14px', height: 58, borderTop: '1px solid var(--border)', background: 'var(--bg3)', flexShrink: 0 }} aria-live="polite">
        {hover ? (
          <>
            <span style={{ fontSize: 30, lineHeight: 1 }}>{hover.e}</span>
            <span style={{ minWidth: 0 }}>
              <span style={{ display: 'block', fontSize: 14, fontWeight: 800, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textTransform: hover.d ? 'none' : 'capitalize' }}>{hover.n || hover.e}</span>
              {hover.d && <span style={{ display: 'block', fontSize: 12, color: 'var(--text2)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{hover.d}{names.get(hover.e) && names.get(hover.e) !== hover.n.toLowerCase() ? ` with "${names.get(hover.e)}"` : ''}</span>}
            </span>
          </>
        ) : (
          <span style={{ fontSize: 12.5, color: 'var(--text3)' }}>Point at an emoji to see its name</span>
        )}
      </div>
    </div>
  );

  return anchorRect ? createPortal(picker, document.body) : picker;
}
