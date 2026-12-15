import { useState, useEffect, useMemo } from 'react';
import { ListChecks, Plus, Trash2, ArrowRight, CalendarRange, CheckCircle2, Play, ListTodo, Target } from 'lucide-react';
import { useStore } from '../store';
import { ws, unwrapData } from '../services/api';

// "Work Plans" (what agile teams call sprints): pick a short period, list
// what should be finished in it, and move each item along to Done.
// Words are kept plain on purpose: sizes instead of story points, "Later"
// instead of backlog, and no velocity or burndown charts.
//
// Plans are saved in this browser, separately for each workspace.

const OLD_KEY = 'rtm-sprints';
const keyFor = (wid) => `rtm-work-plans:${wid || 'none'}`;

// The old page showed two made-up sprints (ids 1 and 2) to everyone. Keep
// any plans the person really made there, drop the made-up ones.
function adoptOldPlans() {
  try {
    const old = JSON.parse(localStorage.getItem(OLD_KEY) || '[]');
    localStorage.removeItem(OLD_KEY);
    return Array.isArray(old) ? old.filter(p => p.id !== 1 && p.id !== 2) : [];
  } catch { return []; }
}

function loadPlans(wid) {
  try {
    const saved = JSON.parse(localStorage.getItem(keyFor(wid)) || 'null');
    if (Array.isArray(saved)) return saved;
  } catch { /* fall through */ }
  // Wait for a real workspace before moving old plans, or they'd be filed under none.
  if (!wid) return [];
  const adopted = adoptOldPlans();
  if (adopted.length) savePlans(wid, adopted);
  return adopted;
}
function savePlans(wid, plans) {
  try { localStorage.setItem(keyFor(wid), JSON.stringify(plans)); } catch { /* storage full or blocked */ }
}

const PLAN_STATUS = [
  { key: 'planning', label: 'Not started', color: '#90A4AE' },
  { key: 'active', label: 'In progress', color: '#1E88E5' },
  { key: 'review', label: 'Wrapping up', color: '#42A5F5' },
  { key: 'completed', label: 'Finished', color: '#0D47A1' },
];

const ITEM_TYPES = [
  { key: 'story', label: 'Feature' },
  { key: 'bug', label: 'Bug fix' },
  { key: 'task', label: 'Task' },
  { key: 'spike', label: 'Research' },
  { key: 'chore', label: 'Upkeep' },
];

const ITEM_STATUS = ['backlog', 'todo', 'in_progress', 'review', 'done'];
const STATUS_LABELS = { backlog: 'Later', todo: 'To do', in_progress: 'In progress', review: 'In review', done: 'Done' };
const STATUS_COLORS = { backlog: '#B0BEC5', todo: '#90A4AE', in_progress: '#1E88E5', review: '#42A5F5', done: '#0D47A1' };

// Sizes are stored as the old point values so earlier plans still read right.
const SIZES = [
  { points: 1, label: 'Small', hint: 'an hour or two' },
  { points: 3, label: 'Medium', hint: 'about a day' },
  { points: 8, label: 'Large', hint: 'several days' },
];
const sizeOf = (points = 3) => (points <= 2 ? SIZES[0] : points <= 5 ? SIZES[1] : SIZES[2]);

const fmtDay = (ts) => new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const memberName = (m) => {
  const u = m.user || {};
  return [u.first_name, u.last_name].filter(Boolean).join(' ') || (u.email || '').split('@')[0] || 'Teammate';
};

export default function SprintPlanning() {
  const { activeWorkspace } = useStore();
  const wid = activeWorkspace?.id;
  const [plans, setPlans] = useState(() => loadPlans(wid));
  const [members, setMembers] = useState([]);
  const [showNew, setShowNew] = useState(false);
  const [planName, setPlanName] = useState('');
  const [planGoal, setPlanGoal] = useState('');
  const [duration, setDuration] = useState(14);
  const [selectedId, setSelectedId] = useState(null);
  const [showAddItem, setShowAddItem] = useState(false);
  const [itemTitle, setItemTitle] = useState('');
  const [itemType, setItemType] = useState('task');
  const [itemPoints, setItemPoints] = useState(3);
  const [itemAssignee, setItemAssignee] = useState('');
  const [tab, setTab] = useState('board');

  // Each workspace has its own plans.
  useEffect(() => { setPlans(loadPlans(wid)); setSelectedId(null); }, [wid]);

  useEffect(() => {
    if (!wid) return;
    ws.members(wid)
      .then(res => { const d = unwrapData(res); setMembers(Array.isArray(d) ? d : []); })
      .catch(() => setMembers([]));
  }, [wid]);

  const persist = (next) => { setPlans(next); savePlans(wid, next); };

  const createPlan = () => {
    if (!planName.trim()) return;
    const plan = {
      id: Date.now(), name: planName.trim(), goal: planGoal.trim(), duration,
      status: 'planning', items: [], created: Date.now(), startDate: null, endDate: null,
    };
    persist([plan, ...plans]);
    setPlanName(''); setPlanGoal(''); setShowNew(false);
    setSelectedId(plan.id);
  };

  const addItem = (planId) => {
    if (!itemTitle.trim()) return;
    const item = {
      id: Date.now(), title: itemTitle.trim(), type: itemType, points: itemPoints,
      assignee: itemAssignee, status: 'todo', created: Date.now(),
    };
    persist(plans.map(p => p.id === planId ? { ...p, items: [...p.items, item] } : p));
    setItemTitle(''); setItemAssignee(''); setShowAddItem(false);
  };

  const moveItem = (planId, itemId, status) => persist(plans.map(p => p.id !== planId ? p
    : { ...p, items: p.items.map(it => it.id === itemId ? { ...it, status } : it) }));

  const removeItem = (planId, itemId) => persist(plans.map(p => p.id !== planId ? p
    : { ...p, items: p.items.filter(it => it.id !== itemId) }));

  const setPlanStatus = (id, status) => persist(plans.map(p => {
    if (p.id !== id) return p;
    const updates = { status };
    // Starting a plan fixes its dates from today.
    if (status === 'active' && !p.startDate) {
      updates.startDate = Date.now();
      updates.endDate = Date.now() + (p.duration || 14) * 86400000;
    }
    return { ...p, ...updates };
  }));

  const deletePlan = (id) => {
    const plan = plans.find(p => p.id === id);
    if (plan?.items.length && !window.confirm(`Delete "${plan.name}" and its ${plan.items.length} items?`)) return;
    persist(plans.filter(p => p.id !== id));
    if (selectedId === id) setSelectedId(null);
  };

  // Show the plan that's under way by default, so the page opens on the work.
  const current = plans.find(p => p.id === selectedId)
    || plans.find(p => p.status === 'active')
    || plans[0];

  const doneCount = current ? current.items.filter(it => it.status === 'done').length : 0;
  const progressPct = current?.items.length ? Math.round((doneCount / current.items.length) * 100) : 0;
  const daysLeft = current?.endDate ? Math.ceil((current.endDate - Date.now()) / 86400000) : null;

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
  const assigneeOptions = members.map(memberName);

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
            <ListChecks size={22} style={{ color: 'var(--brand)' }} /> Work Plans
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>
            Plan what the team will finish in the next 1 to 4 weeks, then move each item along until it's done.
          </p>
        </div>
        <button onClick={() => setShowNew(!showNew)} style={showNew ? { ...primaryBtn(false), cursor: 'pointer' } : primaryBtn()}>
          {showNew ? 'Cancel' : <><Plus size={14} /> New plan</>}
        </button>
      </div>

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

      {showNew && (
        <div style={cardBase}>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }}>New work plan</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text2)' }}>
              Name
              <input value={planName} onChange={e => setPlanName(e.target.value)} placeholder="e.g. December launch" autoFocus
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
                  {d / 7} {d === 7 ? 'week' : 'weeks'}
                </button>
              ))}
            </div>
          </div>
          <button onClick={createPlan} disabled={!planName.trim()} style={{ ...primaryBtn(!!planName.trim()), width: '100%', marginTop: 14 }}>
            Create plan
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
          <button onClick={() => setShowNew(true)} style={primaryBtn()}><Plus size={14} /> Create your first plan</button>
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
                  {current.startDate
                    ? <>{fmtDay(current.startDate)} – {fmtDay(current.endDate)}{current.status !== 'completed' && daysLeft !== null && (daysLeft >= 0 ? ` · ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left` : ' · past its end date')}</>
                    : `${(current.duration || 14) / 7} ${current.duration === 7 ? 'week' : 'weeks'} · dates are set when you start it`}
                </p>
              </div>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                {current.status === 'planning' && (
                  <button onClick={() => setPlanStatus(current.id, 'active')} style={{ ...primaryBtn(), padding: '6px 12px', fontSize: 12 }}>
                    <Play size={12} /> Start plan
                  </button>
                )}
                <select value={current.status} onChange={e => setPlanStatus(current.id, e.target.value)} aria-label="Plan status"
                  style={{ ...field, padding: '6px 10px', fontSize: 12 }}>
                  {PLAN_STATUS.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
                </select>
                <button onClick={() => deletePlan(current.id)} title="Delete this plan" aria-label="Delete this plan"
                  style={{ background: 'none', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 8px', color: 'var(--text3)', cursor: 'pointer', display: 'flex' }}>
                  <Trash2 size={14} />
                </button>
              </div>
            </div>

            <div style={{ marginTop: 14, display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--text2)', fontWeight: 600 }}>
              <span>{doneCount} of {current.items.length} items done</span>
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
              <button onClick={() => setShowAddItem(!showAddItem)}
                style={showAddItem ? { ...primaryBtn(false), cursor: 'pointer', padding: '6px 12px', fontSize: 12 } : { ...primaryBtn(), padding: '6px 12px', fontSize: 12 }}>
                {showAddItem ? 'Cancel' : <><Plus size={12} /> Add item</>}
              </button>
            </div>
          </div>

          {showAddItem && (
            <div style={cardBase}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <input value={itemTitle} onChange={e => setItemTitle(e.target.value)} placeholder="What needs doing? e.g. Fix the signup form" autoFocus
                  onKeyDown={e => { if (e.key === 'Enter') addItem(current.id); }}
                  style={{ ...field, width: '100%' }} />
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 }}>
                  <select value={itemType} onChange={e => setItemType(e.target.value)} aria-label="Kind of work" style={field}>
                    {ITEM_TYPES.map(t => <option key={t.key} value={t.key}>{t.label}</option>)}
                  </select>
                  <select value={itemPoints} onChange={e => setItemPoints(Number(e.target.value))} aria-label="Size" style={field}>
                    {SIZES.map(s => <option key={s.points} value={s.points}>{s.label} ({s.hint})</option>)}
                  </select>
                  <select value={itemAssignee} onChange={e => setItemAssignee(e.target.value)} aria-label="Who is doing it" style={field}>
                    <option value="">Not assigned</option>
                    {assigneeOptions.map(n => <option key={n} value={n}>{n}</option>)}
                  </select>
                </div>
              </div>
              <button onClick={() => addItem(current.id)} disabled={!itemTitle.trim()} style={{ ...primaryBtn(!!itemTitle.trim()), width: '100%', marginTop: 10 }}>
                Add to plan
              </button>
            </div>
          )}

          {current.items.length === 0 && !showAddItem && (
            <div style={{ ...cardBase, textAlign: 'center', padding: 28 }}>
              <p style={{ color: 'var(--text3)', fontSize: 13, margin: '0 0 12px' }}>This plan is empty. Add the things the team will finish in it.</p>
              <button onClick={() => setShowAddItem(true)} style={primaryBtn()}><Plus size={14} /> Add the first item</button>
            </div>
          )}

          {tab === 'board' && current.items.length > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10 }}>
              {ITEM_STATUS.map(col => {
                const items = current.items.filter(it => (it.status || 'todo') === col);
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
                        const type = ITEM_TYPES.find(t => t.key === item.type) || ITEM_TYPES[2];
                        const idx = ITEM_STATUS.indexOf(col);
                        const next = idx < ITEM_STATUS.length - 1 ? ITEM_STATUS[idx + 1] : null;
                        return (
                          <div key={item.id} style={{ ...cardBase, padding: '10px 12px', borderLeft: `3px solid ${STATUS_COLORS[col]}` }}>
                            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)', lineHeight: 1.4 }}>{item.title}</div>
                            <div style={{ display: 'flex', gap: 4, marginTop: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                              <span style={pill('#1565C0')}>{type.label}</span>
                              <span style={pill('#607D8B')}>{sizeOf(item.points).label}</span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 8, gap: 6 }}>
                              <span style={{ fontSize: 11, color: 'var(--text3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {item.assignee || 'Not assigned'}
                              </span>
                              <span style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                                {next && (
                                  <button onClick={() => moveItem(current.id, item.id, next)} title={`Move to ${STATUS_LABELS[next]}`} aria-label={`Move to ${STATUS_LABELS[next]}`}
                                    style={{ background: 'var(--bg3)', border: 'none', borderRadius: 6, cursor: 'pointer', color: 'var(--brand)', padding: '3px 6px', display: 'flex', alignItems: 'center', gap: 3, fontSize: 10, fontWeight: 700, fontFamily: 'inherit' }}>
                                    {STATUS_LABELS[next]} <ArrowRight size={10} />
                                  </button>
                                )}
                                <button onClick={() => removeItem(current.id, item.id)} title="Remove" aria-label="Remove item"
                                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 2, display: 'flex' }}>
                                  <Trash2 size={12} />
                                </button>
                              </span>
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
              {current.items.map(item => {
                const type = ITEM_TYPES.find(t => t.key === item.type) || ITEM_TYPES[2];
                const status = item.status || 'todo';
                return (
                  <div key={item.id} style={{ ...cardBase, padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <div style={{ flex: '1 1 200px', minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{item.title}</div>
                      <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 2 }}>
                        {type.label} · {sizeOf(item.points).label} · {item.assignee || 'Not assigned'}
                      </div>
                    </div>
                    <select value={status} onChange={e => moveItem(current.id, item.id, e.target.value)} aria-label="Status"
                      style={{ ...field, padding: '4px 8px', fontSize: 11, fontWeight: 700, color: STATUS_COLORS[status] }}>
                      {ITEM_STATUS.map(s => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
                    </select>
                    <button onClick={() => removeItem(current.id, item.id)} title="Remove" aria-label="Remove item"
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 2, display: 'flex' }}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
