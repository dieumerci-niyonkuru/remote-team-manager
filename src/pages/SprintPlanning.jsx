import { useState, useEffect, useMemo, useCallback } from 'react';
import toast from 'react-hot-toast';
import { useLocation } from 'react-router-dom';
import { ListChecks, Plus, Trash2, ArrowRight, CalendarRange, CheckCircle2, Play, ListTodo, Target, Upload, Eye } from 'lucide-react';
import { useStore } from '../store';
import { ws, workPlans, unwrapData } from '../services/api';
import useWebSocket from '../hooks/useWebSocket';
import LoadingSpinner from '../components/common/LoadingSpinner';

// "Work Plans" (what agile teams call sprints): pick a short period, list
// what should be finished in it, and move each item along to Done.
// Plans are shared with everyone in the workspace and update live.
// Words are kept plain on purpose: sizes instead of story points, "Later"
// instead of backlog, no velocity or burndown charts.

const PLAN_STATUS = [
  { key: 'planning', label: 'Not started', color: '#90A4AE' },
  { key: 'active', label: 'In progress', color: '#1E88E5' },
  { key: 'review', label: 'Wrapping up', color: '#42A5F5' },
  { key: 'completed', label: 'Finished', color: '#0D47A1' },
];
const ITEM_TYPES = [
  { key: 'feature', label: 'Feature' },
  { key: 'bug_fix', label: 'Bug fix' },
  { key: 'task', label: 'Task' },
  { key: 'research', label: 'Research' },
  { key: 'upkeep', label: 'Upkeep' },
];
const ITEM_STATUS = ['later', 'todo', 'in_progress', 'review', 'done'];
const STATUS_LABELS = { later: 'Later', todo: 'To do', in_progress: 'In progress', review: 'In review', done: 'Done' };
const STATUS_COLORS = { later: '#B0BEC5', todo: '#90A4AE', in_progress: '#1E88E5', review: '#42A5F5', done: '#0D47A1' };
const SIZES = [
  { key: 'small', label: 'Small', hint: 'an hour or two' },
  { key: 'medium', label: 'Medium', hint: 'about a day' },
  { key: 'large', label: 'Large', hint: 'several days' },
];
const EDIT_ROLES = ['owner', 'manager', 'developer'];

const typeLabel = (k) => (ITEM_TYPES.find(t => t.key === k) || ITEM_TYPES[2]).label;
const sizeLabel = (k) => (SIZES.find(s => s.key === k) || SIZES[1]).label;
const memberName = (m) => {
  const u = m.user || {};
  return [u.first_name, u.last_name].filter(Boolean).join(' ') || (u.email || '').split('@')[0] || 'Teammate';
};
// Server dates are "YYYY-MM-DD"; read them as local dates, not UTC midnight.
const parseDay = (s) => { if (!s) return null; const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const fmtDay = (s) => parseDay(s)?.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const weeks = (days) => `${(days || 14) / 7} ${days === 7 ? 'week' : 'weeks'}`;

function errorText(err, fallback) {
  const d = err?.response?.data;
  if (typeof d?.detail === 'string') return d.detail;
  if (d && typeof d === 'object') {
    const first = Object.values(d)[0];
    const msg = Array.isArray(first) ? first[0] : first;
    if (typeof msg === 'string') return msg;
  }
  return fallback;
}

// ── Plans saved in this browser before plans were shared ─────────────────
// The page used to keep plans in localStorage ("rtm-sprints", then
// "rtm-work-plans:<workspace>"). Offer to move them to the server once.
const OLD_KEYS = (wid) => [`rtm-work-plans:${wid}`, 'rtm-sprints'];
const LEGACY_TYPE = { story: 'feature', bug: 'bug_fix', task: 'task', spike: 'research', chore: 'upkeep' };
const legacySize = (points = 3) => (points <= 2 ? 'small' : points <= 5 ? 'medium' : 'large');
const toDay = (v) => { if (!v) return null; const d = new Date(v); return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10); };

function readBrowserPlans(wid) {
  if (!wid) return [];
  const found = [];
  OLD_KEYS(wid).forEach((key, i) => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || '[]');
      // The oldest page showed two made-up sprints (ids 1 and 2) to everyone.
      if (Array.isArray(saved)) found.push(...(i === 1 ? saved.filter(p => p.id !== 1 && p.id !== 2) : saved));
    } catch { /* unreadable: ignore */ }
  });
  return found.filter(p => p && p.name);
}
function writeBrowserPlans(wid, plans) {
  try {
    OLD_KEYS(wid).forEach(k => localStorage.removeItem(k));
    if (plans.length) localStorage.setItem(`rtm-work-plans:${wid}`, JSON.stringify(plans));
  } catch { /* storage blocked */ }
}
function toServerPlan(p, wid, members) {
  const idByName = {};
  members.forEach(m => { if (m.user?.id) idByName[memberName(m).toLowerCase()] = m.user.id; });
  return {
    workspace: wid,
    name: String(p.name).slice(0, 200),
    goal: p.goal || '',
    duration_days: [7, 14, 21, 28].includes(p.duration) ? p.duration : 14,
    status: PLAN_STATUS.some(s => s.key === p.status) ? p.status : 'planning',
    start_date: toDay(p.startDate),
    end_date: toDay(p.endDate),
    items: (p.items || []).filter(it => it && it.title).map(it => ({
      title: String(it.title).slice(0, 200),
      kind: LEGACY_TYPE[it.type] || 'task',
      size: legacySize(it.points),
      status: it.status === 'backlog' ? 'later' : (ITEM_STATUS.includes(it.status) ? it.status : 'todo'),
      assignee: idByName[String(it.assignee || '').toLowerCase()] || null,
    })),
  };
}

export default function SprintPlanning() {
  const { activeWorkspace, user } = useStore();
  const wid = activeWorkspace?.id;
  const role = activeWorkspace?.role;
  const canEdit = EDIT_ROLES.includes(role);
  const isAdmin = role === 'owner' || role === 'manager';

  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [members, setMembers] = useState([]);
  const [browserPlans, setBrowserPlans] = useState([]);
  const [moving, setMoving] = useState(false);
  const [busy, setBusy] = useState(false);

  const [showNew, setShowNew] = useState(false);
  const [planName, setPlanName] = useState('');
  const [planGoal, setPlanGoal] = useState('');
  const [duration, setDuration] = useState(14);
  const [selectedId, setSelectedId] = useState(null);
  const [showAddItem, setShowAddItem] = useState(false);
  const [itemTitle, setItemTitle] = useState('');
  const [itemType, setItemType] = useState('task');
  const [itemSize, setItemSize] = useState('medium');
  const [itemAssignee, setItemAssignee] = useState('');
  const [tab, setTab] = useState('board');

  const load = useCallback(async (quiet = false) => {
    if (!wid) { setPlans([]); setLoading(false); return; }
    if (!quiet) setLoading(true);
    try {
      const d = unwrapData(await workPlans.list(wid));
      setPlans(Array.isArray(d) ? d : []);
      setLoadError(false);
    } catch {
      if (!quiet) setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [wid]);

  useEffect(() => {
    setSelectedId(null);
    setBrowserPlans(readBrowserPlans(wid));
    load();
  }, [wid, load]);

  useEffect(() => {
    if (!wid) return;
    ws.members(wid)
      .then(res => { const d = unwrapData(res); setMembers(Array.isArray(d) ? d : []); })
      .catch(() => setMembers([]));
  }, [wid]);

  // Links from notifications (/sprints?plan=3) open that plan.
  const location = useLocation();
  const linkedPlan = new URLSearchParams(location.search).get('plan');
  useEffect(() => {
    if (!linkedPlan) return;
    const found = plans.find(p => String(p.id) === linkedPlan);
    if (found) { setSelectedId(found.id); setTab('board'); }
  }, [linkedPlan, plans.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // Coming back to the tab picks up anything missed.
  useEffect(() => {
    const onFocus = () => load(true);
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [load]);

  const upsert = useCallback((plan) => {
    setPlans(prev => (prev.some(p => p.id === plan.id)
      ? prev.map(p => (p.id === plan.id ? plan : p))
      : [plan, ...prev]));
  }, []);
  const patchPlan = (planId, fn) => setPlans(prev => prev.map(p => (p.id === planId ? fn(p) : p)));

  // Teammates' changes arrive live.
  useWebSocket(wid ? `/ws/work-plans/${wid}/` : null, {
    enabled: !!wid,
    onMessage: (msg) => {
      if (msg?.type !== 'work_plan_update') return;
      if (msg.action === 'deleted') setPlans(prev => prev.filter(p => p.id !== msg.plan_id));
      else if (msg.plan && String(msg.plan.workspace) === String(wid)) upsert(msg.plan);
    },
  });

  const createPlan = async () => {
    if (!planName.trim() || busy) return;
    setBusy(true);
    try {
      const plan = unwrapData(await workPlans.create({ workspace: wid, name: planName.trim(), goal: planGoal.trim(), duration_days: duration }));
      upsert(plan);
      setSelectedId(plan.id);
      setPlanName(''); setPlanGoal(''); setShowNew(false);
    } catch (e) {
      toast.error(errorText(e, 'Could not create the plan. Try again.'));
    } finally {
      setBusy(false);
    }
  };

  const setPlanStatus = async (plan, status) => {
    try {
      upsert(unwrapData(await workPlans.update(plan.id, { status })));
    } catch (e) {
      toast.error(errorText(e, 'Could not change the plan.'));
    }
  };

  const deletePlan = async (plan) => {
    const extra = plan.items.length ? ` and its ${plan.items.length} ${plan.items.length === 1 ? 'item' : 'items'}` : '';
    if (!window.confirm(`Delete "${plan.name}"${extra} for everyone in this workspace?`)) return;
    try {
      await workPlans.remove(plan.id);
      setPlans(prev => prev.filter(p => p.id !== plan.id));
      if (selectedId === plan.id) setSelectedId(null);
    } catch (e) {
      toast.error(errorText(e, 'Could not delete the plan.'));
    }
  };

  const addItem = async (plan) => {
    if (!itemTitle.trim() || busy) return;
    setBusy(true);
    try {
      const item = unwrapData(await workPlans.addItem({
        plan: plan.id, title: itemTitle.trim(), kind: itemType, size: itemSize, assignee: itemAssignee || null,
      }));
      patchPlan(plan.id, p => (p.items.some(it => it.id === item.id) ? p : { ...p, items: [...p.items, item] }));
      setItemTitle(''); setItemAssignee(''); setShowAddItem(false);
    } catch (e) {
      toast.error(errorText(e, 'Could not add the item.'));
    } finally {
      setBusy(false);
    }
  };

  // Moving and removing items update the screen at once, then save;
  // if saving fails, the change is undone.
  const moveItem = async (plan, item, status) => {
    const setStatus = (s) => patchPlan(plan.id, p => ({ ...p, items: p.items.map(it => (it.id === item.id ? { ...it, status: s } : it)) }));
    setStatus(status);
    try {
      await workPlans.updateItem(item.id, { status });
    } catch (e) {
      setStatus(item.status);
      toast.error(errorText(e, 'Could not move that item.'));
    }
  };

  const removeItem = async (plan, item) => {
    patchPlan(plan.id, p => ({ ...p, items: p.items.filter(it => it.id !== item.id) }));
    try {
      await workPlans.removeItem(item.id);
    } catch (e) {
      load(true);
      toast.error(errorText(e, 'Could not remove that item.'));
    }
  };

  const shareBrowserPlans = async () => {
    setMoving(true);
    const failed = [];
    for (const p of browserPlans) {
      try {
        upsert(unwrapData(await workPlans.create(toServerPlan(p, wid, members))));
      } catch {
        failed.push(p);
      }
    }
    writeBrowserPlans(wid, failed);
    setBrowserPlans(failed);
    setMoving(false);
    if (failed.length) toast.error(`${failed.length} ${failed.length === 1 ? 'plan' : 'plans'} could not be shared. Try again.`);
    else toast.success('Your plans are now shared with the team');
  };

  const discardBrowserPlans = () => {
    if (!window.confirm('Delete the plans saved in this browser? This cannot be undone.')) return;
    writeBrowserPlans(wid, []);
    setBrowserPlans([]);
  };

  // Open on the plan that's under way, so the page starts on the work.
  const current = plans.find(p => p.id === selectedId)
    || plans.find(p => p.status === 'active')
    || plans[0];
  const doneCount = current ? current.items.filter(it => it.status === 'done').length : 0;
  const progressPct = current?.items.length ? Math.round((doneCount / current.items.length) * 100) : 0;
  const daysLeft = current?.end_date
    ? Math.round((parseDay(current.end_date) - new Date(new Date().toDateString())) / 86400000)
    : null;
  const canDeleteCurrent = current && canEdit && (isAdmin || current.created_by === user?.id);

  const totals = useMemo(() => ({
    active: plans.filter(p => p.status === 'active').length,
    finished: plans.filter(p => p.status === 'completed').length,
    items: plans.reduce((a, p) => a + p.items.length, 0),
    done: plans.reduce((a, p) => a + p.items.filter(it => it.status === 'done').length, 0),
  }), [plans]);

  const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
  const field = { background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' };
  const pill = (c) => ({ fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: `${c}1A`, color: c, whiteSpace: 'nowrap' });
  const primaryBtn = (enabled = true) => ({
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '9px 16px', borderRadius: 10, border: 'none',
    background: enabled ? 'var(--brand)' : 'var(--bg3)', color: enabled ? '#fff' : 'var(--text3)',
    cursor: enabled ? 'pointer' : 'default', fontSize: 13, fontWeight: 700, fontFamily: 'inherit',
  });
  const quietBtn = { ...primaryBtn(false), cursor: 'pointer', border: '1px solid var(--border)', color: 'var(--text2)' };

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
            <ListChecks size={22} style={{ color: 'var(--brand)' }} /> Work Plans
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>
            Plan what the team will finish in the next 1 to 4 weeks. Everyone in {activeWorkspace?.name || 'your workspace'} sees the same plans.
          </p>
        </div>
        {canEdit && (
          <button onClick={() => setShowNew(!showNew)} style={showNew ? quietBtn : primaryBtn()}>
            {showNew ? 'Cancel' : <><Plus size={14} /> New plan</>}
          </button>
        )}
      </div>

      {!canEdit && wid && (
        <div style={{ ...cardBase, padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--text2)' }}>
          <Eye size={14} style={{ color: 'var(--brand)', flexShrink: 0 }} />
          You're a guest in this workspace, so you can follow the plans but not change them.
        </div>
      )}

      {canEdit && browserPlans.length > 0 && (
        <div style={{ ...cardBase, borderLeft: '3px solid var(--brand)', display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <Upload size={18} style={{ color: 'var(--brand)', flexShrink: 0 }} />
          <div style={{ flex: '1 1 260px', fontSize: 13, color: 'var(--text2)', lineHeight: 1.5 }}>
            <strong style={{ color: 'var(--text)' }}>
              {browserPlans.length} {browserPlans.length === 1 ? 'plan is' : 'plans are'} saved only in this browser
            </strong>
            {' '}({browserPlans.map(p => p.name).slice(0, 3).join(', ')}{browserPlans.length > 3 ? ', …' : ''}).
            Share {browserPlans.length === 1 ? 'it' : 'them'} so your team can see {browserPlans.length === 1 ? 'it' : 'them'} too.
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={discardBrowserPlans} disabled={moving} style={{ ...quietBtn, padding: '7px 12px', fontSize: 12 }}>Delete</button>
            <button onClick={shareBrowserPlans} disabled={moving} style={{ ...primaryBtn(!moving), padding: '7px 12px', fontSize: 12 }}>
              {moving ? 'Sharing…' : 'Share with the team'}
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}><LoadingSpinner size={28} /></div>
      ) : loadError ? (
        <div style={{ ...cardBase, textAlign: 'center', padding: 28 }}>
          <p style={{ color: 'var(--text2)', fontSize: 13, margin: '0 0 12px' }}>Couldn't load the work plans.</p>
          <button onClick={() => load()} style={primaryBtn()}>Try again</button>
        </div>
      ) : (
        <>
          {plans.length > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 }}>
              {[
                { label: 'Plans in progress', value: totals.active, icon: <Play size={14} /> },
                { label: 'Plans finished', value: totals.finished, icon: <CheckCircle2 size={14} /> },
                { label: 'Items done', value: `${totals.done} of ${totals.items}`, icon: <ListTodo size={14} /> },
              ].map(s => (
                <div key={s.label} style={{ ...cardBase, display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px' }}>
                  <div style={{ color: 'var(--brand)' }}>{s.icon}</div>
                  <div>
                    <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text)' }}>{s.value}</div>
                    <div style={{ fontSize: 11, color: 'var(--text3)', fontWeight: 600 }}>{s.label}</div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {showNew && canEdit && (
            <div style={cardBase}>
              <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }}>New work plan</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text2)' }}>
                  Name
                  <input value={planName} onChange={e => setPlanName(e.target.value)} placeholder="e.g. December launch" autoFocus maxLength={200}
                    style={{ ...field, width: '100%', marginTop: 4, fontSize: 14 }} />
                </label>
                <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text2)' }}>
                  What should be finished by the end? <span style={{ fontWeight: 400, color: 'var(--text3)' }}>(optional)</span>
                  <textarea value={planGoal} onChange={e => setPlanGoal(e.target.value)} rows={2}
                    placeholder="e.g. New pricing page is live and the signup bugs are fixed"
                    style={{ ...field, width: '100%', marginTop: 4, resize: 'none' }} />
                </label>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text2)' }}>How long:</span>
                  {[7, 14, 21, 28].map(d => (
                    <button key={d} type="button" onClick={() => setDuration(d)} aria-pressed={duration === d}
                      style={{ padding: '5px 12px', borderRadius: 8, border: '1px solid var(--border)', background: duration === d ? 'var(--brand)' : 'var(--bg3)', color: duration === d ? '#fff' : 'var(--text2)', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
                      {weeks(d)}
                    </button>
                  ))}
                </div>
              </div>
              <button onClick={createPlan} disabled={!planName.trim() || busy} style={{ ...primaryBtn(!!planName.trim() && !busy), width: '100%', marginTop: 14 }}>
                {busy ? 'Creating…' : 'Create plan'}
              </button>
            </div>
          )}

          {plans.length === 0 && !showNew && (
            <div style={{ ...cardBase, textAlign: 'center', padding: '36px 20px' }}>
              <div style={{ width: 48, height: 48, borderRadius: 12, background: 'rgba(25,118,210,0.1)', color: 'var(--brand)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px' }}>
                <CalendarRange size={24} />
              </div>
              <h2 style={{ fontSize: 16, fontWeight: 800, color: 'var(--text)', margin: '0 0 6px' }}>No work plans yet</h2>
              <p style={{ color: 'var(--text3)', fontSize: 13, margin: '0 auto 16px', maxWidth: 460, lineHeight: 1.6 }}>
                A work plan is a short stretch of time, usually 1 or 2 weeks. List what the team will finish,
                say who's doing what, and move each item from To do to Done as work happens.
              </p>
              {canEdit && <button onClick={() => setShowNew(true)} style={primaryBtn()}><Plus size={14} /> Create your first plan</button>}
            </div>
          )}

          {plans.length > 0 && (
            <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4 }}>
              {plans.map(p => {
                const st = PLAN_STATUS.find(x => x.key === p.status) || PLAN_STATUS[0];
                const done = p.items.filter(it => it.status === 'done').length;
                const selected = current?.id === p.id;
                return (
                  <button key={p.id} onClick={() => setSelectedId(p.id)} aria-pressed={selected}
                    style={{ ...cardBase, padding: '10px 14px', cursor: 'pointer', border: selected ? '2px solid var(--brand)' : '1px solid var(--border)', minWidth: 170, flexShrink: 0, textAlign: 'left', fontFamily: 'inherit' }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', marginBottom: 4 }}>{p.name}</div>
                    <div style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 6 }}>{done} of {p.items.length} done</div>
                    <span style={pill(st.color)}>{st.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {current && (
            <>
              <div style={cardBase}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 8 }}>
                  <div style={{ minWidth: 0 }}>
                    <h2 style={{ fontSize: 16, fontWeight: 800, color: 'var(--text)', margin: 0 }}>{current.name}</h2>
                    {current.goal && (
                      <p style={{ fontSize: 12, color: 'var(--text2)', margin: '4px 0 0', display: 'flex', gap: 6, alignItems: 'flex-start' }}>
                        <Target size={13} style={{ color: 'var(--brand)', flexShrink: 0, marginTop: 2 }} /> {current.goal}
                      </p>
                    )}
                    <p style={{ fontSize: 11, color: 'var(--text3)', margin: '6px 0 0' }}>
                      {current.created_by_name ? `Made by ${current.created_by_name} · ` : ''}
                      {current.start_date
                        ? <>{fmtDay(current.start_date)} – {fmtDay(current.end_date)}{current.status !== 'completed' && daysLeft !== null && (daysLeft >= 0 ? ` · ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left` : ' · past its end date')}</>
                        : `${weeks(current.duration_days)} · dates are set when it starts`}
                    </p>
                  </div>
                  {canEdit && (
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      {current.status === 'planning' && (
                        <button onClick={() => setPlanStatus(current, 'active')} style={{ ...primaryBtn(), padding: '6px 12px', fontSize: 12 }}>
                          <Play size={12} /> Start plan
                        </button>
                      )}
                      <select value={current.status} onChange={e => setPlanStatus(current, e.target.value)} aria-label="Plan status"
                        style={{ ...field, padding: '6px 10px', fontSize: 12 }}>
                        {PLAN_STATUS.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
                      </select>
                      {canDeleteCurrent && (
                        <button onClick={() => deletePlan(current)} title="Delete this plan" aria-label="Delete this plan"
                          style={{ background: 'none', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 8px', color: 'var(--text3)', cursor: 'pointer', display: 'flex' }}>
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  )}
                  {!canEdit && (
                    <span style={pill((PLAN_STATUS.find(s => s.key === current.status) || PLAN_STATUS[0]).color)}>
                      {(PLAN_STATUS.find(s => s.key === current.status) || PLAN_STATUS[0]).label}
                    </span>
                  )}
                </div>

                <div style={{ marginTop: 14, display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--text2)', fontWeight: 600 }}>
                  <span>{doneCount} of {current.items.length} {current.items.length === 1 ? 'item' : 'items'} done</span>
                  <span style={{ color: 'var(--brand)' }}>{progressPct}%</span>
                </div>
                <div style={{ marginTop: 6, height: 8, background: 'var(--bg3)', borderRadius: 8 }} role="progressbar" aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100}>
                  <div style={{ height: '100%', width: `${progressPct}%`, background: 'linear-gradient(90deg, #42A5F5, #1565C0)', borderRadius: 8, transition: 'width 0.3s' }} />
                </div>

                <div style={{ display: 'flex', gap: 6, marginTop: 14, alignItems: 'center' }}>
                  {[['board', 'Board'], ['list', 'List']].map(([k, label]) => (
                    <button key={k} onClick={() => setTab(k)} aria-pressed={tab === k}
                      style={{ padding: '5px 14px', borderRadius: 8, border: 'none', background: tab === k ? 'var(--brand)' : 'var(--bg3)', color: tab === k ? '#fff' : 'var(--text2)', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
                      {label}
                    </button>
                  ))}
                  <div style={{ flex: 1 }} />
                  {canEdit && (
                    <button onClick={() => setShowAddItem(!showAddItem)}
                      style={showAddItem ? { ...quietBtn, padding: '6px 12px', fontSize: 12 } : { ...primaryBtn(), padding: '6px 12px', fontSize: 12 }}>
                      {showAddItem ? 'Cancel' : <><Plus size={12} /> Add item</>}
                    </button>
                  )}
                </div>
              </div>

              {showAddItem && canEdit && (
                <div style={cardBase}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <input value={itemTitle} onChange={e => setItemTitle(e.target.value)} placeholder="What needs doing? e.g. Fix the signup form" autoFocus maxLength={200}
                      onKeyDown={e => { if (e.key === 'Enter') addItem(current); }}
                      style={{ ...field, width: '100%' }} />
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 }}>
                      <select value={itemType} onChange={e => setItemType(e.target.value)} aria-label="Kind of work" style={field}>
                        {ITEM_TYPES.map(t => <option key={t.key} value={t.key}>{t.label}</option>)}
                      </select>
                      <select value={itemSize} onChange={e => setItemSize(e.target.value)} aria-label="Size" style={field}>
                        {SIZES.map(s => <option key={s.key} value={s.key}>{s.label} ({s.hint})</option>)}
                      </select>
                      <select value={itemAssignee} onChange={e => setItemAssignee(e.target.value)} aria-label="Who is doing it" style={field}>
                        <option value="">Not assigned</option>
                        {members.filter(m => m.user?.id).map(m => <option key={m.user.id} value={m.user.id}>{memberName(m)}</option>)}
                      </select>
                    </div>
                  </div>
                  <button onClick={() => addItem(current)} disabled={!itemTitle.trim() || busy} style={{ ...primaryBtn(!!itemTitle.trim() && !busy), width: '100%', marginTop: 10 }}>
                    Add to plan
                  </button>
                </div>
              )}

              {current.items.length === 0 && !showAddItem && (
                <div style={{ ...cardBase, textAlign: 'center', padding: 28 }}>
                  <p style={{ color: 'var(--text3)', fontSize: 13, margin: canEdit ? '0 0 12px' : 0 }}>
                    {canEdit ? 'This plan is empty. Add the things the team will finish in it.' : 'Nothing has been added to this plan yet.'}
                  </p>
                  {canEdit && <button onClick={() => setShowAddItem(true)} style={primaryBtn()}><Plus size={14} /> Add the first item</button>}
                </div>
              )}

              {tab === 'board' && current.items.length > 0 && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10 }}>
                  {ITEM_STATUS.map(col => {
                    const items = current.items.filter(it => it.status === col);
                    return (
                      <div key={col}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, padding: '0 4px' }}>
                          <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text2)', display: 'flex', alignItems: 'center', gap: 6 }}>
                            <span style={{ width: 8, height: 8, borderRadius: 4, background: STATUS_COLORS[col] }} />{STATUS_LABELS[col]}
                          </span>
                          <span style={{ fontSize: 11, color: 'var(--text3)' }}>{items.length}</span>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minHeight: 60 }}>
                          {items.map(item => {
                            const idx = ITEM_STATUS.indexOf(col);
                            const next = idx < ITEM_STATUS.length - 1 ? ITEM_STATUS[idx + 1] : null;
                            return (
                              <div key={item.id} style={{ ...cardBase, padding: '10px 12px', borderLeft: `3px solid ${STATUS_COLORS[col]}` }}>
                                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)', lineHeight: 1.4 }}>{item.title}</div>
                                <div style={{ display: 'flex', gap: 4, marginTop: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                                  <span style={pill('#1565C0')}>{typeLabel(item.kind)}</span>
                                  <span style={pill('#607D8B')}>{sizeLabel(item.size)}</span>
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 8, gap: 6 }}>
                                  <span style={{ fontSize: 11, color: 'var(--text3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                    {item.assignee_name || 'Not assigned'}
                                  </span>
                                  {canEdit && (
                                    <span style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                                      {next && (
                                        <button onClick={() => moveItem(current, item, next)} title={`Move to ${STATUS_LABELS[next]}`} aria-label={`Move to ${STATUS_LABELS[next]}`}
                                          style={{ background: 'var(--bg3)', border: 'none', borderRadius: 6, cursor: 'pointer', color: 'var(--brand)', padding: '3px 6px', display: 'flex', alignItems: 'center', gap: 3, fontSize: 10, fontWeight: 700, fontFamily: 'inherit' }}>
                                          {STATUS_LABELS[next]} <ArrowRight size={10} />
                                        </button>
                                      )}
                                      <button onClick={() => removeItem(current, item)} title="Remove" aria-label="Remove item"
                                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 2, display: 'flex' }}>
                                        <Trash2 size={12} />
                                      </button>
                                    </span>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                          {items.length === 0 && (
                            <div style={{ padding: 12, borderRadius: 8, border: '1px dashed var(--border)', textAlign: 'center' }}>
                              <span style={{ fontSize: 11, color: 'var(--text3)' }}>Nothing here</span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {tab === 'list' && current.items.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {current.items.map(item => (
                    <div key={item.id} style={{ ...cardBase, padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <div style={{ flex: '1 1 200px', minWidth: 0 }}>
                        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{item.title}</div>
                        <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 2 }}>
                          {typeLabel(item.kind)} · {sizeLabel(item.size)} · {item.assignee_name || 'Not assigned'}
                        </div>
                      </div>
                      {canEdit ? (
                        <>
                          <select value={item.status} onChange={e => moveItem(current, item, e.target.value)} aria-label="Status"
                            style={{ ...field, padding: '4px 8px', fontSize: 11, fontWeight: 700, color: STATUS_COLORS[item.status] }}>
                            {ITEM_STATUS.map(s => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
                          </select>
                          <button onClick={() => removeItem(current, item)} title="Remove" aria-label="Remove item"
                            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 2, display: 'flex' }}>
                            <Trash2 size={14} />
                          </button>
                        </>
                      ) : (
                        <span style={pill(STATUS_COLORS[item.status])}>{STATUS_LABELS[item.status]}</span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
