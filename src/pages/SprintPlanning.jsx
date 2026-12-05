import { useState, useMemo } from 'react';
import {
  Zap, Plus, Trash2, ChevronDown, ChevronUp, Search,
  CheckCircle2, Clock, Users, Target, TrendingUp, BarChart3,
  Play, Pause, Square, ArrowRight
} from 'lucide-react';

const LS_KEY = 'rtm-sprints';
const SEED_SPRINTS = [
  { id: 1, name: 'Sprint 12', goal: 'Ship dashboard v2 and auth fixes', status: 'active', startDate: new Date(Date.now()-7*86400000).toISOString().slice(0,10), endDate: new Date(Date.now()+7*86400000).toISOString().slice(0,10), items: [
    { id: 101, title: 'Dashboard redesign', type: 'story', points: 5, status: 'in_progress', assignee: 'Sarah' },
    { id: 102, title: 'Auth token refresh bug', type: 'bug', points: 3, status: 'done', assignee: 'James' },
    { id: 103, title: 'Add analytics charts', type: 'story', points: 8, status: 'todo', assignee: 'Maria' },
    { id: 104, title: 'Fix mobile nav overflow', type: 'bug', points: 2, status: 'in_progress', assignee: 'Alex' },
    { id: 105, title: 'Write API integration tests', type: 'task', points: 3, status: 'todo', assignee: 'Sarah' },
  ]},
  { id: 2, name: 'Sprint 11', goal: 'Chat system and notifications', status: 'completed', startDate: new Date(Date.now()-21*86400000).toISOString().slice(0,10), endDate: new Date(Date.now()-7*86400000).toISOString().slice(0,10), items: [
    { id: 201, title: 'Real-time chat', type: 'story', points: 13, status: 'done', assignee: 'James' },
    { id: 202, title: 'Push notifications', type: 'story', points: 8, status: 'done', assignee: 'Maria' },
    { id: 203, title: 'Emoji reactions', type: 'story', points: 3, status: 'done', assignee: 'Alex' },
  ]},
];
const load = () => { try { const d = JSON.parse(localStorage.getItem(LS_KEY)); return d?.length ? d : SEED_SPRINTS; } catch { return SEED_SPRINTS; } };
const save = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

const ITEM_TYPES = [
  { key: 'story', label: 'User Story', color: '#3b82f6', emoji: '📖' },
  { key: 'bug', label: 'Bug', color: '#ef4444', emoji: '🐛' },
  { key: 'task', label: 'Task', color: '#10b981', emoji: '✅' },
  { key: 'spike', label: 'Spike', color: '#8b5cf6', emoji: '🔬' },
  { key: 'chore', label: 'Chore', color: '#6b7280', emoji: '🔧' },
];

const SPRINT_STATUS = [
  { key: 'planning', label: 'Planning', color: '#f59e0b', icon: <Target size={12} /> },
  { key: 'active', label: 'Active', color: '#3b82f6', icon: <Play size={12} /> },
  { key: 'review', label: 'Review', color: '#8b5cf6', icon: <Pause size={12} /> },
  { key: 'completed', label: 'Completed', color: '#10b981', icon: <Square size={12} /> },
];

const ITEM_STATUS = ['backlog', 'todo', 'in_progress', 'review', 'done'];
const STATUS_LABELS = { backlog: 'Backlog', todo: 'To Do', in_progress: 'In Progress', review: 'Review', done: 'Done' };
const STATUS_COLORS = { backlog: '#6b7280', todo: '#f59e0b', in_progress: '#3b82f6', review: '#8b5cf6', done: '#10b981' };
const POINTS = [0, 1, 2, 3, 5, 8, 13, 21];

export default function SprintPlanning() {
  const [sprints, setSprints] = useState(load);
  const [showNew, setShowNew] = useState(false);
  const [sprintName, setSprintName] = useState('');
  const [sprintGoal, setSprintGoal] = useState('');
  const [duration, setDuration] = useState(14);
  const [activeSprint, setActiveSprint] = useState(null);
  const [showAddItem, setShowAddItem] = useState(false);
  const [itemTitle, setItemTitle] = useState('');
  const [itemType, setItemType] = useState('story');
  const [itemPoints, setItemPoints] = useState(3);
  const [itemAssignee, setItemAssignee] = useState('');
  const [tab, setTab] = useState('board');

  const persist = (next) => { setSprints(next); save(next); };

  const createSprint = () => {
    if (!sprintName.trim()) return;
    const num = sprints.length + 1;
    const sprint = {
      id: Date.now(), name: sprintName.trim() || `Sprint ${num}`,
      goal: sprintGoal.trim(), duration, status: 'planning',
      items: [], created: Date.now(),
      startDate: null, endDate: null, velocity: 0,
    };
    const next = [sprint, ...sprints];
    persist(next);
    setSprintName(''); setSprintGoal(''); setShowNew(false);
    setActiveSprint(sprint.id);
  };

  const addItem = (sprintId) => {
    if (!itemTitle.trim()) return;
    const item = {
      id: Date.now(), title: itemTitle.trim(), type: itemType,
      points: itemPoints, assignee: itemAssignee.trim(),
      status: 'todo', created: Date.now(),
    };
    persist(sprints.map(s => s.id === sprintId ? { ...s, items: [...s.items, item] } : s));
    setItemTitle(''); setItemAssignee(''); setShowAddItem(false);
  };

  const moveItem = (sprintId, itemId, newStatus) => {
    persist(sprints.map(s => {
      if (s.id !== sprintId) return s;
      return { ...s, items: s.items.map(it => it.id === itemId ? { ...it, status: newStatus } : it) };
    }));
  };

  const removeItem = (sprintId, itemId) => {
    persist(sprints.map(s => s.id === sprintId ? { ...s, items: s.items.filter(it => it.id !== itemId) } : s));
  };

  const updateSprintStatus = (id, status) => {
    persist(sprints.map(s => {
      if (s.id !== id) return s;
      const updates = { status };
      if (status === 'active' && !s.startDate) {
        updates.startDate = Date.now();
        updates.endDate = Date.now() + s.duration * 86400000;
      }
      if (status === 'completed') {
        updates.velocity = s.items.filter(it => it.status === 'done').reduce((a, it) => a + (it.points || 0), 0);
      }
      return { ...s, ...updates };
    }));
  };

  const deleteSprint = (id) => {
    persist(sprints.filter(s => s.id !== id));
    if (activeSprint === id) setActiveSprint(null);
  };

  const current = sprints.find(s => s.id === activeSprint);
  const totalPoints = current ? current.items.reduce((a, it) => a + (it.points || 0), 0) : 0;
  const donePoints = current ? current.items.filter(it => it.status === 'done').reduce((a, it) => a + (it.points || 0), 0) : 0;
  const burndownPct = totalPoints > 0 ? Math.round((donePoints / totalPoints) * 100) : 0;
  const avgVelocity = sprints.filter(s => s.status === 'completed').length > 0
    ? Math.round(sprints.filter(s => s.status === 'completed').reduce((a, s) => a + (s.velocity || 0), 0) / sprints.filter(s => s.status === 'completed').length)
    : 0;

  const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
  const pillStyle = (c) => ({ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: `${c}14`, color: c });

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Zap size={22} style={{ color: 'var(--brand)' }} /> Sprint Planning
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>
            {sprints.length} sprints &middot; Avg velocity: {avgVelocity} pts
          </p>
        </div>
        <button onClick={() => setShowNew(!showNew)}
          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', borderRadius: 10, border: 'none', background: showNew ? 'var(--bg3)' : 'var(--brand)', color: showNew ? 'var(--text3)' : '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
          {showNew ? 'Cancel' : <><Plus size={14} /> New Sprint</>}
        </button>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 8 }}>
        {[
          { label: 'Active Sprints', value: sprints.filter(s => s.status === 'active').length, icon: <Play size={14} />, color: '#3b82f6' },
          { label: 'Completed', value: sprints.filter(s => s.status === 'completed').length, icon: <CheckCircle2 size={14} />, color: '#10b981' },
          { label: 'Avg Velocity', value: `${avgVelocity} pts`, icon: <TrendingUp size={14} />, color: 'var(--brand)' },
          { label: 'Total Items', value: sprints.reduce((a, s) => a + s.items.length, 0), icon: <BarChart3 size={14} />, color: '#8b5cf6' },
        ].map(s => (
          <div key={s.label} style={{ ...cardBase, display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px' }}>
            <div style={{ color: s.color }}>{s.icon}</div>
            <div>
              <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text)' }}>{s.value}</div>
              <div style={{ fontSize: 10, color: 'var(--text3)', fontWeight: 600 }}>{s.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* New Sprint */}
      {showNew && (
        <div style={cardBase}>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }}>Plan Sprint</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <input value={sprintName} onChange={e => setSprintName(e.target.value)} placeholder="Sprint name..."
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 14, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            <textarea value={sprintGoal} onChange={e => setSprintGoal(e.target.value)} placeholder="Sprint goal — what will the team deliver?" rows={2}
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', resize: 'none', boxSizing: 'border-box' }} />
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <span style={{ fontSize: 12, color: 'var(--text3)' }}>Duration:</span>
              {[7, 14, 21, 28].map(d => (
                <button key={d} onClick={() => setDuration(d)}
                  style={{ padding: '4px 12px', borderRadius: 6, border: 'none', background: duration === d ? 'var(--brand)' : 'var(--bg3)', color: duration === d ? '#fff' : 'var(--text3)', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
                  {d / 7}w
                </button>
              ))}
            </div>
          </div>
          <button onClick={createSprint} disabled={!sprintName.trim()}
            style={{ width: '100%', marginTop: 12, padding: '10px', borderRadius: 10, border: 'none', background: sprintName.trim() ? 'var(--brand)' : 'var(--bg3)', color: sprintName.trim() ? '#fff' : 'var(--text3)', cursor: sprintName.trim() ? 'pointer' : 'default', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
            Create Sprint
          </button>
        </div>
      )}

      {/* Sprint List */}
      <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4 }}>
        {sprints.map(s => {
          const st = SPRINT_STATUS.find(x => x.key === s.status) || SPRINT_STATUS[0];
          const done = s.items.filter(it => it.status === 'done').length;
          return (
            <button key={s.id} onClick={() => setActiveSprint(s.id)}
              style={{ ...cardBase, padding: '10px 14px', cursor: 'pointer', border: activeSprint === s.id ? `2px solid var(--brand)` : '1px solid var(--border)', minWidth: 160, flexShrink: 0, textAlign: 'left' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                <span style={{ color: st.color }}>{st.icon}</span>
                <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)' }}>{s.name}</span>
              </div>
              <div style={{ fontSize: 10, color: 'var(--text3)' }}>
                {s.items.length} items &middot; {done} done
              </div>
              <span style={pillStyle(st.color)}>{st.label}</span>
            </button>
          );
        })}
      </div>

      {/* Active Sprint Detail */}
      {current && (
        <>
          <div style={cardBase}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <div>
                <h2 style={{ fontSize: 16, fontWeight: 800, color: 'var(--text)', margin: 0 }}>{current.name}</h2>
                {current.goal && <p style={{ fontSize: 12, color: 'var(--text2)', margin: '4px 0 0' }}>{current.goal}</p>}
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <select value={current.status} onChange={e => updateSprintStatus(current.id, e.target.value)}
                  style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '5px 10px', color: 'var(--text)', fontSize: 11, fontFamily: 'inherit', outline: 'none' }}>
                  {SPRINT_STATUS.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
                </select>
                <button onClick={() => deleteSprint(current.id)}
                  style={{ background: '#ef444414', border: '1px solid #ef444430', borderRadius: 8, padding: '5px 10px', color: '#ef4444', fontSize: 11, cursor: 'pointer', fontFamily: 'inherit' }}>
                  Delete
                </button>
              </div>
            </div>

            {/* Sprint progress */}
            <div style={{ marginTop: 12, display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--brand)' }}>{totalPoints}</div>
                <div style={{ fontSize: 10, color: 'var(--text3)' }}>Total Points</div>
              </div>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 20, fontWeight: 800, color: '#10b981' }}>{donePoints}</div>
                <div style={{ fontSize: 10, color: 'var(--text3)' }}>Completed</div>
              </div>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 20, fontWeight: 800, color: burndownPct === 100 ? '#10b981' : '#f59e0b' }}>{burndownPct}%</div>
                <div style={{ fontSize: 10, color: 'var(--text3)' }}>Progress</div>
              </div>
            </div>
            <div style={{ marginTop: 8, height: 6, background: 'var(--bg3)', borderRadius: 6 }}>
              <div style={{ height: '100%', width: `${burndownPct}%`, background: burndownPct === 100 ? '#10b981' : 'var(--brand)', borderRadius: 6, transition: 'width 0.3s' }} />
            </div>

            {/* Tabs */}
            <div style={{ display: 'flex', gap: 6, marginTop: 12 }}>
              {['board', 'list'].map(t => (
                <button key={t} onClick={() => setTab(t)}
                  style={{ padding: '5px 14px', borderRadius: 6, border: 'none', background: tab === t ? 'var(--brand)' : 'var(--bg3)', color: tab === t ? '#fff' : 'var(--text3)', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', textTransform: 'capitalize' }}>
                  {t}
                </button>
              ))}
              <div style={{ flex: 1 }} />
              <button onClick={() => setShowAddItem(!showAddItem)}
                style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '5px 12px', borderRadius: 6, border: 'none', background: showAddItem ? 'var(--bg3)' : 'var(--brand)', color: showAddItem ? 'var(--text3)' : '#fff', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
                {showAddItem ? 'Cancel' : <><Plus size={12} /> Add Item</>}
              </button>
            </div>
          </div>

          {/* Add item form */}
          {showAddItem && (
            <div style={cardBase}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <input value={itemTitle} onChange={e => setItemTitle(e.target.value)} placeholder="Item title..."
                  style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                  <select value={itemType} onChange={e => setItemType(e.target.value)}
                    style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 10px', color: 'var(--text)', fontSize: 11, fontFamily: 'inherit', outline: 'none' }}>
                    {ITEM_TYPES.map(t => <option key={t.key} value={t.key}>{t.emoji} {t.label}</option>)}
                  </select>
                  <select value={itemPoints} onChange={e => setItemPoints(Number(e.target.value))}
                    style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 10px', color: 'var(--text)', fontSize: 11, fontFamily: 'inherit', outline: 'none' }}>
                    {POINTS.map(p => <option key={p} value={p}>{p} pts</option>)}
                  </select>
                  <input value={itemAssignee} onChange={e => setItemAssignee(e.target.value)} placeholder="Assignee..."
                    style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 10px', color: 'var(--text)', fontSize: 11, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
                </div>
              </div>
              <button onClick={() => addItem(current.id)} disabled={!itemTitle.trim()}
                style={{ width: '100%', marginTop: 8, padding: '8px', borderRadius: 8, border: 'none', background: itemTitle.trim() ? 'var(--brand)' : 'var(--bg3)', color: itemTitle.trim() ? '#fff' : 'var(--text3)', cursor: itemTitle.trim() ? 'pointer' : 'default', fontSize: 12, fontWeight: 700, fontFamily: 'inherit' }}>
                Add to Sprint
              </button>
            </div>
          )}

          {/* Board View */}
          {tab === 'board' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 8 }}>
              {ITEM_STATUS.map(col => {
                const items = current.items.filter(it => it.status === col);
                const colPts = items.reduce((a, it) => a + (it.points || 0), 0);
                return (
                  <div key={col}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, padding: '0 4px' }}>
                      <span style={{ fontSize: 10, fontWeight: 700, color: STATUS_COLORS[col], textTransform: 'uppercase' }}>{STATUS_LABELS[col]}</span>
                      <span style={{ fontSize: 9, color: 'var(--text3)' }}>{items.length} &middot; {colPts}pts</span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minHeight: 60 }}>
                      {items.map(item => {
                        const type = ITEM_TYPES.find(t => t.key === item.type) || ITEM_TYPES[2];
                        const nextIdx = ITEM_STATUS.indexOf(col);
                        const nextStatus = nextIdx < ITEM_STATUS.length - 1 ? ITEM_STATUS[nextIdx + 1] : null;
                        return (
                          <div key={item.id} style={{ ...cardBase, padding: '8px 10px', borderLeft: `3px solid ${type.color}` }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 4 }}>
                              <div style={{ flex: 1 }}>
                                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text)' }}>{item.title}</div>
                                <div style={{ display: 'flex', gap: 4, marginTop: 3, flexWrap: 'wrap', alignItems: 'center' }}>
                                  <span style={pillStyle(type.color)}>{type.emoji} {type.label}</span>
                                  <span style={{ fontSize: 9, fontWeight: 800, color: 'var(--brand)' }}>{item.points}pts</span>
                                  {item.assignee && <span style={{ fontSize: 8, color: 'var(--text3)' }}>{item.assignee}</span>}
                                </div>
                              </div>
                              <div style={{ display: 'flex', gap: 2 }}>
                                {nextStatus && (
                                  <button onClick={() => moveItem(current.id, item.id, nextStatus)}
                                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}
                                    title={`Move to ${STATUS_LABELS[nextStatus]}`}>
                                    <ArrowRight size={10} />
                                  </button>
                                )}
                                <button onClick={() => removeItem(current.id, item.id)}
                                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}
                                  onMouseEnter={e => e.currentTarget.style.color = '#ef4444'}
                                  onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                                  <Trash2 size={10} />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                      {items.length === 0 && (
                        <div style={{ padding: 12, borderRadius: 8, border: '1px dashed var(--border)', textAlign: 'center' }}>
                          <span style={{ fontSize: 10, color: 'var(--text3)' }}>No items</span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* List View */}
          {tab === 'list' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {current.items.length === 0 && (
                <div style={{ ...cardBase, textAlign: 'center', padding: 30 }}>
                  <p style={{ color: 'var(--text3)', fontSize: 12, margin: 0 }}>No items in this sprint</p>
                </div>
              )}
              {current.items.map(item => {
                const type = ITEM_TYPES.find(t => t.key === item.type) || ITEM_TYPES[2];
                return (
                  <div key={item.id} style={{ ...cardBase, padding: '8px 12px', display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 14 }}>{type.emoji}</span>
                    <div style={{ flex: 1 }}>
                      <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)' }}>{item.title}</span>
                      {item.assignee && <span style={{ fontSize: 10, color: 'var(--text3)', marginLeft: 8 }}>{item.assignee}</span>}
                    </div>
                    <span style={{ fontSize: 10, fontWeight: 800, color: 'var(--brand)' }}>{item.points}pts</span>
                    <select value={item.status} onChange={e => moveItem(current.id, item.id, e.target.value)}
                      style={{ background: `${STATUS_COLORS[item.status]}14`, border: `1px solid ${STATUS_COLORS[item.status]}44`, borderRadius: 6, padding: '2px 8px', color: STATUS_COLORS[item.status], fontSize: 9, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', outline: 'none' }}>
                      {ITEM_STATUS.map(s => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
                    </select>
                    <button onClick={() => removeItem(current.id, item.id)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}
                      onMouseEnter={e => e.currentTarget.style.color = '#ef4444'}
                      onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                      <Trash2 size={12} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {!current && sprints.length === 0 && (
        <div style={{ ...cardBase, textAlign: 'center', padding: 40 }}>
          <Zap size={32} style={{ color: 'var(--text3)', margin: '0 auto 8px' }} />
          <p style={{ color: 'var(--text3)', fontSize: 13, margin: 0 }}>No sprints yet — create one to start planning</p>
        </div>
      )}
    </div>
  );
}
