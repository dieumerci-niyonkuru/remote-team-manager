// Keyboard shortcuts that work anywhere in RemoTeam, and the sheet that lists
// every shortcut (press ? to open it, or choose it from your profile menu).
// "Go to" works like G then T for Tasks: press G, then the page's letter.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { Modal } from '../common/Modal';
import { openQuickSearch } from '../../utils/searchKit';
import { openAI } from './AIPanel';

export const OPEN_SHORTCUTS = 'rtm:open-shortcuts';
export const openShortcuts = () => window.dispatchEvent(new CustomEvent(OPEN_SHORTCUTS));

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || '');
const MOD = isMac ? '⌘' : 'Ctrl';

// Pages for "G then a letter".
export const GO_TO = [
  ['d', 'Dashboard', '/dashboard'],
  ['p', 'Projects', '/projects'],
  ['t', 'Tasks', '/tasks'],
  ['w', 'Work Plans', '/sprints'],
  ['l', 'Deadlines', '/schedule'],
  ['c', 'Chat', '/chat'],
  ['v', 'Video Calls', '/call'],
  ['k', 'Calendar', '/calendar'],
  ['m', 'Team Members', '/team'],
  ['h', 'Time Tracker', '/time-tracker'],
  ['o', 'Notepad', '/notepad'],
  ['n', 'Notifications', '/notifications'],
  ['s', 'Settings', '/settings'],
];
const GO = Object.fromEntries(GO_TO.map(([key, , to]) => [key, to]));

export const SHORTCUT_GROUPS = [
  {
    title: 'Anywhere',
    items: [
      { keys: ['?'], label: 'Show keyboard shortcuts' },
      { keys: [MOD, 'K'], label: 'Search, or jump to a page' },
      { keys: ['/'], label: 'Search' },
      { keys: [MOD, 'J'], label: 'Ask RemoTeam AI' },
      { keys: isMac ? ['⌘', '['] : ['Alt', '←'], label: 'Back' },
      { keys: isMac ? ['⌘', ']'] : ['Alt', '→'], label: 'Forward' },
      { keys: ['Esc'], label: 'Close a dialog, menu or panel' },
    ],
  },
  {
    title: 'Go to a page: press G, then the letter',
    items: GO_TO.map(([key, label]) => ({ keys: ['G', key.toUpperCase()], label })),
  },
  {
    title: 'Chat: pointing at a message',
    items: [
      { keys: ['R'], label: 'Add a reaction' },
      { keys: ['T'], label: 'Reply in a thread' },
      { keys: ['F'], label: 'Forward' },
      { keys: ['S'], label: 'Save for later' },
      { keys: ['U'], label: 'Mark unread' },
      { keys: ['P'], label: 'Pin or unpin' },
      { keys: ['L'], label: 'Copy a link to it' },
      { keys: ['E'], label: 'Edit your message' },
      { keys: ['Delete'], label: 'Delete your message' },
    ],
  },
  {
    title: 'Chat: writing a message',
    items: [
      { keys: ['Enter'], label: 'Send' },
      { keys: ['Shift', 'Enter'], label: 'New line' },
      { keys: ['↑'], label: 'Edit your last message (box empty)' },
      { keys: ['@'], label: 'Mention someone' },
      { keys: ['/'], label: 'Shortcuts menu (at the start)' },
      { keys: [MOD, 'B'], label: 'Bold' },
      { keys: [MOD, 'I'], label: 'Italic' },
      { keys: [MOD, 'U'], label: 'Underline' },
      { keys: [MOD, 'Shift', 'X'], label: 'Strikethrough' },
      { keys: [MOD, 'Shift', 'U'], label: 'Add a link' },
      { keys: [MOD, 'Shift', '7'], label: 'Numbered list' },
      { keys: [MOD, 'Shift', '8'], label: 'Bulleted list' },
      { keys: [MOD, 'Shift', '9'], label: 'Quote' },
    ],
  },
  {
    title: 'Viewing a file',
    items: [
      { keys: ['←'], label: 'Previous file' },
      { keys: ['→'], label: 'Next file' },
      { keys: ['Esc'], label: 'Close' },
    ],
  },
];

const isTyping = el => !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);

export function Keys({ keys }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
      {keys.map((k, i) => (
        <kbd key={i} style={{
          minWidth: 22, height: 22, padding: '0 6px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
          borderRadius: 6, border: '1px solid var(--border)', borderBottomWidth: 2, background: 'var(--bg3)',
          color: 'var(--text)', fontSize: 11.5, fontWeight: 700, fontFamily: 'inherit', lineHeight: 1,
        }}>{k}</kbd>
      ))}
    </span>
  );
}

function ShortcutSheet({ open, onClose }) {
  const [q, setQ] = useState('');
  useEffect(() => { if (!open) setQ(''); }, [open]);
  const groups = useMemo(() => {
    const words = q.trim().toLowerCase();
    if (!words) return SHORTCUT_GROUPS;
    return SHORTCUT_GROUPS
      .map(g => ({ ...g, items: g.items.filter(it => `${g.title} ${it.label} ${it.keys.join(' ')}`.toLowerCase().includes(words)) }))
      .filter(g => g.items.length);
  }, [q]);

  return (
    <Modal isOpen={open} onClose={onClose} title="Keyboard shortcuts" size="lg">
      <div data-shortcuts-sheet>
        <label style={{ position: 'relative', display: 'block', marginBottom: 14 }}>
          <Search size={15} style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Find a shortcut" aria-label="Find a shortcut" autoFocus data-shortcuts-filter
            style={{ width: '100%', boxSizing: 'border-box', padding: '9px 12px 9px 34px', borderRadius: 10, border: '1px solid var(--border)', fontSize: 13.5, fontFamily: 'inherit', outline: 'none' }} />
        </label>
        {!groups.length && <div style={{ padding: '20px 0', textAlign: 'center', color: 'var(--text3)', fontSize: 13.5 }}>No shortcut matches “{q}”.</div>}
        <div className="rtm-shortcut-grid">
          {groups.map(g => (
            <section key={g.title} data-shortcut-group={g.title} style={{ breakInside: 'avoid', marginBottom: 18 }}>
              <h3 style={{ margin: '0 0 6px', fontSize: 12, fontWeight: 800, letterSpacing: 0.4, textTransform: 'uppercase', color: '#1565C0' }}>{g.title}</h3>
              {g.items.map(it => (
                <div key={it.label} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '6px 0', borderBottom: '1px solid var(--border)' }}>
                  <span style={{ fontSize: 13.5, color: 'var(--text)' }}>{it.label}</span>
                  <Keys keys={it.keys} />
                </div>
              ))}
            </section>
          ))}
        </div>
        <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--text3)' }}>
          Shortcuts with single letters don't fire while you're typing in a box.
        </p>
      </div>
      <style>{`
        .rtm-shortcut-grid { column-count: 2; column-gap: 28px; }
        @media (max-width: 720px) { .rtm-shortcut-grid { column-count: 1; } }
      `}</style>
    </Modal>
  );
}

// Mounted once in the app layout.
export default function ShortcutsHost() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const goAt = useRef(0); // when G was pressed

  useEffect(() => {
    const onOpen = () => setOpen(true);
    const onKey = e => {
      if (e.defaultPrevented || e.isComposing) return;
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      // These two work even while typing.
      if (mod && !e.shiftKey && !e.altKey && key === 'j') { e.preventDefault(); openAI(); return; }
      if (mod && !e.altKey && key === '/') { e.preventDefault(); setOpen(o => !o); return; }
      if (mod || e.altKey || isTyping(document.activeElement)) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;

      if (goAt.current && Date.now() - goAt.current < 1500) {
        goAt.current = 0;
        if (GO[key]) {
          e.preventDefault();
          e.stopImmediatePropagation(); // so "T" doesn't also act on a chat message
          navigate(GO[key]);
        }
        return;
      }
      if (e.key === '?') { e.preventDefault(); setOpen(true); return; }
      if (key === 'g' && !e.shiftKey) { goAt.current = Date.now(); return; }
      if (e.key === '/') { e.preventDefault(); openQuickSearch(); }
    };
    window.addEventListener(OPEN_SHORTCUTS, onOpen);
    window.addEventListener('keydown', onKey, true); // first, before page shortcuts
    return () => { window.removeEventListener(OPEN_SHORTCUTS, onOpen); window.removeEventListener('keydown', onKey, true); };
  }, [navigate]);

  return <ShortcutSheet open={open} onClose={() => setOpen(false)} />;
}
