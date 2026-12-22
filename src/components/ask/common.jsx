// What the Polls and Surveys pages share: the blue palette, a few styles,
// time words, the "..." actions menu and the tabs.
import { useEffect, useRef, useState } from 'react';
import { MoreHorizontal } from 'lucide-react';

export const BLUE = '#1976D2';
export const DARK = '#0D47A1';
export const SOFT = 'rgba(25,118,210,0.08)';
export const SOFT_BORDER = 'rgba(25,118,210,0.22)';
export const RED = '#C62828';

export const card = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 14 };
export const field = {
  width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 9, padding: '9px 11px',
  color: 'var(--text)', fontSize: 13.5, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box',
};
export const ghostBtn = {
  display: 'inline-flex', alignItems: 'center', gap: 6, padding: '7px 12px', borderRadius: 9,
  border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--text2)', fontSize: 12.5,
  fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
};
export const primaryBtn = { ...ghostBtn, border: `1px solid ${BLUE}`, background: BLUE, color: '#fff' };
export const chip = {
  display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 600, padding: '2px 8px',
  borderRadius: 20, background: SOFT, color: 'var(--text2)', whiteSpace: 'nowrap',
};
export const label = { display: 'block', fontSize: 12, fontWeight: 700, color: 'var(--text2)', marginBottom: 6 };

// ─── time words ───────────────────────────────────────────────────────

const timeOf = d => d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
const sameDay = (a, b) => a.toDateString() === b.toDateString();

export function ago(iso, now) {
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

export function whenText(iso, now) {
  const d = new Date(iso);
  if (sameDay(d, new Date(now))) return `today at ${timeOf(d)}`;
  if (sameDay(d, new Date(now + 86400000))) return `tomorrow at ${timeOf(d)}`;
  return `${d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}, ${timeOf(d)}`;
}

// For anything with is_closed, ended_at, closed_by_name and closes_at.
export function closingText(item, now) {
  if (item.is_closed) {
    const when = item.ended_at ? ago(item.ended_at, now) : '';
    return item.closed_by_name ? `Closed by ${item.closed_by_name} ${when}` : `Closed ${when}`;
  }
  if (!item.closes_at) return 'Open until someone closes it';
  const mins = Math.round((new Date(item.closes_at).getTime() - now) / 60000);
  if (mins < 60) return `Closes in ${Math.max(mins, 1)} min`;
  return `Closes ${whenText(item.closes_at, now)}`;
}

// <input type="datetime-local"> wants local "YYYY-MM-DDTHH:mm".
export function localInput(date) {
  const pad = n => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function useNow(ms) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

// ─── pieces ───────────────────────────────────────────────────────────

export function MenuItem({ icon: Icon, children, onClick, danger }) {
  return (
    <button type="button" role="menuitem" onClick={onClick}
      onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg3)'; }} onMouseLeave={e => { e.currentTarget.style.background = 'none'; }}
      style={{ display: 'flex', alignItems: 'center', gap: 9, width: '100%', padding: '8px 10px', borderRadius: 8, border: 'none', background: 'none', color: danger ? RED : 'var(--text)', fontSize: 13, cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left' }}>
      <Icon size={14} /> {children}
    </button>
  );
}

// The "..." button and its menu. items: [{ icon, label, onClick, danger }]; hidden when empty.
export function ActionsMenu({ items, label: name = 'Actions', testId }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = e => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const onKey = e => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);
  if (!items.length) return null;
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button type="button" aria-label={name} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(o => !o)}
        style={{ ...ghostBtn, padding: 6, border: 'none', background: open ? 'var(--bg3)' : 'none' }} data-menu={testId}>
        <MoreHorizontal size={17} />
      </button>
      {open && (
        <div role="menu" style={{ position: 'absolute', right: 0, top: 36, zIndex: 30, minWidth: 200, ...card, borderRadius: 11, padding: 5, boxShadow: '0 12px 32px rgba(13,71,161,0.18)' }}>
          {items.map(item => (
            <MenuItem key={item.label} icon={item.icon} danger={item.danger} onClick={() => { setOpen(false); item.onClick(); }}>{item.label}</MenuItem>
          ))}
        </div>
      )}
    </div>
  );
}

export function Tabs({ tabs, value, onChange, counts, name }) {
  return (
    <div role="tablist" aria-label={name} style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
      {tabs.map(t => {
        const on = value === t.key;
        return (
          <button key={t.key} type="button" role="tab" aria-selected={on} onClick={() => onChange(t.key)} data-tab={t.key}
            style={{ ...ghostBtn, borderRadius: 20, padding: '6px 13px', background: on ? SOFT : 'var(--bg2)', border: `1px solid ${on ? BLUE : 'var(--border)'}`, color: on ? DARK : 'var(--text2)' }}>
            {t.label}
            <span style={{ fontSize: 11, fontWeight: 700, padding: '0 6px', borderRadius: 10, background: on ? BLUE : 'var(--bg3)', color: on ? '#fff' : 'var(--text3)' }}>{counts[t.key]}</span>
          </button>
        );
      })}
    </div>
  );
}

// A checkbox with a bold label and an optional hint under it.
export function Toggle({ checked, onChange, text, hint, disabled = false }) {
  return (
    <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', cursor: disabled ? 'default' : 'pointer', opacity: disabled ? 0.6 : 1 }}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={e => onChange(e.target.checked)}
        style={{ marginTop: 3, accentColor: BLUE, width: 15, height: 15, flexShrink: 0 }} />
      <span>
        <span style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>{text}</span>
        {hint && <span style={{ display: 'block', fontSize: 12, color: 'var(--text3)', marginTop: 1 }}>{hint}</span>}
      </span>
    </label>
  );
}
