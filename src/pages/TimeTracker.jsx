import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import {
  BarChart3, Bell, CalendarDays, Check, CheckSquare, Clock, DollarSign, Download, Eye, FolderKanban,
  Info, ListChecks, PenLine, Pencil, Play, Plus, Search, Settings as SettingsIcon, Square, Tag, Target,
  Timer, Trash2, Users, X,
} from 'lucide-react';
import { useStore } from '../store';
import { proj, task as taskApi, timeTracker, unwrapData } from '../services/api';
import useWebSocket from '../hooks/useWebSocket';
import errorText from '../utils/errorText';
import Avatar from '../components/common/Avatar';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { Modal } from '../components/common/Modal';
import {
  TIMER_CHANGED, announceTimerChanged, entryLabel, entrySeconds, formatClock, formatDuration, secondsSince,
} from '../utils/timeTracking';

// One series colour everywhere (validated against the light and dark card
// surfaces); a lighter step of the same blue for meter tracks.
const BLUE = '#1976D2';
const BLUE_DARK = '#0D47A1';
const TRACK = 'rgba(25,118,210,0.16)';
const ADMIN_ROLES = ['owner', 'manager'];
const ROLE_LABEL = { owner: 'Owner', manager: 'Admin', developer: 'Member', viewer: 'Guest' };
const WEEKDAYS = [
  { n: 0, short: 'Mon' }, { n: 1, short: 'Tue' }, { n: 2, short: 'Wed' }, { n: 3, short: 'Thu' },
  { n: 4, short: 'Fri' }, { n: 5, short: 'Sat' }, { n: 6, short: 'Sun' },
];
const LONG_TIMER_CHOICES = [60, 120, 180, 240, 360, 480, 600];
const PERIODS = [
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'This week' },
  { key: 'last_week', label: 'Last week' },
  { key: 'month', label: 'This month' },
  { key: '30d', label: 'Last 30 days' },
];

const card = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 14 };
const field = {
  width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 9, padding: '9px 11px',
  color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box',
};
const labelStyle = { display: 'block', fontSize: 11, fontWeight: 700, color: 'var(--text3)', marginBottom: 5 };
const ghostBtn = {
  display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 13px', borderRadius: 9,
  border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--text2)', fontSize: 12.5,
  fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
};
const primaryBtn = { ...ghostBtn, border: 'none', background: BLUE, color: '#fff' };
const iconBtn = {
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 30, height: 30, borderRadius: 8,
  border: '1px solid transparent', background: 'none', color: 'var(--text3)', cursor: 'pointer',
};
const chip = {
  display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 600, padding: '2px 8px',
  borderRadius: 20, background: 'rgba(25,118,210,0.08)', color: 'var(--text2)', whiteSpace: 'nowrap',
  maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis',
};

const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const roundTo5 = (d) => { const x = new Date(d); x.setMinutes(Math.round(x.getMinutes() / 5) * 5, 0, 0); return x; };
const shiftDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const hoursText = (mins) => formatDuration((mins || 0) * 60);

function periodRange(key) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const monday = shiftDays(today, -((today.getDay() + 6) % 7));
  switch (key) {
    case 'today': return { from: today, to: today };
    case 'last_week': return { from: shiftDays(monday, -7), to: shiftDays(monday, -1) };
    case 'month': return { from: new Date(today.getFullYear(), today.getMonth(), 1), to: today };
    case '30d': return { from: shiftDays(today, -29), to: today };
    default: return { from: monday, to: shiftDays(monday, 6) };
  }
}

function dayTitle(d) {
  const today = new Date();
  if (ymd(d) === ymd(today)) return 'Today';
  if (ymd(d) === ymd(shiftDays(today, -1))) return 'Yesterday';
  return d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
}

function timeRange(e) {
  const s = new Date(e.start_time);
  if (e.is_running) return `${hm(s)} – now`;
  const end = e.end_time ? new Date(e.end_time) : new Date(s.getTime() + (e.duration || 0) * 1000);
  return `${hm(s)} – ${hm(end)}${ymd(end) !== ymd(s) ? ' (+1 day)' : ''}`;
}

function downloadCsv(filename, entries, withPerson = false) {
  const head = [...(withPerson ? ['Person'] : []), 'Date', 'Start', 'End', 'Hours', 'Duration', 'Description',
    'Project', 'Task', 'Category', 'Billable'];
  const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = entries.map((e) => {
    const s = new Date(e.start_time);
    const secs = entrySeconds(e);
    const end = e.is_running ? null : new Date(e.end_time || s.getTime() + secs * 1000);
    return [...(withPerson ? [e.user_name] : []), ymd(s), hm(s), end ? hm(end) : 'running',
      (secs / 3600).toFixed(2), formatDuration(secs), e.description, e.project_name, e.task_title, e.category,
      e.billable ? 'yes' : 'no'].map(cell).join(',');
  });
  const blob = new Blob([[head.map(cell).join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const browserZone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; } };

// ── Small pieces ──────────────────────────────────────────────────────────

function Switch({ checked, onChange, label, hint, id }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '9px 0' }}>
      <button type="button" role="switch" aria-checked={checked} aria-labelledby={`${id}-label`} onClick={() => onChange(!checked)}
        style={{ flexShrink: 0, width: 38, height: 22, borderRadius: 22, border: 'none', padding: 2, cursor: 'pointer', background: checked ? BLUE : 'var(--bg3)', boxShadow: checked ? 'none' : 'inset 0 0 0 1px var(--border)', transition: 'background .15s' }}>
        <span style={{ display: 'block', width: 18, height: 18, borderRadius: '50%', background: '#fff', transform: `translateX(${checked ? 16 : 0}px)`, transition: 'transform .15s', boxShadow: '0 1px 3px rgba(0,0,0,.25)' }} />
      </button>
      <div>
        <div id={`${id}-label`} style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>{label}</div>
        {hint && <div style={{ fontSize: 11.5, color: 'var(--text3)', marginTop: 2 }}>{hint}</div>}
      </div>
    </div>
  );
}

function Meter({ value, max }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div style={{ height: 8, borderRadius: 8, background: TRACK, overflow: 'hidden' }} role="presentation">
      <div style={{ height: '100%', width: `${pct}%`, borderRadius: 8, background: BLUE, transition: 'width .3s' }} />
    </div>
  );
}

function StatTile({ icon: Icon, label, value, sub, meter, done }) {
  return (
    <div style={{ ...card, padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ width: 28, height: 28, borderRadius: 8, background: 'rgba(25,118,210,0.1)', color: BLUE, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon size={15} /></span>
        <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text3)' }}>{label}</span>
        {done && <span style={{ marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 11, fontWeight: 700, color: BLUE }}><Check size={12} /> Goal reached</span>}
      </div>
      <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--text)', lineHeight: 1.1 }}>{value}</div>
      {meter}
      {sub && <div style={{ fontSize: 11.5, color: 'var(--text3)' }}>{sub}</div>}
    </div>
  );
}

function ViewToggle({ view, setView }) {
  return (
    <div role="group" aria-label="Show as" style={{ display: 'inline-flex', border: '1px solid var(--border)', borderRadius: 8, overflow: 'hidden' }}>
      {['chart', 'table'].map(v => (
        <button key={v} type="button" onClick={() => setView(v)} aria-pressed={view === v}
          style={{ padding: '4px 10px', fontSize: 11, fontWeight: 600, border: 'none', cursor: 'pointer', fontFamily: 'inherit', background: view === v ? 'rgba(25,118,210,0.1)' : 'transparent', color: view === v ? BLUE : 'var(--text3)' }}>
          {v === 'chart' ? 'Chart' : 'Table'}
        </button>
      ))}
    </div>
  );
}

function ChartCard({ icon: Icon, title, sub, table, children }) {
  const [view, setView] = useState('chart');
  return (
    <section style={{ ...card, padding: 18, minWidth: 0 }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, marginBottom: 14 }}>
        <Icon size={16} style={{ color: BLUE, marginTop: 2 }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <h3 style={{ margin: 0, fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{title}</h3>
          {sub && <p style={{ margin: '2px 0 0', fontSize: 11.5, color: 'var(--text3)' }}>{sub}</p>}
        </div>
        {table && <ViewToggle view={view} setView={setView} />}
      </div>
      {view === 'table' && table ? table : children}
    </section>
  );
}

function SimpleTable({ head, rows }) {
  return (
    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
      <thead>
        <tr>{head.map((h, i) => <th key={h} style={{ textAlign: i ? 'right' : 'left', padding: '6px 4px', color: 'var(--text3)', fontWeight: 600, borderBottom: '1px solid var(--border)' }}>{h}</th>)}</tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r[0]}>{r.map((c, i) => <td key={i} style={{ textAlign: i ? 'right' : 'left', padding: '6px 4px', color: i ? 'var(--text)' : 'var(--text2)', fontVariantNumeric: 'tabular-nums', borderBottom: '1px solid var(--border)' }}>{c}</td>)}</tr>
        ))}
      </tbody>
    </table>
  );
}

// Hours per day: one blue series, a dashed goal line, values on hover/focus.
function DayColumns({ days, goalSeconds }) {
  const [hover, setHover] = useState(null);
  const PLOT = 150;
  const peak = Math.max(goalSeconds || 0, 3600, ...days.map(d => d.seconds));
  const topHours = Math.max(2, Math.ceil(peak / 3600 / 2) * 2);
  const scale = topHours * 3600;
  const ticks = [0, topHours / 2, topHours];
  const maxIdx = days.reduce((best, d, i) => (d.seconds > (days[best]?.seconds || 0) ? i : best), 0);
  const dense = days.length > 14;
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '30px 1fr', columnGap: 6 }}>
      <div style={{ position: 'relative', height: PLOT }}>
        {ticks.map(t => (
          <span key={t} style={{ position: 'absolute', right: 0, bottom: (t / topHours) * PLOT - 6, fontSize: 10, color: 'var(--text3)', fontVariantNumeric: 'tabular-nums' }}>{t}h</span>
        ))}
      </div>
      <div style={{ position: 'relative', height: PLOT }}>
        {ticks.map(t => (
          <div key={t} style={{ position: 'absolute', left: 0, right: 0, bottom: (t / topHours) * PLOT, borderTop: '1px solid var(--border)' }} />
        ))}
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'stretch' }}>
          {days.map((d, i) => {
            const h = Math.round((d.seconds / scale) * PLOT);
            const showValue = d.seconds > 0 && (d.isToday || i === maxIdx) && !dense;
            const name = d.date.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
            return (
              <div key={d.key} tabIndex={0} aria-label={`${name}: ${formatDuration(d.seconds)}`}
                onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)}
                style={{ position: 'relative', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', alignItems: 'center', outline: 'none', cursor: 'default' }}>
                {showValue && <span style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--text2)', marginBottom: 3, whiteSpace: 'nowrap' }}>{formatDuration(d.seconds)}</span>}
                {h > 0 && <div style={{ width: 'min(24px, 70%)', height: Math.max(h, 2), background: BLUE, borderRadius: '4px 4px 0 0', opacity: hover === i ? 0.82 : 1 }} />}
                {hover === i && (
                  <div role="tooltip" style={{ position: 'absolute', bottom: Math.max(h, 0) + 8, left: '50%', transform: 'translateX(-50%)', background: 'var(--bg2)', border: '1px solid var(--border)', boxShadow: '0 6px 18px rgba(15,23,42,.14)', borderRadius: 8, padding: '6px 9px', zIndex: 5, whiteSpace: 'nowrap', pointerEvents: 'none' }}>
                    <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--text)' }}>{formatDuration(d.seconds)}</div>
                    <div style={{ fontSize: 11, color: 'var(--text3)' }}>{name}</div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {goalSeconds > 0 && goalSeconds <= scale && (
          <div style={{ position: 'absolute', left: 0, right: 0, bottom: (goalSeconds / scale) * PLOT, borderTop: '1.5px dashed var(--text3)', pointerEvents: 'none' }}>
            <span style={{ position: 'absolute', right: 0, top: -16, fontSize: 10, fontWeight: 600, color: 'var(--text3)', background: 'var(--bg2)', padding: '0 3px' }}>Goal {formatDuration(goalSeconds)}</span>
          </div>
        )}
      </div>
      <div />
      <div style={{ display: 'flex', marginTop: 6 }}>
        {days.map((d, i) => {
          const show = !dense || i === 0 || d.isToday || d.date.getDate() % 5 === 0;
          return (
            <span key={d.key} style={{ flex: 1, textAlign: 'center', fontSize: 10.5, color: d.isToday ? 'var(--text)' : 'var(--text3)', fontWeight: d.isToday ? 800 : 500, whiteSpace: 'nowrap', overflow: 'hidden' }}>
              {show ? (dense ? d.date.getDate() : `${d.date.toLocaleDateString('en-US', { weekday: 'short' })} ${d.date.getDate()}`) : ''}
            </span>
          );
        })}
      </div>
    </div>
  );
}

// Ranked bars: one blue series, the time at each bar's tip.
function BarList({ rows, total }) {
  const [hover, setHover] = useState(null);
  const max = rows[0]?.seconds || 1;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {rows.map((r) => {
        const share = total ? Math.round((r.seconds / total) * 100) : 0;
        return (
          <div key={r.name} tabIndex={0} aria-label={`${r.name}: ${formatDuration(r.seconds)}, ${share}% of tracked time`}
            onMouseEnter={() => setHover(r.name)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(r.name)} onBlur={() => setHover(null)}
            style={{ display: 'grid', gridTemplateColumns: 'minmax(80px, 34%) 1fr', alignItems: 'center', gap: 10, outline: 'none', position: 'relative' }}>
            <span title={r.name} style={{ fontSize: 12.5, color: 'var(--text2)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.name}</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
              <div style={{ height: 12, width: `${Math.max(2, (r.seconds / max) * 82)}%`, background: BLUE, borderRadius: '0 4px 4px 0', opacity: hover === r.name ? 0.82 : 1 }} />
              <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{formatDuration(r.seconds)}</span>
            </div>
            {hover === r.name && (
              <div role="tooltip" style={{ position: 'absolute', right: 0, top: -30, background: 'var(--bg2)', border: '1px solid var(--border)', boxShadow: '0 6px 18px rgba(15,23,42,.14)', borderRadius: 8, padding: '4px 9px', fontSize: 11.5, color: 'var(--text3)', zIndex: 5, pointerEvents: 'none', whiteSpace: 'nowrap' }}>
                <strong style={{ color: 'var(--text)' }}>{share}%</strong> of tracked time
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function groupTotals(entries, keyOf) {
  const map = new Map();
  for (const e of entries) {
    const k = keyOf(e);
    map.set(k, (map.get(k) || 0) + entrySeconds(e));
  }
  const rows = [...map.entries()].map(([name, seconds]) => ({ name, seconds })).sort((a, b) => b.seconds - a.seconds);
  if (rows.length <= 8) return rows;
  const rest = rows.slice(7).reduce((s, r) => s + r.seconds, 0);
  return [...rows.slice(0, 7), { name: 'Everything else', seconds: rest }];
}

// ── Entries ───────────────────────────────────────────────────────────────

function EntryRow({ entry, mine, onContinue, onStop, onEdit, onDelete, busy }) {
  const [confirming, setConfirming] = useState(false);
  useEffect(() => {
    if (!confirming) return undefined;
    const t = setTimeout(() => setConfirming(false), 3500);
    return () => clearTimeout(t);
  }, [confirming]);
  const secs = entrySeconds(entry);
  return (
    <div data-entry-id={entry.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', borderTop: '1px solid var(--border)', flexWrap: 'wrap' }}>
      <span title={entry.is_running ? 'Running' : (entry.source === 'manual' ? 'Added by hand' : 'Timer')}
        style={{ width: 32, height: 32, borderRadius: 9, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: entry.is_running ? BLUE : 'rgba(25,118,210,0.08)', color: entry.is_running ? '#fff' : BLUE }}>
        {entry.is_running ? <Timer size={15} /> : entry.source === 'manual' ? <PenLine size={14} /> : <Clock size={14} />}
      </span>
      <div style={{ flex: '1 1 240px', minWidth: 0 }}>
        <div style={{ fontSize: 13.5, fontWeight: 600, color: entry.description ? 'var(--text)' : 'var(--text3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {entry.description || (entry.task_title || entry.project_name ? entryLabel(entry) : 'No description')}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 4 }}>
          {entry.project_name && <span style={chip}><FolderKanban size={11} /> {entry.project_name}</span>}
          {entry.task_title && <span style={chip}><CheckSquare size={11} /> {entry.task_title}</span>}
          {entry.category && <span style={chip}><Tag size={11} /> {entry.category}</span>}
          {entry.billable && <span style={chip}><DollarSign size={11} /> Billable</span>}
          {entry.is_running && <span style={{ ...chip, background: BLUE, color: '#fff' }}>Running</span>}
        </div>
      </div>
      <span style={{ fontSize: 12, color: 'var(--text3)', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{timeRange(entry)}</span>
      <span style={{ minWidth: 70, textAlign: 'right', fontSize: 14, fontWeight: 800, color: entry.is_running ? BLUE : 'var(--text)', fontVariantNumeric: 'tabular-nums' }}>
        {entry.is_running ? formatClock(secs) : formatDuration(secs)}
      </span>
      {mine && (
        <div style={{ display: 'flex', gap: 2 }}>
          {entry.is_running ? (
            <button style={{ ...iconBtn, color: BLUE_DARK }} onClick={onStop} disabled={busy} aria-label="Stop timer" title="Stop timer"><Square size={13} fill="currentColor" /></button>
          ) : (
            <button style={iconBtn} onClick={onContinue} disabled={busy} aria-label={`Continue "${entryLabel(entry)}"`} title="Continue: start a timer with the same details"><Play size={14} /></button>
          )}
          <button style={iconBtn} onClick={onEdit} aria-label="Edit entry" title="Edit"><Pencil size={14} /></button>
          {confirming ? (
            <button style={{ ...iconBtn, width: 'auto', padding: '0 8px', color: '#D32F2F', border: '1px solid rgba(211,47,47,.35)', fontSize: 11.5, fontWeight: 700, fontFamily: 'inherit' }} onClick={() => { setConfirming(false); onDelete(); }}>Delete?</button>
          ) : (
            <button style={iconBtn} onClick={() => setConfirming(true)} aria-label="Delete entry" title="Delete"><Trash2 size={14} /></button>
          )}
        </div>
      )}
    </div>
  );
}

function DayGroups({ entries, mine, handlers, busyId }) {
  const groups = useMemo(() => {
    const map = new Map();
    for (const e of entries) {
      const d = new Date(e.start_time);
      const key = ymd(d);
      if (!map.has(key)) map.set(key, { key, date: d, entries: [] });
      map.get(key).entries.push(e);
    }
    return [...map.values()].sort((a, b) => b.key.localeCompare(a.key));
  }, [entries]);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {groups.map(g => (
        <section key={g.key} style={{ ...card, overflow: 'hidden' }}>
          <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', background: 'var(--bg3)' }}>
            <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text)' }}>{dayTitle(g.date)}</span>
            <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text2)', fontVariantNumeric: 'tabular-nums' }}>{formatDuration(g.entries.reduce((s, e) => s + entrySeconds(e), 0))}</span>
          </header>
          {g.entries.map(e => (
            <EntryRow key={e.id} entry={e} mine={mine} busy={busyId === e.id}
              onContinue={() => handlers.continue(e)} onStop={handlers.stop}
              onEdit={() => handlers.edit(e)} onDelete={() => handlers.remove(e)} />
          ))}
        </section>
      ))}
    </div>
  );
}

// ── Add / edit an entry ───────────────────────────────────────────────────

function ProjectTaskFields({ value, onChange, projects, tasks, userId }) {
  const projectTasks = tasks.filter(t => !value.project || String(t.project) === String(value.project));
  const open = projectTasks.filter(t => t.status !== 'done');
  const mineFirst = [...open.filter(t => t.assignee === userId), ...open.filter(t => t.assignee !== userId)];
  const selected = tasks.find(t => String(t.id) === String(value.task));
  const options = selected && !mineFirst.includes(selected) ? [selected, ...mineFirst] : mineFirst;
  return (
    <>
      <div>
        <label style={labelStyle} htmlFor="tt-project">Project</label>
        <select id="tt-project" style={field} value={value.project || ''} onChange={e => onChange({ project: e.target.value, task: '' })}>
          <option value="">No project</option>
          {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </div>
      <div>
        <label style={labelStyle} htmlFor="tt-task">Task</label>
        <select id="tt-task" style={field} value={value.task || ''} onChange={e => {
          const t = tasks.find(x => String(x.id) === e.target.value);
          onChange({ task: e.target.value, ...(t ? { project: String(t.project) } : {}) });
        }}>
          <option value="">No task</option>
          {options.map(t => <option key={t.id} value={t.id}>{t.assignee === userId ? '★ ' : ''}{t.title}</option>)}
        </select>
      </div>
    </>
  );
}

function CategorySelect({ value, onChange, categories, id = 'tt-category', style }) {
  const list = value && !categories.includes(value) ? [value, ...categories] : categories;
  return (
    <select id={id} style={style || field} value={value || ''} onChange={e => onChange(e.target.value)} aria-label="Category">
      <option value="">No category</option>
      {list.map(c => <option key={c} value={c}>{c}</option>)}
    </select>
  );
}

function EntryModal({ open, onClose, entry, wid, projects, tasks, categories, defaultBillable, userId, onSaved }) {
  const running = !!entry?.is_running;
  const initial = useCallback(() => {
    if (entry) {
      const s = new Date(entry.start_time);
      const e = entry.end_time ? new Date(entry.end_time) : new Date();
      return {
        description: entry.description || '', project: entry.project ? String(entry.project) : '',
        task: entry.task ? String(entry.task) : '', category: entry.category || '', billable: !!entry.billable,
        date: ymd(s), from: hm(s), to: hm(e),
      };
    }
    const now = roundTo5(new Date());
    return { description: '', project: '', task: '', category: '', billable: !!defaultBillable, date: ymd(now), from: hm(new Date(now.getTime() - 3600e3)), to: hm(now) };
  }, [entry, defaultBillable]);
  const [f, setF] = useState(initial);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (open) { setF(initial()); setError(''); } }, [open, initial]);

  const startAt = new Date(`${f.date}T${f.from || '00:00'}`);
  let endAt = new Date(`${f.date}T${f.to || '00:00'}`);
  const nextDay = !running && endAt <= startAt;
  if (nextDay) endAt = new Date(endAt.getTime() + 86400e3);
  const secs = running ? secondsSince(startAt.toISOString()) : Math.round((endAt - startAt) / 1000);
  const valid = f.date && f.from && (running || f.to) && !Number.isNaN(startAt.getTime());

  const save = async () => {
    setSaving(true);
    setError('');
    const body = {
      description: f.description.trim(), project: f.project ? Number(f.project) : null,
      task: f.task ? Number(f.task) : null, category: f.category, billable: f.billable,
      start_time: startAt.toISOString(),
    };
    if (!running) body.end_time = endAt.toISOString();
    try {
      const res = entry ? await timeTracker.update(entry.id, body) : await timeTracker.add({ ...body, workspace: wid });
      toast.success(res.message || 'Saved.');
      onSaved();
      onClose();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen={open} onClose={onClose} title={entry ? (running ? 'Edit running timer' : 'Edit time') : 'Add time by hand'} size="md">
      <div style={{ display: 'grid', gap: 14 }}>
        <div>
          <label style={labelStyle} htmlFor="tt-desc">What did you work on?</label>
          <input id="tt-desc" style={field} value={f.description} maxLength={500} autoFocus placeholder="e.g. Client call about the launch"
            onChange={e => setF({ ...f, description: e.target.value })} />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
          <ProjectTaskFields value={f} onChange={(patch) => setF({ ...f, ...patch })} projects={projects} tasks={tasks} userId={userId} />
          <div>
            <label style={labelStyle} htmlFor="tt-category">Category</label>
            <CategorySelect value={f.category} onChange={v => setF({ ...f, category: v })} categories={categories} />
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-end' }}>
            <Switch id="tt-billable" checked={f.billable} onChange={v => setF({ ...f, billable: v })} label="Billable" />
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: running ? '1fr 1fr' : '1.3fr 1fr 1fr', gap: 12 }}>
          <div>
            <label style={labelStyle} htmlFor="tt-date">{running ? 'Started on' : 'Date'}</label>
            <input id="tt-date" type="date" style={field} value={f.date} max={ymd(new Date())} onChange={e => setF({ ...f, date: e.target.value })} />
          </div>
          <div>
            <label style={labelStyle} htmlFor="tt-from">{running ? 'At' : 'From'}</label>
            <input id="tt-from" type="time" style={field} value={f.from} onChange={e => setF({ ...f, from: e.target.value })} />
          </div>
          {!running && (
            <div>
              <label style={labelStyle} htmlFor="tt-to">To</label>
              <input id="tt-to" type="time" style={field} value={f.to} onChange={e => setF({ ...f, to: e.target.value })} />
            </div>
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--text2)' }}>
          <Clock size={14} style={{ color: BLUE }} />
          <span><strong style={{ color: 'var(--text)' }}>{valid && secs > 0 ? formatDuration(secs) : '—'}</strong>{running ? ' so far' : ''}{nextDay ? ' · ends the next day' : ''}</span>
        </div>
        {error && <div role="alert" style={{ fontSize: 12.5, color: '#D32F2F', background: 'rgba(211,47,47,0.08)', border: '1px solid rgba(211,47,47,0.25)', borderRadius: 8, padding: '8px 10px' }}>{error}</div>}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" style={ghostBtn} onClick={onClose}>Cancel</button>
          <button type="button" style={{ ...primaryBtn, opacity: saving || !valid ? 0.6 : 1 }} disabled={saving || !valid} onClick={save}>
            {saving ? 'Saving…' : entry ? 'Save changes' : 'Add time'}
          </button>
        </div>
      </div>
    </Modal>
  );
}

// ── Personal settings ─────────────────────────────────────────────────────

function SettingsModal({ open, onClose, wid, settings, onSaved }) {
  const [f, setF] = useState(null);
  const [newCategory, setNewCategory] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const zones = useMemo(() => {
    let list = [];
    try { list = Intl.supportedValuesOf('timeZone'); } catch { list = []; }
    const extra = [settings?.timezone, browserZone(), 'UTC'].filter(Boolean);
    return [...new Set([...extra, ...list])].sort();
  }, [settings?.timezone]);

  useEffect(() => {
    if (open && settings) {
      setF({
        ...settings,
        daily_hours: settings.daily_goal_minutes / 60,
        weekly_hours: settings.weekly_goal_minutes / 60,
        work_start: (settings.work_start || '09:00').slice(0, 5),
        work_end: (settings.work_end || '17:00').slice(0, 5),
      });
      setError('');
      setNewCategory('');
    }
  }, [open, settings]);

  if (!f) return null;
  const set = (patch) => setF(prev => ({ ...prev, ...patch }));
  const toggleDay = (n) => set({ work_days: f.work_days.includes(n) ? f.work_days.filter(d => d !== n) : [...f.work_days, n].sort() });
  const addCategory = () => {
    const name = newCategory.trim();
    if (!name) return;
    if (!f.categories.some(c => c.toLowerCase() === name.toLowerCase())) set({ categories: [...f.categories, name] });
    setNewCategory('');
  };

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      const res = await timeTracker.saveSettings(wid, {
        daily_goal_minutes: Math.round(Number(f.daily_hours || 0) * 60),
        weekly_goal_minutes: Math.round(Number(f.weekly_hours || 0) * 60),
        work_days: f.work_days, work_start: f.work_start, work_end: f.work_end, timezone: f.timezone,
        categories: f.categories, default_billable: f.default_billable, share_status: f.share_status,
        remind_to_start: f.remind_to_start, remind_long_timer: f.remind_long_timer,
        long_timer_minutes: Number(f.long_timer_minutes), remind_after_hours: f.remind_after_hours,
        notify_goal_reached: f.notify_goal_reached,
      });
      toast.success(res.message || 'Settings saved.');
      onSaved(res.data);
      onClose();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  const section = (title, Icon, children) => (
    <section style={{ display: 'grid', gap: 8 }}>
      <h4 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 7, fontSize: 12, fontWeight: 800, color: 'var(--text)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
        <Icon size={14} style={{ color: BLUE }} /> {title}
      </h4>
      {children}
    </section>
  );

  return (
    <Modal isOpen={open} onClose={onClose} title="Your time tracker settings" size="lg">
      <div style={{ display: 'grid', gap: 22 }}>
        <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text3)' }}>These are yours alone, for this workspace. Nobody else's tracker changes.</p>

        {section('Goals', Target, (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}>
            <div>
              <label style={labelStyle} htmlFor="tt-daily">Hours a day</label>
              <input id="tt-daily" type="number" min="0" max="24" step="0.5" style={field} value={f.daily_hours} onChange={e => set({ daily_hours: e.target.value })} />
            </div>
            <div>
              <label style={labelStyle} htmlFor="tt-weekly">Hours a week</label>
              <input id="tt-weekly" type="number" min="0" max="168" step="1" style={field} value={f.weekly_hours} onChange={e => set({ weekly_hours: e.target.value })} />
            </div>
          </div>
        ))}

        {section('Your workday', CalendarDays, (
          <>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }} role="group" aria-label="Work days">
              {WEEKDAYS.map(d => {
                const on = f.work_days.includes(d.n);
                return (
                  <button key={d.n} type="button" aria-pressed={on} onClick={() => toggleDay(d.n)}
                    style={{ minWidth: 48, padding: '7px 10px', borderRadius: 9, cursor: 'pointer', fontFamily: 'inherit', fontSize: 12.5, fontWeight: 700, border: on ? `1px solid ${BLUE}` : '1px solid var(--border)', background: on ? 'rgba(25,118,210,0.1)' : 'var(--bg2)', color: on ? BLUE : 'var(--text3)' }}>
                    {d.short}
                  </button>
                );
              })}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12 }}>
              <div>
                <label style={labelStyle} htmlFor="tt-start">Starts</label>
                <input id="tt-start" type="time" style={field} value={f.work_start} onChange={e => set({ work_start: e.target.value })} />
              </div>
              <div>
                <label style={labelStyle} htmlFor="tt-end">Ends</label>
                <input id="tt-end" type="time" style={field} value={f.work_end} onChange={e => set({ work_end: e.target.value })} />
              </div>
              <div>
                <label style={labelStyle} htmlFor="tt-zone">Time zone</label>
                <select id="tt-zone" style={field} value={f.timezone} onChange={e => set({ timezone: e.target.value })}>
                  {zones.map(z => <option key={z} value={z}>{z}{z === browserZone() ? ' (this computer)' : ''}</option>)}
                </select>
              </div>
            </div>
          </>
        ))}

        {section('Reminders', Bell, (
          <div>
            <p style={{ margin: '0 0 2px', fontSize: 12, color: 'var(--text3)' }}>They arrive as notifications, with a link back here. Each one at most once a day.</p>
            <Switch id="tt-r-start" checked={f.remind_to_start} onChange={v => set({ remind_to_start: v })}
              label="Remind me to start my timer" hint={`If nothing is tracked 15 minutes after ${f.work_start} on a work day.`} />
            <Switch id="tt-r-long" checked={f.remind_long_timer} onChange={v => set({ remind_long_timer: v })}
              label="Tell me when a timer runs long" hint="In case you forgot to stop it." />
            {f.remind_long_timer && (
              <div style={{ margin: '0 0 6px 50px', maxWidth: 220 }}>
                <label style={labelStyle} htmlFor="tt-long">After</label>
                <select id="tt-long" style={field} value={f.long_timer_minutes} onChange={e => set({ long_timer_minutes: Number(e.target.value) })}>
                  {[...new Set([...LONG_TIMER_CHOICES, f.long_timer_minutes])].sort((a, b) => a - b).map(m => <option key={m} value={m}>{hoursText(m)}</option>)}
                </select>
              </div>
            )}
            <Switch id="tt-r-after" checked={f.remind_after_hours} onChange={v => set({ remind_after_hours: v })}
              label="Remind me if my timer is still running after work" hint={`30 minutes after ${f.work_end}.`} />
            <Switch id="tt-r-goal" checked={f.notify_goal_reached} onChange={v => set({ notify_goal_reached: v })}
              label="Tell me when I reach my daily goal" />
          </div>
        ))}

        {section('Categories', Tag, (
          <>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {f.categories.length === 0 && <span style={{ fontSize: 12, color: 'var(--text3)' }}>No categories yet.</span>}
              {f.categories.map(c => (
                <span key={c} style={{ ...chip, fontSize: 12, padding: '4px 6px 4px 10px' }}>
                  {c}
                  <button type="button" aria-label={`Remove ${c}`} onClick={() => set({ categories: f.categories.filter(x => x !== c) })}
                    style={{ display: 'flex', border: 'none', background: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0 }}><X size={12} /></button>
                </span>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 8, maxWidth: 380 }}>
              <input style={field} value={newCategory} maxLength={40} placeholder="Add a category, e.g. Design" aria-label="New category"
                onChange={e => setNewCategory(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addCategory(); } }} />
              <button type="button" style={ghostBtn} onClick={addCategory} disabled={!newCategory.trim()}><Plus size={14} /> Add</button>
            </div>
          </>
        ))}

        {section('Defaults and sharing', Eye, (
          <div>
            <Switch id="tt-billable-default" checked={f.default_billable} onChange={v => set({ default_billable: v })}
              label="New timers are billable" />
            <Switch id="tt-share" checked={f.share_status} onChange={v => set({ share_status: v })}
              label="Show teammates what I’m working on right now"
              hint="Owners and admins can always see your entries and totals." />
          </div>
        ))}

        {error && <div role="alert" style={{ fontSize: 12.5, color: '#D32F2F', background: 'rgba(211,47,47,0.08)', border: '1px solid rgba(211,47,47,0.25)', borderRadius: 8, padding: '8px 10px' }}>{error}</div>}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" style={ghostBtn} onClick={onClose}>Cancel</button>
          <button type="button" style={{ ...primaryBtn, opacity: saving ? 0.6 : 1 }} disabled={saving} onClick={save}>{saving ? 'Saving…' : 'Save settings'}</button>
        </div>
      </div>
    </Modal>
  );
}

// ── Team ──────────────────────────────────────────────────────────────────

function MemberTimeModal({ member, onClose, wid, range, periodLabel }) {
  const [entries, setEntries] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!member) return;
    setEntries(null);
    setError('');
    timeTracker.list(wid, { user: member.user_id, from: ymd(range.from), to: ymd(range.to) })
      .then(res => setEntries(unwrapData(res) || []))
      .catch(err => setError(errorText(err)));
  }, [member, wid, range]);
  const total = (entries || []).reduce((s, e) => s + entrySeconds(e), 0);
  return (
    <Modal isOpen={!!member} onClose={onClose} title={member ? `${member.is_me ? 'Your' : `${member.name}’s`} time · ${periodLabel}` : ''} size="lg">
      {error ? <p style={{ color: '#D32F2F', fontSize: 13 }}>{error}</p> : entries === null ? <LoadingSpinner /> : (
        <div style={{ display: 'grid', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 13, color: 'var(--text2)' }}><strong style={{ color: 'var(--text)' }}>{formatDuration(total)}</strong> in {entries.length} {entries.length === 1 ? 'entry' : 'entries'}</span>
            {entries.length > 0 && (
              <button type="button" style={{ ...ghostBtn, marginLeft: 'auto' }} onClick={() => downloadCsv(`time-${member.name.replace(/\s+/g, '-').toLowerCase()}-${ymd(range.from)}.csv`, entries)}>
                <Download size={14} /> Export CSV
              </button>
            )}
          </div>
          {entries.length === 0
            ? <p style={{ fontSize: 13, color: 'var(--text3)', margin: 0 }}>Nothing tracked in this period.</p>
            : <DayGroups entries={entries} mine={false} handlers={{}} />}
        </div>
      )}
    </Modal>
  );
}

function TeamPanel({ team, loading, isAdmin, onView, onExport, exporting }) {
  if (loading && !team) return <LoadingSpinner />;
  if (!team) return <p style={{ fontSize: 13, color: 'var(--text3)' }}>Couldn’t load the team. Try again in a moment.</p>;
  const working = team.members.filter(m => m.running);
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <section style={{ ...card, padding: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
          <span style={{ width: 8, height: 8, borderRadius: '50%', background: working.length ? BLUE : 'var(--text3)' }} />
          <h3 style={{ margin: 0, fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>Working now</h3>
          <span style={{ fontSize: 12, color: 'var(--text3)' }}>{working.length} {working.length === 1 ? 'person' : 'people'}</span>
        </div>
        {working.length === 0 ? (
          <p style={{ margin: 0, fontSize: 13, color: 'var(--text3)' }}>Nobody is tracking time right now.</p>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 10 }}>
            {working.map(m => (
              <div key={m.user_id} data-working={m.user_id} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: 12, borderRadius: 12, border: '1px solid rgba(25,118,210,0.25)', background: 'rgba(25,118,210,0.05)' }}>
                <Avatar user={{ full_name: m.name, avatar_url: m.avatar_url }} size={36} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{m.name}{m.is_me ? ' (you)' : ''}</div>
                  <div style={{ fontSize: 12, color: 'var(--text2)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {m.running.description || m.running.task_title || m.running.project_name || 'Working'}
                  </div>
                  {(m.running.project_name || m.running.category) && (
                    <div style={{ fontSize: 11, color: 'var(--text3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {[m.running.project_name, m.running.task_title && m.running.description ? m.running.task_title : null, m.running.category].filter(Boolean).join(' · ')}
                    </div>
                  )}
                </div>
                <span style={{ fontSize: 13, fontWeight: 800, color: BLUE, fontVariantNumeric: 'tabular-nums' }}>{formatClock(secondsSince(m.running.start_time))}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section style={{ ...card, overflow: 'hidden' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '14px 18px', flexWrap: 'wrap' }}>
          <Users size={16} style={{ color: BLUE }} />
          <h3 style={{ margin: 0, fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>Everyone</h3>
          {isAdmin && (
            <button type="button" style={{ ...ghostBtn, marginLeft: 'auto' }} onClick={onExport} disabled={exporting}>
              <Download size={14} /> {exporting ? 'Preparing…' : 'Export team CSV'}
            </button>
          )}
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 560 }}>
            <thead>
              <tr style={{ background: 'var(--bg3)' }}>
                {['Person', 'Now', 'Today', 'This week', ''].map((h, i) => (
                  <th key={i} style={{ textAlign: i >= 2 && i <= 3 ? 'right' : 'left', padding: '8px 18px', fontSize: 11, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {team.members.map(m => (
                <tr key={m.user_id} style={{ borderTop: '1px solid var(--border)' }}>
                  <td style={{ padding: '10px 18px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <Avatar user={{ full_name: m.name, avatar_url: m.avatar_url }} size={30} />
                      <div>
                        <div style={{ fontWeight: 600, color: 'var(--text)' }}>{m.name}{m.is_me ? ' (you)' : ''}</div>
                        <div style={{ fontSize: 11, color: 'var(--text3)' }}>{ROLE_LABEL[m.role] || 'Member'}</div>
                      </div>
                    </div>
                  </td>
                  <td style={{ padding: '10px 18px', color: m.running ? BLUE : 'var(--text3)', fontWeight: m.running ? 700 : 500 }}>
                    {m.running ? 'Working now' : 'Not tracking'}
                  </td>
                  <td style={{ padding: '10px 18px', textAlign: 'right', fontVariantNumeric: 'tabular-nums', color: 'var(--text)' }}>{m.today_seconds == null ? <span title="Only owners and admins see this" style={{ color: 'var(--text3)' }}>—</span> : formatDuration(m.today_seconds)}</td>
                  <td style={{ padding: '10px 18px', textAlign: 'right', fontVariantNumeric: 'tabular-nums', color: 'var(--text)' }}>{m.week_seconds == null ? <span title="Only owners and admins see this" style={{ color: 'var(--text3)' }}>—</span> : formatDuration(m.week_seconds)}</td>
                  <td style={{ padding: '10px 18px', textAlign: 'right' }}>
                    {(isAdmin || m.is_me) && (
                      <button type="button" style={{ ...ghostBtn, padding: '5px 10px', fontSize: 12 }} onClick={() => onView(m)}><Eye size={13} /> View time</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <p style={{ margin: 0, display: 'flex', gap: 6, fontSize: 12, color: 'var(--text3)' }}>
        <Info size={14} style={{ flexShrink: 0, marginTop: 1 }} />
        {isAdmin
          ? 'As an owner or admin you can see everyone’s time. People can hide what they’re working on right now from teammates, not from you.'
          : 'You see your own totals. Teammates’ totals are visible to owners and admins only. You can hide what you’re working on now in Settings.'}
      </p>
    </div>
  );
}

// ── The page ──────────────────────────────────────────────────────────────

export default function TimeTracker() {
  const { activeWorkspace, user } = useStore();
  const wid = activeWorkspace?.id;
  const role = activeWorkspace?.role;
  const isAdmin = ADMIN_ROLES.includes(role);
  const canTrack = !!role && role !== 'viewer';

  // Guests only see the team; everyone else starts on their own time.
  const [tabChoice, setTab] = useState(null);
  const tab = !canTrack ? 'team' : (tabChoice || 'mine');
  const [period, setPeriod] = useState('week');
  const [search, setSearch] = useState('');
  const [projectFilter, setProjectFilter] = useState('');
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [summary, setSummary] = useState(null);
  const [summaryAt, setSummaryAt] = useState(Date.now());
  const [running, setRunning] = useState(null);
  const [settings, setSettings] = useState(null);
  const [team, setTeam] = useState(null);
  const [teamLoading, setTeamLoading] = useState(true);
  const [projects, setProjects] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [draft, setDraft] = useState({ description: '', project: '', task: '', category: '', billable: null });
  const [runDesc, setRunDesc] = useState('');
  const [busy, setBusy] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [editing, setEditing] = useState(null);
  const [adding, setAdding] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [viewMember, setViewMember] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [, setTick] = useState(0);
  const refreshTimer = useRef(null);

  const range = useMemo(() => periodRange(period), [period]);
  const periodLabel = PERIODS.find(p => p.key === period)?.label || '';

  const loadEntries = useCallback(async (quiet = false) => {
    if (!wid || !canTrack) { setEntries([]); setLoading(false); return; }
    if (!quiet) setLoading(true);
    try {
      const res = await timeTracker.list(wid, { from: ymd(range.from), to: ymd(range.to) });
      setEntries(unwrapData(res) || []);
      setLoadError(false);
    } catch {
      if (!quiet) setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [wid, canTrack, range]);

  const loadSummary = useCallback(async () => {
    if (!wid || !canTrack) return;
    try {
      const res = await timeTracker.summary(wid);
      setSummary(res.data);
      setSummaryAt(Date.now());
    } catch { /* tiles keep the last numbers */ }
  }, [wid, canTrack]);

  const loadCurrent = useCallback(async () => {
    try {
      const res = await timeTracker.current();
      setRunning(res.data || null);
    } catch { /* keep */ }
  }, []);

  const loadTeam = useCallback(async () => {
    if (!wid) return;
    try {
      const res = await timeTracker.team(wid);
      setTeam(res.data);
    } catch {
      /* keep the last list */
    } finally {
      setTeamLoading(false);
    }
  }, [wid]);

  // Several signals (our own action, the live socket, the top-bar timer) can
  // arrive together; refresh once.
  const refreshSoon = useCallback(() => {
    clearTimeout(refreshTimer.current);
    refreshTimer.current = setTimeout(() => {
      loadEntries(true);
      loadSummary();
      loadCurrent();
      loadTeam();
    }, 200);
  }, [loadEntries, loadSummary, loadCurrent, loadTeam]);
  useEffect(() => () => clearTimeout(refreshTimer.current), []);

  useEffect(() => { loadEntries(); }, [loadEntries]);
  useEffect(() => { loadSummary(); loadCurrent(); loadTeam(); }, [loadSummary, loadCurrent, loadTeam]);

  useEffect(() => {
    if (!wid) return;
    setSettings(null);
    if (canTrack) {
      (async () => {
        try {
          let s = (await timeTracker.settings(wid)).data;
          // First visit: use this computer's time zone for days, goals and reminders.
          const zone = browserZone();
          if (s && s.timezone === 'UTC' && zone !== 'UTC') {
            s = (await timeTracker.saveSettings(wid, { timezone: zone })).data;
            loadSummary();
          }
          setSettings(s);
        } catch { /* settings button stays disabled */ }
      })();
    }
    proj.list(wid).then(res => setProjects(unwrapData(res) || [])).catch(() => setProjects([]));
    taskApi.list(wid).then(res => setTasks(unwrapData(res) || [])).catch(() => setTasks([]));
  }, [wid, canTrack, loadSummary]);

  useWebSocket(wid ? `/ws/time/${wid}/` : null, {
    enabled: !!wid,
    onMessage: (msg) => {
      if (msg?.type !== 'time_update') return;
      if (msg.user_id === user?.id) refreshSoon();
      else loadTeam();
    },
  });
  useEffect(() => {
    window.addEventListener(TIMER_CHANGED, refreshSoon);
    window.addEventListener('focus', refreshSoon);
    return () => {
      window.removeEventListener(TIMER_CHANGED, refreshSoon);
      window.removeEventListener('focus', refreshSoon);
    };
  }, [refreshSoon]);

  const someoneRunning = !!running || !!team?.members?.some(m => m.running);
  useEffect(() => {
    if (!someoneRunning) return undefined;
    const t = setInterval(() => setTick(n => n + 1), 1000);
    return () => clearInterval(t);
  }, [someoneRunning]);

  useEffect(() => { setRunDesc(running?.description || ''); }, [running?.id, running?.description]);

  const runningHere = running && String(running.workspace) === String(wid) ? running : null;
  const runningElsewhere = running && !runningHere ? running : null;
  const categories = settings?.categories || [];
  const billableNow = runningHere ? runningHere.billable : (draft.billable ?? settings?.default_billable ?? false);

  // Live totals: the summary was right when it arrived; a running timer here keeps adding.
  const liveExtra = runningHere && summary ? Math.max(0, Math.floor((Date.now() - summaryAt) / 1000)) : 0;
  const todaySeconds = (summary?.today_seconds || 0) + liveExtra;
  const weekSeconds = (summary?.week_seconds || 0) + liveExtra;

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter(e => (!projectFilter || String(e.project || '') === projectFilter || (projectFilter === 'none' && !e.project))
      && (!q || [e.description, e.project_name, e.task_title, e.category].some(v => (v || '').toLowerCase().includes(q))));
  }, [entries, search, projectFilter]);

  // ── timer actions ──
  const afterChange = () => { announceTimerChanged(); refreshSoon(); };

  const start = async (body, startedFrom) => {
    setBusy(true);
    if (startedFrom) setBusyId(startedFrom);
    try {
      const res = await timeTracker.start({ workspace: wid, ...body });
      setRunning(res.data);
      toast.success(res.message || 'Timer started.');
      afterChange();
      return true;
    } catch (err) {
      toast.error(errorText(err));
      return false;
    } finally {
      setBusy(false);
      setBusyId(null);
    }
  };

  const startFromDraft = async () => {
    const body = { description: draft.description.trim(), category: draft.category, billable: billableNow };
    if (draft.project) body.project = Number(draft.project);
    if (draft.task) body.task = Number(draft.task);
    if (await start(body)) setDraft(d => ({ ...d, description: '' }));
  };

  const stop = async () => {
    setBusy(true);
    try {
      if (runningHere && runDesc.trim() !== (runningHere.description || '')) {
        await timeTracker.update(runningHere.id, { description: runDesc.trim() });
      }
      const res = await timeTracker.stop();
      setRunning(null);
      toast.success(res.message || 'Timer stopped.');
    } catch (err) {
      toast.error(errorText(err));
    } finally {
      setBusy(false);
      afterChange();
    }
  };

  const patchRunning = async (patch) => {
    if (!runningHere) return;
    try {
      const res = await timeTracker.update(runningHere.id, patch);
      setRunning(res.data);
      afterChange();
    } catch (err) {
      toast.error(errorText(err));
    }
  };

  const setTimerField = (patch) => {
    if (runningHere) {
      const body = {};
      if ('project' in patch) body.project = patch.project ? Number(patch.project) : null;
      if ('task' in patch) body.task = patch.task ? Number(patch.task) : null;
      if ('category' in patch) body.category = patch.category;
      if ('billable' in patch) body.billable = patch.billable;
      patchRunning(body);
    } else {
      setDraft(d => ({ ...d, ...patch }));
    }
  };

  const saveRunDesc = () => {
    if (runningHere && runDesc.trim() !== (runningHere.description || '')) patchRunning({ description: runDesc.trim() });
  };

  const handlers = {
    continue: (e) => start({ description: e.description, project: e.project, task: e.task, category: e.category, billable: e.billable }, e.id),
    stop,
    edit: (e) => setEditing(e),
    remove: async (e) => {
      try {
        const res = await timeTracker.remove(e.id);
        toast.success(res.message || 'Entry deleted.');
        if (e.is_running) setRunning(null);
        afterChange();
      } catch (err) {
        toast.error(errorText(err));
      }
    },
  };

  const exportTeam = async () => {
    setExporting(true);
    try {
      const res = await timeTracker.list(wid, { user: 'all', from: ymd(range.from), to: ymd(range.to) });
      const all = unwrapData(res) || [];
      if (!all.length) toast('Nobody tracked time in this period.');
      else downloadCsv(`team-time-${ymd(range.from)}-to-${ymd(range.to)}.csv`, all, true);
    } catch (err) {
      toast.error(errorText(err));
    } finally {
      setExporting(false);
    }
  };

  // ── reports ──
  const days = useMemo(() => {
    const out = [];
    const today = ymd(new Date());
    for (let d = new Date(range.from); d <= range.to; d = shiftDays(d, 1)) {
      const key = ymd(d);
      out.push({ key, date: new Date(d), isToday: key === today, seconds: 0 });
    }
    const byKey = Object.fromEntries(out.map(d => [d.key, d]));
    for (const e of visible) {
      const k = ymd(new Date(e.start_time));
      if (byKey[k]) byKey[k].seconds += entrySeconds(e);
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [range, visible, liveExtra]);
  const periodTotal = visible.reduce((s, e) => s + entrySeconds(e), 0);
  const billableTotal = visible.filter(e => e.billable).reduce((s, e) => s + entrySeconds(e), 0);
  const byProject = groupTotals(visible, e => e.project_name || 'No project');
  const byCategory = groupTotals(visible, e => e.category || 'No category');
  const workingCount = team?.members?.filter(m => m.running).length || 0;
  const tabs = [
    ...(canTrack ? [{ key: 'mine', label: 'My time', icon: ListChecks }, { key: 'reports', label: 'Reports', icon: BarChart3 }] : []),
    { key: 'team', label: workingCount ? `Team · ${workingCount} working` : 'Team', icon: Users },
  ];

  if (!wid) {
    return (
      <div className="p-4 md:p-6" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
        <p style={{ color: 'var(--text3)', fontSize: 14 }}>Choose or create a workspace to track time.</p>
      </div>
    );
  }

  const timerFields = runningHere
    ? { project: runningHere.project ? String(runningHere.project) : '', task: runningHere.task ? String(runningHere.task) : '', category: runningHere.category || '' }
    : draft;

  return (
    <div className="p-4 md:p-6" style={{ background: 'var(--bg)', minHeight: '100vh', display: 'grid', gap: 18, alignContent: 'start' }}>
      <style>{`@keyframes ttPulse{0%{box-shadow:0 0 0 0 rgba(25,118,210,.45)}70%{box-shadow:0 0 0 14px rgba(25,118,210,0)}100%{box-shadow:0 0 0 0 rgba(25,118,210,0)}}@media (prefers-reduced-motion: reduce){.tt-pulse{animation:none!important}}`}</style>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 220 }}>
          <h1 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 10, fontSize: 22, fontWeight: 800, color: 'var(--text)' }}>
            <Timer size={22} style={{ color: BLUE }} /> Time Tracker
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text3)' }}>
            {canTrack ? 'Time your work, reach your own goals, and see what the team is working on.' : 'See what the team is working on right now.'}
          </p>
        </div>
        {canTrack && (
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" style={ghostBtn} onClick={() => setShowSettings(true)} disabled={!settings}><SettingsIcon size={14} /> Settings</button>
            <button type="button" style={primaryBtn} onClick={() => setAdding(true)}><Plus size={14} /> Add time</button>
          </div>
        )}
      </div>

      {!canTrack && (
        <div style={{ ...card, padding: '12px 16px', display: 'flex', gap: 10, alignItems: 'center', fontSize: 13, color: 'var(--text2)' }}>
          <Info size={16} style={{ color: BLUE, flexShrink: 0 }} />
          Guests can see who’s working right now but can’t track their own time here.
        </div>
      )}

      {/* Timer */}
      {canTrack && (
        <section data-timer-card style={{ ...card, padding: 18, borderColor: runningHere ? 'rgba(25,118,210,0.45)' : 'var(--border)', boxShadow: runningHere ? '0 8px 24px -12px rgba(25,118,210,0.45)' : 'none' }}>
          {runningElsewhere && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12, fontSize: 12.5, color: 'var(--text2)', background: 'rgba(25,118,210,0.06)', borderRadius: 9, padding: '8px 12px', flexWrap: 'wrap' }}>
              <Info size={14} style={{ color: BLUE }} />
              Your timer is running in another workspace (“{entryLabel(runningElsewhere)}”, {formatClock(secondsSince(runningElsewhere.start_time))}). Starting one here stops it.
              <button type="button" style={{ ...ghostBtn, padding: '4px 10px', marginLeft: 'auto' }} onClick={stop} disabled={busy}><Square size={11} fill="currentColor" /> Stop it</button>
            </div>
          )}
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
            <input aria-label="What are you working on?" placeholder="What are you working on?" maxLength={500}
              value={runningHere ? runDesc : draft.description}
              onChange={e => (runningHere ? setRunDesc(e.target.value) : setDraft(d => ({ ...d, description: e.target.value })))}
              onBlur={saveRunDesc}
              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (runningHere) saveRunDesc(); else startFromDraft(); } }}
              style={{ ...field, flex: '1 1 260px', fontSize: 16, padding: '12px 14px', background: 'var(--bg)' }} />
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginLeft: 'auto' }}>
              <div style={{ textAlign: 'right' }}>
                <div aria-live="off" style={{ fontSize: 30, fontWeight: 800, color: runningHere ? BLUE : 'var(--text)', fontVariantNumeric: 'tabular-nums', letterSpacing: '0.01em', lineHeight: 1 }}>
                  {formatClock(runningHere ? secondsSince(runningHere.start_time) : 0)}
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--text3)', marginTop: 4 }}>
                  {runningHere ? `Started ${hm(new Date(runningHere.start_time))} · changes save as you go` : 'Press Enter or ▶ to start'}
                </div>
              </div>
              {runningHere ? (
                <button type="button" className="tt-pulse" onClick={stop} disabled={busy} aria-label="Stop timer" title="Stop timer"
                  style={{ width: 54, height: 54, borderRadius: '50%', border: 'none', background: BLUE_DARK, color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', animation: 'ttPulse 2s infinite' }}>
                  <Square size={18} fill="#fff" />
                </button>
              ) : (
                <button type="button" onClick={startFromDraft} disabled={busy} aria-label="Start timer" title="Start timer"
                  style={{ width: 54, height: 54, borderRadius: '50%', border: 'none', background: BLUE, color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 8px 18px -6px rgba(25,118,210,0.6)' }}>
                  <Play size={20} fill="#fff" style={{ marginLeft: 3 }} />
                </button>
              )}
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10, marginTop: 14, alignItems: 'end' }}>
            <ProjectTaskFields value={timerFields} onChange={setTimerField} projects={projects} tasks={tasks} userId={user?.id} />
            <div>
              <label style={labelStyle} htmlFor="tt-timer-category">Category</label>
              <CategorySelect id="tt-timer-category" value={timerFields.category} onChange={v => setTimerField({ category: v })} categories={categories} />
            </div>
            <button type="button" aria-pressed={billableNow} onClick={() => setTimerField({ billable: !billableNow })}
              style={{ ...ghostBtn, justifyContent: 'center', padding: '9px 12px', border: billableNow ? `1px solid ${BLUE}` : '1px solid var(--border)', background: billableNow ? 'rgba(25,118,210,0.1)' : 'var(--bg2)', color: billableNow ? BLUE : 'var(--text3)' }}>
              <DollarSign size={14} /> {billableNow ? 'Billable' : 'Not billable'}
            </button>
          </div>
        </section>
      )}

      {/* Goals */}
      {canTrack && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
          <StatTile icon={Clock} label="Today" value={formatDuration(todaySeconds)}
            meter={summary?.daily_goal_seconds ? <Meter value={todaySeconds} max={summary.daily_goal_seconds} /> : null}
            sub={summary?.daily_goal_seconds ? `of your ${formatDuration(summary.daily_goal_seconds)} goal` : 'No daily goal set'}
            done={summary?.daily_goal_seconds > 0 && todaySeconds >= summary.daily_goal_seconds} />
          <StatTile icon={Target} label="This week" value={formatDuration(weekSeconds)}
            meter={summary?.weekly_goal_seconds ? <Meter value={weekSeconds} max={summary.weekly_goal_seconds} /> : null}
            sub={summary?.weekly_goal_seconds ? `of your ${formatDuration(summary.weekly_goal_seconds)} goal` : 'No weekly goal set'}
            done={summary?.weekly_goal_seconds > 0 && weekSeconds >= summary.weekly_goal_seconds} />
          <StatTile icon={DollarSign} label="Billable this week" value={formatDuration(summary?.billable_week_seconds || 0)}
            sub={weekSeconds ? `${Math.round(((summary?.billable_week_seconds || 0) / Math.max(weekSeconds, 1)) * 100)}% of this week’s time` : 'Nothing tracked this week yet'} />
          <StatTile icon={Users} label="Team right now" value={workingCount ? `${workingCount} working` : 'Nobody tracking'}
            sub={<button type="button" onClick={() => setTab('team')} style={{ border: 'none', background: 'none', padding: 0, color: BLUE, fontWeight: 600, fontSize: 11.5, cursor: 'pointer', fontFamily: 'inherit' }}>See who’s working →</button>} />
        </div>
      )}

      {/* Tabs + filters */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <div role="tablist" aria-label="Time tracker views" style={{ display: 'flex', gap: 4, background: 'var(--bg3)', padding: 4, borderRadius: 11 }}>
          {tabs.map(t => (
            <button key={t.key} role="tab" aria-selected={tab === t.key} type="button" onClick={() => setTab(t.key)}
              style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '7px 13px', borderRadius: 8, border: 'none', cursor: 'pointer', fontFamily: 'inherit', fontSize: 12.5, fontWeight: 700, background: tab === t.key ? 'var(--bg2)' : 'transparent', color: tab === t.key ? BLUE : 'var(--text3)', boxShadow: tab === t.key ? '0 1px 3px rgba(15,23,42,.12)' : 'none' }}>
              <t.icon size={14} /> {t.label}
            </button>
          ))}
        </div>
        {tab !== 'team' && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginLeft: 'auto', alignItems: 'center' }}>
            <select aria-label="Period" value={period} onChange={e => setPeriod(e.target.value)} style={{ ...field, width: 'auto' }}>
              {PERIODS.map(p => <option key={p.key} value={p.key}>{p.label}</option>)}
            </select>
            <select aria-label="Project" value={projectFilter} onChange={e => setProjectFilter(e.target.value)} style={{ ...field, width: 'auto', maxWidth: 180 }}>
              <option value="">All projects</option>
              <option value="none">No project</option>
              {projects.map(p => <option key={p.id} value={String(p.id)}>{p.name}</option>)}
            </select>
            <div style={{ position: 'relative' }}>
              <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
              <input aria-label="Search entries" placeholder="Search entries" value={search} onChange={e => setSearch(e.target.value)} style={{ ...field, width: 190, paddingLeft: 30 }} />
            </div>
            <button type="button" style={ghostBtn} disabled={!visible.length}
              onClick={() => downloadCsv(`my-time-${ymd(range.from)}-to-${ymd(range.to)}.csv`, visible)}>
              <Download size={14} /> Export
            </button>
          </div>
        )}
      </div>

      {/* My time */}
      {tab === 'mine' && canTrack && (
        loading ? <LoadingSpinner /> : loadError ? (
          <div style={{ ...card, padding: 24, textAlign: 'center' }}>
            <p style={{ margin: '0 0 10px', fontSize: 14, color: 'var(--text)' }}>Couldn’t load your time.</p>
            <button type="button" style={primaryBtn} onClick={() => loadEntries()}>Try again</button>
          </div>
        ) : visible.length === 0 ? (
          <div style={{ ...card, padding: '36px 20px', textAlign: 'center' }}>
            <div style={{ width: 52, height: 52, borderRadius: 14, margin: '0 auto 12px', background: 'rgba(25,118,210,0.1)', color: BLUE, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Timer size={24} /></div>
            <p style={{ margin: 0, fontSize: 15, fontWeight: 700, color: 'var(--text)' }}>{entries.length ? 'No entries match your search.' : `Nothing tracked ${period === 'today' ? 'today' : 'in this period'} yet`}</p>
            <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--text3)' }}>Start the timer above, or add time you’ve already spent.</p>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 10 }}>
            <div style={{ fontSize: 12.5, color: 'var(--text3)' }}>
              <strong style={{ color: 'var(--text)' }}>{formatDuration(periodTotal)}</strong> in {visible.length} {visible.length === 1 ? 'entry' : 'entries'} · {periodLabel.toLowerCase()}
            </div>
            <DayGroups entries={visible} mine handlers={handlers} busyId={busyId} />
          </div>
        )
      )}

      {/* Reports */}
      {tab === 'reports' && canTrack && (
        loading ? <LoadingSpinner /> : (
          <div style={{ display: 'grid', gap: 14 }}>
            <div style={{ fontSize: 12.5, color: 'var(--text3)' }}>
              <strong style={{ color: 'var(--text)' }}>{formatDuration(periodTotal)}</strong> tracked · {visible.length} {visible.length === 1 ? 'entry' : 'entries'}
              {visible.length ? ` · about ${formatDuration(periodTotal / visible.length)} each` : ''} · {periodLabel.toLowerCase()}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 14 }}>
              <ChartCard icon={CalendarDays} title="Time per day" sub={summary?.daily_goal_seconds ? `Dashed line: your ${formatDuration(summary.daily_goal_seconds)} daily goal` : null}
                table={period === 'today' ? null : <SimpleTable head={['Day', 'Time']} rows={days.map(d => [d.date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }), formatDuration(d.seconds)])} />}>
                {period === 'today' ? (
                  <div>
                    <div style={{ fontSize: 34, fontWeight: 800, color: 'var(--text)' }}>{formatDuration(periodTotal)}</div>
                    <div style={{ fontSize: 12.5, color: 'var(--text3)', margin: '4px 0 10px' }}>{summary?.daily_goal_seconds ? `of your ${formatDuration(summary.daily_goal_seconds)} goal today` : 'today'}</div>
                    {summary?.daily_goal_seconds ? <Meter value={periodTotal} max={summary.daily_goal_seconds} /> : null}
                  </div>
                ) : <DayColumns days={days} goalSeconds={summary?.daily_goal_seconds || 0} />}
              </ChartCard>
              <ChartCard icon={DollarSign} title="Billable" sub="Time marked billable in this period"
                table={<SimpleTable head={['', 'Time']} rows={[['Billable', formatDuration(billableTotal)], ['Not billable', formatDuration(periodTotal - billableTotal)], ['Total', formatDuration(periodTotal)]]} />}>
                <div style={{ fontSize: 34, fontWeight: 800, color: 'var(--text)' }}>{periodTotal ? Math.round((billableTotal / periodTotal) * 100) : 0}%</div>
                <div style={{ fontSize: 12.5, color: 'var(--text3)', margin: '4px 0 10px' }}>{formatDuration(billableTotal)} billable · {formatDuration(periodTotal - billableTotal)} not billable</div>
                <Meter value={billableTotal} max={periodTotal} />
              </ChartCard>
              <ChartCard icon={FolderKanban} title="By project"
                table={<SimpleTable head={['Project', 'Time', 'Share']} rows={byProject.map(r => [r.name, formatDuration(r.seconds), `${periodTotal ? Math.round((r.seconds / periodTotal) * 100) : 0}%`])} />}>
                {byProject.length ? <BarList rows={byProject} total={periodTotal} /> : <p style={{ margin: 0, fontSize: 13, color: 'var(--text3)' }}>Nothing tracked in this period.</p>}
              </ChartCard>
              <ChartCard icon={Tag} title="By category"
                table={<SimpleTable head={['Category', 'Time', 'Share']} rows={byCategory.map(r => [r.name, formatDuration(r.seconds), `${periodTotal ? Math.round((r.seconds / periodTotal) * 100) : 0}%`])} />}>
                {byCategory.length ? <BarList rows={byCategory} total={periodTotal} /> : <p style={{ margin: 0, fontSize: 13, color: 'var(--text3)' }}>Nothing tracked in this period.</p>}
              </ChartCard>
            </div>
          </div>
        )
      )}

      {/* Team */}
      {tab === 'team' && (
        <TeamPanel team={team} loading={teamLoading} isAdmin={isAdmin} onView={setViewMember} onExport={exportTeam} exporting={exporting} />
      )}

      <EntryModal open={adding || !!editing} onClose={() => { setAdding(false); setEditing(null); }} entry={editing} wid={wid}
        projects={projects} tasks={tasks} categories={categories} defaultBillable={settings?.default_billable} userId={user?.id}
        onSaved={afterChange} />
      <SettingsModal open={showSettings} onClose={() => setShowSettings(false)} wid={wid} settings={settings}
        onSaved={(s) => { setSettings(s); loadSummary(); }} />
      <MemberTimeModal member={viewMember} onClose={() => setViewMember(null)} wid={wid} range={range} periodLabel={periodLabel.toLowerCase()} />
    </div>
  );
}
