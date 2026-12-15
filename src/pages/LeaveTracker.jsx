import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  CalendarOff, Plus, Trash2, Search, CheckCircle2, XCircle, Clock, Calendar, Users,
  Sun, Thermometer, User, Baby, Flower2, GraduationCap, Wallet, Home, Ban, RefreshCw, Info,
} from 'lucide-react';
import { useStore } from '../store';
import { ws, timeOff, unwrapData } from '../services/api';
import useWebSocket from '../hooks/useWebSocket';
import errorText from '../utils/errorText';
import Avatar from '../components/common/Avatar';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { Modal } from '../components/common/Modal';
import { Button } from '../components/common/Button';

// Time off is shared with the whole workspace: everyone sees who is away,
// members ask for themselves, owners and admins approve or decline (and can
// add time off for someone else). Guests can look but not ask. Changes
// arrive live, and notifications open this page on the exact request.

export const LEAVE_TYPES = [
  { key: 'vacation', label: 'Vacation', Icon: Sun },
  { key: 'sick', label: 'Sick leave', Icon: Thermometer },
  { key: 'personal', label: 'Personal', Icon: User },
  { key: 'parental', label: 'Parental', Icon: Baby },
  { key: 'bereavement', label: 'Bereavement', Icon: Flower2 },
  { key: 'study', label: 'Study leave', Icon: GraduationCap },
  { key: 'unpaid', label: 'Unpaid', Icon: Wallet },
  { key: 'wfh', label: 'Working from home', Icon: Home },
];
const STATUS = {
  pending: { label: 'Waiting', color: '#42A5F5', Icon: Clock },
  approved: { label: 'Approved', color: '#1565C0', Icon: CheckCircle2 },
  declined: { label: 'Declined', color: '#78909C', Icon: XCircle },
  cancelled: { label: 'Cancelled', color: '#90A4AE', Icon: Ban },
};
const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Waiting' },
  { key: 'approved', label: 'Approved' },
  { key: 'declined', label: 'Declined' },
  { key: 'cancelled', label: 'Cancelled' },
];
const ADMIN_ROLES = ['owner', 'manager'];

const typeOf = (k) => LEAVE_TYPES.find(t => t.key === k) || LEAVE_TYPES[0];
// Server dates are "YYYY-MM-DD"; read them as local days, not UTC midnight.
const parseDay = (s) => { if (!s) return null; const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const todayStart = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const fmt = (s, withDay = false) => parseDay(s)?.toLocaleDateString('en-US',
  withDay ? { weekday: 'short', month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric' });
const dayCount = (n) => (n === 0.5 ? 'half a day' : `${n} ${n === 1 ? 'day' : 'days'}`);
const whenText = (r) => (r.start_date === r.end_date
  ? `${fmt(r.start_date, true)}${r.half_day ? ' (half day)' : ''}`
  : `${fmt(r.start_date, true)} – ${fmt(r.end_date, true)}`);
const memberName = (m) => {
  const u = m.user || {};
  return [u.first_name, u.last_name].filter(Boolean).join(' ') || (u.email || '').split('@')[0] || 'Teammate';
};
const personOf = (r) => ({ full_name: r.requester_name || 'Teammate', avatar_url: r.requester_avatar_url });

// ── Requests saved in this browser before time off was shared ────────────
// The old page kept requests in localStorage (with three made-up people).
// They were typed names, not linked accounts, so they can't be moved over.
const OLD_KEYS = ['rtm-leaves', 'rtm-hr-leaves'];
const MADE_UP = ['Sarah Chen', 'James Wilson', 'Maria Garcia'];
function readOldRequests() {
  const found = [];
  try {
    const a = JSON.parse(localStorage.getItem('rtm-leaves') || 'null');
    (a?.requests || []).forEach(r => {
      const name = r.person || r.employee;
      if (name && !MADE_UP.includes(name)) found.push({ name, start: r.startDate || r.start, end: r.endDate || r.end, type: r.type });
    });
  } catch { /* unreadable */ }
  try {
    const b = JSON.parse(localStorage.getItem('rtm-hr-leaves') || '[]');
    (Array.isArray(b) ? b : []).forEach(r => { if (r.employee) found.push({ name: r.employee, start: r.start, end: r.end, type: r.type }); });
  } catch { /* unreadable */ }
  return found;
}
const oldDay = (v) => { if (!v) return ''; const d = new Date(v); return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); };

const card = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12 };
const pill = (c) => ({ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 700, padding: '2px 9px', borderRadius: 20, background: `${c}18`, color: c, whiteSpace: 'nowrap' });
const field = { width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '9px 11px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' };
const label = { display: 'block', fontSize: 11, fontWeight: 700, color: 'var(--text3)', marginBottom: 5 };

function TypeChip({ type }) {
  const t = typeOf(type);
  return <span style={{ ...pill('#1976D2') }}><t.Icon size={11} /> {t.label}</span>;
}

function StatusPill({ status }) {
  const s = STATUS[status] || STATUS.pending;
  return <span style={pill(s.color)}><s.Icon size={11} /> {s.label}</span>;
}

export function TimeOffBoard({ embedded = false }) {
  const { activeWorkspace, user } = useStore();
  const wid = activeWorkspace?.id;
  const role = activeWorkspace?.role;
  const isAdmin = ADMIN_ROLES.includes(role);
  const canAsk = !!role && role !== 'viewer';
  const location = useLocation();
  const focusId = Number(new URLSearchParams(location.search).get('request')) || null;

  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [members, setMembers] = useState([]);
  const [tab, setTab] = useState('requests');
  const [filter, setFilter] = useState('all');
  const [onlyMine, setOnlyMine] = useState(false);
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [declining, setDeclining] = useState(null);
  const [declineNote, setDeclineNote] = useState('');
  const [oldRequests, setOldRequests] = useState(() => readOldRequests());
  const [showOld, setShowOld] = useState(false);

  // New request form
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState({ requester: '', leave_type: 'vacation', start_date: '', end_date: '', half_day: false, reason: '' });
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const rowRefs = useRef({});

  const load = useCallback(async (quiet = false) => {
    if (!wid) { setRequests([]); setLoading(false); return; }
    if (!quiet) setLoading(true);
    try {
      const d = unwrapData(await timeOff.list(wid));
      setRequests(Array.isArray(d) ? d : []);
      setLoadError(false);
    } catch {
      if (!quiet) setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [wid]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!wid) return;
    ws.members(wid)
      .then(res => { const d = unwrapData(res); setMembers(Array.isArray(d) ? d : []); })
      .catch(() => setMembers([]));
  }, [wid]);

  // Changes made by teammates arrive live; coming back to the tab catches up.
  useWebSocket(wid ? `/ws/time-off/${wid}/` : null, {
    enabled: !!wid,
    onMessage: (msg) => { if (msg?.type === 'time_off_update') load(true); },
  });
  useEffect(() => {
    const onFocus = () => load(true);
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [load]);

  // Opened from a notification: show that request and bring it into view.
  useEffect(() => {
    if (!focusId || loading) return;
    setTab('requests');
    setFilter('all');
    setOnlyMine(false);
    setSearch('');
    const t = setTimeout(() => rowRefs.current[focusId]?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 150);
    return () => clearTimeout(t);
  }, [focusId, loading]);

  const today = todayStart();
  const approved = requests.filter(r => r.status === 'approved');
  const pending = requests.filter(r => r.status === 'pending');
  const awayToday = approved.filter(r => parseDay(r.start_date) <= today && parseDay(r.end_date) >= today);
  const in30 = new Date(today.getTime() + 30 * 86400000);
  const comingUp = approved.filter(r => parseDay(r.start_date) > today && parseDay(r.start_date) <= in30);
  const year = today.getFullYear();
  const myDaysThisYear = approved
    .filter(r => r.requester === user?.id && parseDay(r.start_date).getFullYear() === year)
    .reduce((sum, r) => sum + r.days, 0);

  const visible = useMemo(() => {
    let list = requests;
    if (filter !== 'all') list = list.filter(r => r.status === filter);
    if (onlyMine) list = list.filter(r => r.requester === user?.id);
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(r => (r.requester_name || '').toLowerCase().includes(q) || typeOf(r.leave_type).label.toLowerCase().includes(q));
    }
    // Waiting requests first, then by start date (soonest first).
    return [...list].sort((a, b) => (a.status === 'pending') !== (b.status === 'pending')
      ? (a.status === 'pending' ? -1 : 1)
      : (a.start_date < b.start_date ? -1 : a.start_date > b.start_date ? 1 : 0));
  }, [requests, filter, onlyMine, search, user?.id]);

  const upcoming = useMemo(() => {
    const list = requests
      .filter(r => (r.status === 'approved' || r.status === 'pending') && parseDay(r.end_date) >= today)
      .sort((a, b) => (a.start_date < b.start_date ? -1 : 1));
    const groups = {};
    list.forEach(r => {
      const key = parseDay(r.start_date).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
      (groups[key] = groups[key] || []).push(r);
    });
    return groups;
  }, [requests]); // eslint-disable-line react-hooks/exhaustive-deps

  const summary = useMemo(() => {
    const map = {};
    approved.filter(r => parseDay(r.start_date).getFullYear() === year).forEach(r => {
      const p = map[r.requester] || (map[r.requester] = { person: personOf(r), total: 0, types: {} });
      p.total += r.days;
      p.types[r.leave_type] = (p.types[r.leave_type] || 0) + r.days;
    });
    return Object.values(map).sort((a, b) => b.total - a.total);
  }, [approved, year]);

  // ── actions ──────────────────────────────────────────────────────────
  const replace = (row) => setRequests(prev => prev.map(r => (r.id === row.id ? row : r)));

  const act = async (r, fn, success) => {
    setBusyId(r.id);
    try {
      const row = unwrapData(await fn());
      if (row && row.id) replace(row);
      toast.success(success);
    } catch (err) {
      toast.error(errorText(err, "Couldn't update this request."));
    } finally {
      setBusyId(null);
    }
  };

  const approve = (r) => act(r, () => timeOff.approve(r.id), `Approved ${r.requester_name}'s time off`);
  const confirmDecline = async () => {
    const r = declining;
    setDeclining(null);
    await act(r, () => timeOff.decline(r.id, declineNote.trim()), 'Request declined');
    setDeclineNote('');
  };
  const cancel = (r) => act(r, () => timeOff.cancel(r.id), 'Time off cancelled');
  const remove = async (r) => {
    if (!window.confirm('Delete this request for good?')) return;
    setBusyId(r.id);
    try {
      await timeOff.remove(r.id);
      setRequests(prev => prev.filter(x => x.id !== r.id));
      toast.success('Request deleted');
    } catch (err) {
      toast.error(errorText(err, "Couldn't delete this request."));
    } finally {
      setBusyId(null);
    }
  };

  const openForm = () => {
    setForm({ requester: '', leave_type: 'vacation', start_date: '', end_date: '', half_day: false, reason: '' });
    setFormError('');
    setShowNew(true);
  };
  const sameDay = form.start_date && (!form.end_date || form.end_date === form.start_date);
  const formDays = form.start_date
    ? (form.half_day && sameDay ? 0.5
      : Math.max(0, Math.round((parseDay(form.end_date || form.start_date) - parseDay(form.start_date)) / 86400000) + 1))
    : 0;

  const submit = async () => {
    if (!form.start_date) { setFormError('Pick the first day off.'); return; }
    setSaving(true);
    setFormError('');
    try {
      const body = {
        workspace: wid,
        leave_type: form.leave_type,
        start_date: form.start_date,
        end_date: form.end_date || form.start_date,
        half_day: !!(form.half_day && sameDay),
        reason: form.reason.trim(),
      };
      if (isAdmin && form.requester) body.requester = Number(form.requester);
      const res = await timeOff.create(body);
      const row = unwrapData(res);
      if (row?.id) setRequests(prev => [row, ...prev.filter(r => r.id !== row.id)]);
      setShowNew(false);
      toast.success(body.requester && body.requester !== user?.id
        ? 'Time off added'
        : 'Request sent. Your admins have been told.');
    } catch (err) {
      setFormError(errorText(err, "Couldn't send the request."));
    } finally {
      setSaving(false);
    }
  };

  const clearOld = () => {
    try { OLD_KEYS.forEach(k => localStorage.removeItem(k)); } catch { /* storage blocked */ }
    setOldRequests([]);
    toast.success('Old browser list cleared');
  };

  if (!wid) {
    return <div style={{ ...card, padding: 32, textAlign: 'center', color: 'var(--text3)', fontSize: 13 }}>Pick or create a workspace to see time off.</div>;
  }

  // ── row ──────────────────────────────────────────────────────────────
  const renderRow = (r) => {
    const mine = r.requester === user?.id;
    const canReview = isAdmin && r.status === 'pending' && (!mine || role === 'owner');
    const upcomingOrNow = parseDay(r.end_date) >= today;
    const canCancel = (mine || isAdmin) && (r.status === 'pending' || (r.status === 'approved' && upcomingOrNow));
    const canDelete = isAdmin || (mine && r.status !== 'approved');
    const focused = r.id === focusId;
    const busy = busyId === r.id;
    return (
      <div key={r.id} ref={el => { rowRefs.current[r.id] = el; }} data-request-id={r.id}
        style={{
          ...card, padding: '14px 16px', display: 'flex', gap: 14, alignItems: 'flex-start', flexWrap: 'wrap',
          borderColor: focused ? 'var(--brand)' : 'var(--border)',
          boxShadow: focused ? '0 0 0 3px rgba(25,118,210,0.18)' : 'none',
          opacity: r.status === 'cancelled' || r.status === 'declined' ? 0.75 : 1,
        }}>
        <Avatar user={personOf(r)} size={40} />
        <div style={{ flex: '1 1 260px', minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{r.requester_name}{mine ? ' (you)' : ''}</span>
            <TypeChip type={r.leave_type} />
            <StatusPill status={r.status} />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 5, fontSize: 12, color: 'var(--text2)', flexWrap: 'wrap' }}>
            <Calendar size={12} style={{ color: 'var(--brand)' }} />
            <span>{whenText(r)}</span>
            <span style={{ color: 'var(--text3)' }}>·</span>
            <span style={{ fontWeight: 700, color: 'var(--brand)' }}>{dayCount(r.days)}</span>
          </div>
          {r.reason && <p style={{ fontSize: 12, color: 'var(--text3)', margin: '6px 0 0', lineHeight: 1.5 }}>“{r.reason}”</p>}
          {r.reviewed_by_name && r.status !== 'pending' && (
            <p style={{ fontSize: 11, color: 'var(--text3)', margin: '6px 0 0' }}>
              {r.status === 'declined' ? 'Declined' : r.status === 'cancelled' ? 'Was approved' : 'Approved'} by {r.reviewed_by_name}
              {r.reviewed_at ? ` · ${new Date(r.reviewed_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}` : ''}
              {r.review_note ? ` — “${r.review_note}”` : ''}
            </p>
          )}
        </div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', marginLeft: 'auto' }}>
          {busy && <LoadingSpinner size={14} />}
          {canReview && (
            <>
              <Button variant="primary" size="sm" leftIcon={<CheckCircle2 size={13} />} disabled={busy} onClick={() => approve(r)}>Approve</Button>
              <Button variant="ghost" size="sm" leftIcon={<XCircle size={13} />} disabled={busy} onClick={() => { setDeclineNote(''); setDeclining(r); }}>Decline</Button>
            </>
          )}
          {canCancel && !canReview && (
            <Button variant="ghost" size="sm" disabled={busy} onClick={() => cancel(r)}>Cancel</Button>
          )}
          {canDelete && (
            <button title="Delete request" aria-label="Delete request" disabled={busy} onClick={() => remove(r)}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 6, display: 'flex', borderRadius: 6 }}
              onMouseEnter={e => { e.currentTarget.style.color = 'var(--brand)'; }}
              onMouseLeave={e => { e.currentTarget.style.color = 'var(--text3)'; }}>
              <Trash2 size={14} />
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        {!embedded ? (
          <div>
            <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
              <CalendarOff size={22} style={{ color: 'var(--brand)' }} /> Time Off
            </h1>
            <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>
              See who is away, ask for days off{isAdmin ? ', and approve requests from your team' : ''}.
            </p>
          </div>
        ) : (
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: 0 }}>Requests are shared with the whole workspace and update live.</p>
        )}
        <div style={{ display: 'flex', gap: 8 }}>
          <Button variant="ghost" size="sm" leftIcon={<RefreshCw size={13} />} onClick={() => load()}>Refresh</Button>
          {canAsk && <Button variant="primary" size="sm" leftIcon={<Plus size={14} />} onClick={openForm}>Ask for time off</Button>}
        </div>
      </div>

      {!canAsk && role === 'viewer' && (
        <div style={{ ...card, padding: '10px 14px', display: 'flex', gap: 8, alignItems: 'center', fontSize: 12, color: 'var(--text2)' }}>
          <Info size={14} style={{ color: 'var(--brand)' }} /> As a guest you can see who is away, but you can't ask for time off here.
        </div>
      )}

      {oldRequests.length > 0 && (
        <div style={{ ...card, padding: '12px 16px', borderLeft: '4px solid var(--brand)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <Info size={16} style={{ color: 'var(--brand)', flexShrink: 0 }} />
            <span style={{ flex: 1, minWidth: 220, fontSize: 13, color: 'var(--text2)' }}>
              {oldRequests.length} {oldRequests.length === 1 ? 'request was' : 'requests were'} saved only in this browser, before time off was shared.
              Add any you still need with “Ask for time off”, then clear the old list.
            </span>
            <Button variant="ghost" size="sm" onClick={() => setShowOld(v => !v)}>{showOld ? 'Hide' : 'Show them'}</Button>
            <Button variant="outline" size="sm" onClick={clearOld}>Clear old list</Button>
          </div>
          {showOld && (
            <ul style={{ margin: '10px 0 0 26px', padding: 0, fontSize: 12, color: 'var(--text3)' }}>
              {oldRequests.map((o, i) => (
                <li key={i}>{o.name} — {typeOf(String(o.type || '').toLowerCase().split(' ')[0]).label}, {oldDay(o.start)}{o.end ? ` to ${oldDay(o.end)}` : ''}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10 }}>
        {[
          { label: 'Away today', value: awayToday.length, Icon: CalendarOff },
          { label: 'Waiting for approval', value: pending.length, Icon: Clock },
          { label: 'Away in the next 30 days', value: comingUp.length, Icon: Calendar },
          { label: `Your days off in ${year}`, value: myDaysThisYear, Icon: Sun },
        ].map(s => (
          <div key={s.label} style={{ ...card, padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 36, height: 36, borderRadius: 10, background: 'rgba(25,118,210,0.1)', color: 'var(--brand)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <s.Icon size={17} />
            </div>
            <div>
              <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', lineHeight: 1.1 }}>{s.value}</div>
              <div style={{ fontSize: 11, color: 'var(--text3)', fontWeight: 600, marginTop: 2 }}>{s.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Away today */}
      {awayToday.length > 0 && (
        <div style={{ ...card, padding: '14px 16px' }}>
          <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--text)', marginBottom: 10 }}>Away today</div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {awayToday.map(r => (
              <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 12px 6px 6px', borderRadius: 10, background: 'var(--bg3)' }}>
                <Avatar user={personOf(r)} size={28} />
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)' }}>{r.requester_name}</div>
                  <div style={{ fontSize: 10, color: 'var(--text3)' }}>{typeOf(r.leave_type).label} · back {fmt(r.end_date) === fmt(r.start_date) && r.half_day ? 'later today' : `after ${fmt(r.end_date)}`}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 6, borderBottom: '1px solid var(--border)' }}>
        {[
          { key: 'requests', label: 'Requests', Icon: CalendarOff },
          { key: 'calendar', label: 'Coming up', Icon: Calendar },
          { key: 'summary', label: `Days off in ${year}`, Icon: Users },
        ].map(t => (
          <button key={t.key} onClick={() => setTab(t.key)}
            style={{
              display: 'flex', alignItems: 'center', gap: 6, padding: '9px 14px', border: 'none', background: 'none',
              borderBottom: `2px solid ${tab === t.key ? 'var(--brand)' : 'transparent'}`, marginBottom: -1,
              color: tab === t.key ? 'var(--brand)' : 'var(--text3)', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit',
            }}>
            <t.Icon size={14} /> {t.label}
            {t.key === 'requests' && pending.length > 0 && (
              <span style={{ fontSize: 10, fontWeight: 800, padding: '1px 7px', borderRadius: 10, background: 'var(--brand)', color: '#fff' }}>{pending.length}</span>
            )}
          </button>
        ))}
      </div>

      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }}><LoadingSpinner size={26} /></div>
      ) : loadError ? (
        <div style={{ ...card, padding: 32, textAlign: 'center' }}>
          <p style={{ color: 'var(--text2)', fontSize: 13, margin: '0 0 12px' }}>Couldn't load time off requests.</p>
          <Button variant="primary" size="sm" onClick={() => load()}>Try again</Button>
        </div>
      ) : (
        <>
          {tab === 'requests' && (
            <div className="space-y-3">
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <div style={{ flex: '1 1 200px', maxWidth: 300, display: 'flex', alignItems: 'center', gap: 8, background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '0 12px' }}>
                  <Search size={14} style={{ color: 'var(--text3)' }} />
                  <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search people or type…" aria-label="Search time off"
                    style={{ flex: 1, background: 'transparent', border: 'none', padding: '8px 0', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit' }} />
                </div>
                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                  {FILTERS.map(f => (
                    <button key={f.key} onClick={() => setFilter(f.key)}
                      style={{
                        padding: '6px 12px', borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit',
                        border: `1px solid ${filter === f.key ? 'var(--brand)' : 'var(--border)'}`,
                        background: filter === f.key ? 'rgba(25,118,210,0.08)' : 'var(--bg2)',
                        color: filter === f.key ? 'var(--brand)' : 'var(--text3)',
                      }}>{f.label}</button>
                  ))}
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text2)', cursor: 'pointer', marginLeft: 'auto' }}>
                  <input type="checkbox" checked={onlyMine} onChange={e => setOnlyMine(e.target.checked)} /> Only mine
                </label>
              </div>

              {visible.length === 0 ? (
                <div style={{ ...card, padding: 40, textAlign: 'center' }}>
                  <CalendarOff size={30} style={{ color: 'var(--text3)', margin: '0 auto 10px' }} />
                  <p style={{ color: 'var(--text2)', fontSize: 14, fontWeight: 700, margin: 0 }}>
                    {requests.length === 0 ? 'No time off yet' : 'Nothing matches'}
                  </p>
                  <p style={{ color: 'var(--text3)', fontSize: 12, margin: '6px 0 0' }}>
                    {requests.length === 0
                      ? (canAsk ? 'When someone asks for days off it shows up here for the team.' : 'When someone asks for days off it shows up here.')
                      : 'Try another filter or search.'}
                  </p>
                  {requests.length === 0 && canAsk && (
                    <div style={{ marginTop: 14 }}><Button variant="primary" size="sm" leftIcon={<Plus size={14} />} onClick={openForm}>Ask for time off</Button></div>
                  )}
                </div>
              ) : (
                <div className="space-y-2">{visible.map(renderRow)}</div>
              )}
            </div>
          )}

          {tab === 'calendar' && (
            Object.keys(upcoming).length === 0 ? (
              <div style={{ ...card, padding: 32, textAlign: 'center', color: 'var(--text3)', fontSize: 13 }}>Nobody has time off coming up.</div>
            ) : (
              <div className="space-y-4">
                {Object.entries(upcoming).map(([month, list]) => (
                  <div key={month}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                      <span style={{ fontSize: 12, fontWeight: 800, color: 'var(--brand)' }}>{month}</span>
                      <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
                    </div>
                    <div className="space-y-2">
                      {list.map(r => {
                        const start = parseDay(r.start_date);
                        const until = Math.round((start - today) / 86400000);
                        return (
                          <div key={r.id} style={{ ...card, padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 12 }}>
                            <div style={{ width: 44, textAlign: 'center', flexShrink: 0 }}>
                              <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--brand)', textTransform: 'uppercase' }}>{start.toLocaleDateString('en-US', { weekday: 'short' })}</div>
                              <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--text)', lineHeight: 1.1 }}>{start.getDate()}</div>
                            </div>
                            <Avatar user={personOf(r)} size={32} />
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{r.requester_name}</div>
                              <div style={{ fontSize: 11, color: 'var(--text3)' }}>{typeOf(r.leave_type).label} · {whenText(r)} · {dayCount(r.days)}</div>
                            </div>
                            {r.status === 'pending' && <StatusPill status="pending" />}
                            <span style={{ fontSize: 11, fontWeight: 700, color: until <= 0 ? 'var(--brand)' : 'var(--text3)', whiteSpace: 'nowrap' }}>
                              {until <= 0 ? 'Away now' : until === 1 ? 'Tomorrow' : `In ${until} days`}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )
          )}

          {tab === 'summary' && (
            summary.length === 0 ? (
              <div style={{ ...card, padding: 32, textAlign: 'center', color: 'var(--text3)', fontSize: 13 }}>No approved time off in {year} yet.</div>
            ) : (
              <div className="space-y-2">
                {summary.map(p => (
                  <div key={p.person.full_name} style={{ ...card, padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                    <Avatar user={p.person} size={36} />
                    <div style={{ flex: '1 1 160px', minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{p.person.full_name}</div>
                      <div style={{ fontSize: 11, color: 'var(--text3)' }}>{dayCount(p.total)} approved</div>
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {Object.entries(p.types).map(([type, days]) => {
                        const t = typeOf(type);
                        return <span key={type} style={pill('#1976D2')}><t.Icon size={11} /> {t.label}: {days}</span>;
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )
          )}
        </>
      )}

      {/* Ask for time off */}
      <Modal isOpen={showNew} onClose={() => setShowNew(false)} title="Ask for time off"
        footer={(
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <Button variant="ghost" onClick={() => setShowNew(false)}>Cancel</Button>
            <Button variant="primary" onClick={submit} disabled={saving || !form.start_date}>
              {saving ? 'Sending…' : isAdmin && form.requester && Number(form.requester) !== user?.id ? 'Add time off' : 'Send request'}
            </Button>
          </div>
        )}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {isAdmin && (
            <div>
              <label style={label} htmlFor="to-who">Who is taking time off</label>
              <select id="to-who" value={form.requester} onChange={e => setForm({ ...form, requester: e.target.value })} style={field}>
                <option value="">Me</option>
                {members.filter(m => m.user?.id && m.user.id !== user?.id && m.role !== 'viewer').map(m => (
                  <option key={m.user.id} value={m.user.id}>{memberName(m)}</option>
                ))}
              </select>
              {form.requester && <p style={{ fontSize: 11, color: 'var(--text3)', margin: '5px 0 0' }}>Time off you add for someone else is approved straight away, and they're told.</p>}
            </div>
          )}
          <div>
            <span style={label}>Kind of time off</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 6 }}>
              {LEAVE_TYPES.map(t => {
                const on = form.leave_type === t.key;
                return (
                  <button key={t.key} type="button" onClick={() => setForm({ ...form, leave_type: t.key })}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 7, padding: '8px 10px', borderRadius: 8, cursor: 'pointer', fontFamily: 'inherit',
                      border: `1px solid ${on ? 'var(--brand)' : 'var(--border)'}`, background: on ? 'rgba(25,118,210,0.08)' : 'var(--bg3)',
                      color: on ? 'var(--brand)' : 'var(--text2)', fontSize: 12, fontWeight: 700, textAlign: 'left',
                    }}>
                    <t.Icon size={14} /> {t.label}
                  </button>
                );
              })}
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
            <div>
              <label style={label} htmlFor="to-start">First day off *</label>
              <input id="to-start" type="date" value={form.start_date}
                onChange={e => setForm(f => ({ ...f, start_date: e.target.value, end_date: f.end_date && f.end_date < e.target.value ? e.target.value : f.end_date }))} style={field} />
            </div>
            <div>
              <label style={label} htmlFor="to-end">Last day off</label>
              <input id="to-end" type="date" value={form.end_date} min={form.start_date || undefined}
                onChange={e => setForm({ ...form, end_date: e.target.value })} style={field} />
            </div>
          </div>
          {sameDay && (
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--text2)', cursor: 'pointer' }}>
              <input type="checkbox" checked={form.half_day} onChange={e => setForm({ ...form, half_day: e.target.checked })} /> Only half the day
            </label>
          )}
          {formDays > 0 && (
            <div style={{ padding: '8px 12px', borderRadius: 8, background: 'rgba(25,118,210,0.08)', color: 'var(--brand)', fontSize: 13, fontWeight: 700 }}>
              {dayCount(formDays)} off
            </div>
          )}
          <div>
            <label style={label} htmlFor="to-reason">Note for your admins (optional)</label>
            <textarea id="to-reason" rows={2} value={form.reason} onChange={e => setForm({ ...form, reason: e.target.value })}
              placeholder="Only you and the workspace admins see this" style={{ ...field, resize: 'vertical' }} />
          </div>
          {formError && <p role="alert" style={{ margin: 0, fontSize: 12, color: '#c62828', fontWeight: 600 }}>{formError}</p>}
        </div>
      </Modal>

      {/* Decline with an optional note */}
      <Modal isOpen={!!declining} onClose={() => setDeclining(null)} title="Decline this request?"
        footer={(
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <Button variant="ghost" onClick={() => setDeclining(null)}>Keep it</Button>
            <Button variant="primary" onClick={confirmDecline}>Decline</Button>
          </div>
        )}>
        {declining && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Avatar user={personOf(declining)} size={32} />
              <div style={{ fontSize: 13, color: 'var(--text2)' }}>
                <strong style={{ color: 'var(--text)' }}>{declining.requester_name}</strong> · {typeOf(declining.leave_type).label} · {whenText(declining)}
              </div>
            </div>
            <label style={label} htmlFor="decline-note">Tell them why (optional)</label>
            <textarea id="decline-note" rows={2} value={declineNote} onChange={e => setDeclineNote(e.target.value)}
              placeholder="e.g. It's release week — could you pick other days?" style={{ ...field, resize: 'vertical' }} />
          </div>
        )}
      </Modal>
    </div>
  );
}

export default function LeaveTracker() {
  return (
    <div className="p-4 md:p-6" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <TimeOffBoard />
    </div>
  );
}
