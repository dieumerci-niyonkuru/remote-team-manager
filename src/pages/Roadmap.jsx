import { useState, useMemo, useEffect } from 'react';
import { useStore } from '../store';
import { proj, task, unwrapData } from '../services/api';
import toast from 'react-hot-toast';
import {
  Map, Plus, Trash2, Edit3, Check, X, ChevronLeft, ChevronRight,
  Calendar, Flag, Users, Eye, Milestone, Target, Zap, Clock,
  CheckCircle2, ClipboardList,
  Circle, CircleX,
} from 'lucide-react';
import LoadingSpinner from '../components/common/LoadingSpinner';

const LS_KEY = 'rtm-roadmap';
const SEED_ROADMAP = { items: [
  { id: 1, title: 'Platform v2.0 Launch', description: 'Complete UI redesign with new brand palette', status: 'in_progress', quarter: 'Q4', year: new Date().getFullYear(), priority: 'high', created: Date.now()-30*86400000 },
  { id: 2, title: 'Mobile App Beta', description: 'iOS and Android apps with core features', status: 'planned', quarter: 'Q1', year: new Date().getFullYear()+1, priority: 'high', created: Date.now()-20*86400000 },
  { id: 3, title: 'AI-Powered Task Suggestions', description: 'Smart task recommendations based on project context', status: 'planned', quarter: 'Q1', year: new Date().getFullYear()+1, priority: 'medium', created: Date.now()-15*86400000 },
  { id: 4, title: 'Real-time Collaboration', description: 'Live cursors, co-editing, and presence indicators', status: 'done', quarter: 'Q3', year: new Date().getFullYear(), priority: 'high', created: Date.now()-90*86400000 },
  { id: 5, title: 'Enterprise SSO & SCIM', description: 'SAML/OIDC SSO and automated user provisioning', status: 'planned', quarter: 'Q2', year: new Date().getFullYear()+1, priority: 'medium', created: Date.now()-10*86400000 },
  { id: 6, title: 'Video Conferencing', description: 'Built-in WebRTC video calls with screen sharing', status: 'review', quarter: 'Q4', year: new Date().getFullYear(), priority: 'high', created: Date.now()-45*86400000 },
]};
const getData = () => { try { const d = JSON.parse(localStorage.getItem(LS_KEY)); return d && d.items?.length ? d : SEED_ROADMAP; } catch { return SEED_ROADMAP; } };
const saveData = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

const STATUSES = [
  { key: 'planned', label: 'Planned', color: '#6b7280', Icon: ClipboardList },
  { key: 'in_progress', label: 'In Progress', color: '#2196F3', Icon: Circle },
  { key: 'review', label: 'In Review', color: '#1976D2', Icon: Circle },
  { key: 'done', label: 'Done', color: '#1565C0', Icon: CheckCircle2 },
  { key: 'cancelled', label: 'Cancelled', color: '#C62828', Icon: CircleX },
];

const QUARTERS = ['Q1', 'Q2', 'Q3', 'Q4'];

export default function Roadmap() {
  const { activeWorkspace } = useStore();
  const [data, setData] = useState(getData);
  const [projects, setProjects] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showNew, setShowNew] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState('planned');
  const [quarter, setQuarter] = useState('Q1');
  const [year, setYear] = useState(new Date().getFullYear());
  const [priority, setPriority] = useState('medium');
  const [viewYear, setViewYear] = useState(new Date().getFullYear());
  const [viewMode, setViewMode] = useState('timeline');
  const [filterStatus, setFilterStatus] = useState('all');
  const [editId, setEditId] = useState(null);

  useEffect(() => {
    if (activeWorkspace) loadData();
    else setLoading(false);
  }, [activeWorkspace?.id]);

  const loadData = async () => {
    setLoading(true);
    try {
      const wid = activeWorkspace.id;
      const [pRes, tRes] = await Promise.allSettled([proj.list(wid), task.list(wid, undefined, {})]);
      if (pRes.status === 'fulfilled') setProjects(Array.isArray(unwrapData(pRes.value)) ? unwrapData(pRes.value) : []);
      if (tRes.status === 'fulfilled') setTasks(Array.isArray(unwrapData(tRes.value)) ? unwrapData(tRes.value) : []);
    } catch {}
    setLoading(false);
  };

  const save = (next) => { setData(next); saveData(next); };

  const addItem = () => {
    if (!title.trim()) return;
    const item = { id: Date.now(), title: title.trim(), description: description.trim(), status, quarter, year, priority, created: Date.now() };
    save({ ...data, items: [...data.items, item] });
    setTitle(''); setDescription(''); setStatus('planned'); setShowNew(false);
  };

  const updateStatus = (id, newStatus) => {
    save({ ...data, items: data.items.map(i => i.id === id ? { ...i, status: newStatus } : i) });
  };

  const deleteItem = (id) => save({ ...data, items: data.items.filter(i => i.id !== id) });

  const filtered = useMemo(() => {
    let list = data.items.filter(i => i.year === viewYear);
    if (filterStatus !== 'all') list = list.filter(i => i.status === filterStatus);
    return list;
  }, [data.items, viewYear, filterStatus]);

  const byQuarter = useMemo(() => {
    const map = { Q1: [], Q2: [], Q3: [], Q4: [] };
    filtered.forEach(i => { if (map[i.quarter]) map[i.quarter].push(i); });
    return map;
  }, [filtered]);

  const statusCounts = useMemo(() => {
    const map = {};
    STATUSES.forEach(s => { map[s.key] = filtered.filter(i => i.status === s.key).length; });
    return map;
  }, [filtered]);

  const priorityColors = { critical: '#C62828', high: '#1976D2', medium: '#2196F3', low: '#6b7280' };

  if (loading) return <div style={{ minHeight: '100vh', background: 'var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><LoadingSpinner size={28} /></div>;

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Map size={22} style={{ color: 'var(--brand)' }} /> Product Roadmap
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>
            {data.items.length} initiatives &middot; {projects.length} projects &middot; Plan and visualize your product direction
          </p>
        </div>
        <button onClick={() => setShowNew(!showNew)}
          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', borderRadius: 10, border: 'none', background: showNew ? 'var(--bg3)' : 'var(--brand)', color: showNew ? 'var(--text3)' : '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
          {showNew ? 'Cancel' : <><Plus size={14} /> Add Initiative</>}
        </button>
      </div>

      {/* Year nav + filters */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <button onClick={() => setViewYear(y => y - 1)} style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 10px', cursor: 'pointer', color: 'var(--text3)', display: 'flex' }}><ChevronLeft size={14} /></button>
        <span style={{ fontSize: 16, fontWeight: 800, color: 'var(--text)', minWidth: 50, textAlign: 'center' }}>{viewYear}</span>
        <button onClick={() => setViewYear(y => y + 1)} style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 10px', cursor: 'pointer', color: 'var(--text3)', display: 'flex' }}><ChevronRight size={14} /></button>

        <div style={{ width: 1, height: 20, background: 'var(--border)', margin: '0 4px' }} />

        <div style={{ display: 'flex', gap: 3 }}>
          {[{ id: 'timeline', label: 'Timeline' }, { id: 'board', label: 'Board' }].map(v => (
            <button key={v.id} onClick={() => setViewMode(v.id)}
              style={{ padding: '5px 12px', borderRadius: 6, border: viewMode === v.id ? '1px solid var(--brand)' : '1px solid var(--border)', background: viewMode === v.id ? 'rgba(25,118,210,0.08)' : 'var(--bg2)', color: viewMode === v.id ? 'var(--brand)' : 'var(--text3)', fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
              {v.label}
            </button>
          ))}
        </div>

        <div style={{ flex: 1 }} />

        <div style={{ display: 'flex', gap: 3 }}>
          <button onClick={() => setFilterStatus('all')}
            style={{ padding: '4px 8px', borderRadius: 6, border: filterStatus === 'all' ? '1px solid var(--brand)' : '1px solid var(--border)', background: filterStatus === 'all' ? 'rgba(25,118,210,0.08)' : 'transparent', cursor: 'pointer', fontSize: 10, color: filterStatus === 'all' ? 'var(--brand)' : 'var(--text3)', fontFamily: 'inherit' }}>
            All ({filtered.length})
          </button>
          {STATUSES.map(s => statusCounts[s.key] > 0 && (
            <button key={s.key} onClick={() => setFilterStatus(filterStatus === s.key ? 'all' : s.key)}
              style={{ padding: '4px 8px', borderRadius: 6, border: filterStatus === s.key ? `1px solid ${s.color}` : '1px solid var(--border)', background: filterStatus === s.key ? `${s.color}08` : 'transparent', cursor: 'pointer', fontSize: 10, color: filterStatus === s.key ? s.color : 'var(--text3)', fontFamily: 'inherit' }}>
              <s.Icon size={12} aria-hidden="true" fill={s.Icon === Circle ? s.color : 'none'} style={{ color: s.color, verticalAlign: '-2px', flexShrink: 0 }} /> {statusCounts[s.key]}
            </button>
          ))}
        </div>
      </div>

      {/* New Item Form */}
      {showNew && (
        <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' }}>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }}>New Roadmap Initiative</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 10 }}>
            <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Initiative name..."
              style={{ gridColumn: '1 / -1', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 14, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            <textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Description..."
              rows={2} style={{ gridColumn: '1 / -1', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box', resize: 'none' }} />
            <select value={quarter} onChange={e => setQuarter(e.target.value)}
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
              {QUARTERS.map(q => <option key={q} value={q}>{q} {year}</option>)}
            </select>
            <select value={priority} onChange={e => setPriority(e.target.value)}
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>
          <button onClick={addItem} disabled={!title.trim()}
            style={{ width: '100%', padding: '10px', borderRadius: 10, border: 'none', background: title.trim() ? 'var(--brand)' : 'var(--bg3)', color: title.trim() ? '#fff' : 'var(--text3)', cursor: title.trim() ? 'pointer' : 'default', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
            Add to Roadmap
          </button>
        </div>
      )}

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 8 }}>
        {STATUSES.map(s => (
          <div key={s.key} style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '10px 14px', borderTop: `3px solid ${s.color}` }}>
            <div style={{ fontSize: 18, fontWeight: 800, color: s.color }}>{statusCounts[s.key] || 0}</div>
            <div style={{ fontSize: 10, color: 'var(--text3)', fontWeight: 600 }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Timeline View */}
      {viewMode === 'timeline' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
          {QUARTERS.map(q => {
            const items = byQuarter[q] || [];
            const now = new Date();
            const currentQ = `Q${Math.ceil((now.getMonth() + 1) / 3)}`;
            const isCurrent = q === currentQ && viewYear === now.getFullYear();
            return (
              <div key={q} style={{ background: 'var(--bg2)', border: isCurrent ? '1px solid var(--brand)' : '1px solid var(--border)', borderRadius: 12, padding: '14px', minHeight: 200 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontSize: 14, fontWeight: 800, color: isCurrent ? 'var(--brand)' : 'var(--text)' }}>{q}</span>
                    {isCurrent && <span style={{ fontSize: 8, fontWeight: 700, padding: '2px 6px', borderRadius: 4, background: 'rgba(25,118,210,0.1)', color: 'var(--brand)' }}>NOW</span>}
                  </div>
                  <span style={{ fontSize: 10, color: 'var(--text3)' }}>{items.length}</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {items.length === 0 && <p style={{ fontSize: 11, color: 'var(--text3)', textAlign: 'center', margin: 0 }}>No items</p>}
                  {items.map(item => {
                    const st = STATUSES.find(s => s.key === item.status) || STATUSES[0];
                    return (
                      <div key={item.id} style={{ padding: '8px 10px', background: 'var(--bg3)', borderRadius: 8, borderLeft: `3px solid ${st.color}` }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 3 }}>
                          <st.Icon size={12} aria-hidden="true" fill={st.Icon === Circle ? st.color : 'none'} style={{ color: st.color, flexShrink: 0 }} />
                          <span style={{ flex: 1, fontSize: 12, fontWeight: 700, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.title}</span>
                          <button onClick={() => deleteItem(item.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}
                            onMouseEnter={e => e.currentTarget.style.color = '#C62828'}
                            onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                            <Trash2 size={9} />
                          </button>
                        </div>
                        {item.description && <p style={{ fontSize: 10, color: 'var(--text3)', margin: '0 0 4px', lineHeight: 1.3 }}>{item.description.substring(0, 60)}{item.description.length > 60 ? '...' : ''}</p>}
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                          <span style={{ fontSize: 8, fontWeight: 700, padding: '1px 5px', borderRadius: 3, background: `${priorityColors[item.priority]}12`, color: priorityColors[item.priority] }}>{item.priority}</span>
                          <select value={item.status} onChange={e => updateStatus(item.id, e.target.value)}
                            style={{ background: 'transparent', border: 'none', fontSize: 9, color: st.color, fontWeight: 700, cursor: 'pointer', padding: 0, fontFamily: 'inherit', outline: 'none' }}>
                            {STATUSES.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
                          </select>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Board View */}
      {viewMode === 'board' && (
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${STATUSES.length}, 1fr)`, gap: 8, overflowX: 'auto' }}>
          {STATUSES.map(s => {
            const items = filtered.filter(i => i.status === s.key);
            return (
              <div key={s.key} style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 12, minWidth: 160 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10, paddingBottom: 8, borderBottom: `2px solid ${s.color}` }}>
                  <s.Icon size={14} aria-hidden="true" fill={s.Icon === Circle ? s.color : 'none'} style={{ color: s.color, flexShrink: 0 }} />
                  <span style={{ fontSize: 12, fontWeight: 700, color: s.color }}>{s.label}</span>
                  <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', marginLeft: 'auto' }}>{items.length}</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {items.map(item => (
                    <div key={item.id} style={{ padding: '8px', background: 'var(--bg3)', borderRadius: 8, border: '1px solid var(--border)' }}>
                      <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)', display: 'block', marginBottom: 3 }}>{item.title}</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <span style={{ fontSize: 8, fontWeight: 700, padding: '1px 5px', borderRadius: 3, background: `${priorityColors[item.priority]}12`, color: priorityColors[item.priority] }}>{item.priority}</span>
                        <span style={{ fontSize: 9, color: 'var(--text3)' }}>{item.quarter}</span>
                        <span style={{ flex: 1 }} />
                        <button onClick={() => deleteItem(item.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}
                          onMouseEnter={e => e.currentTarget.style.color = '#C62828'}
                          onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                          <Trash2 size={9} />
                        </button>
                      </div>
                    </div>
                  ))}
                  {items.length === 0 && <p style={{ fontSize: 10, color: 'var(--text3)', textAlign: 'center' }}>Empty</p>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* From API projects */}
      {projects.length > 0 && (
        <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' }}>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Target size={14} style={{ color: 'var(--brand)' }} /> Active Projects Progress
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {projects.slice(0, 8).map((p, i) => {
              const pt = tasks.filter(t => t.project === p.id);
              const done = pt.filter(t => t.status === 'done' || t.status === 'completed').length;
              const progress = pt.length > 0 ? Math.round((done / pt.length) * 100) : 0;
              return (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)', flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name || p.title}</span>
                  <div style={{ width: 120, height: 6, background: 'var(--bg3)', borderRadius: 3, overflow: 'hidden', flexShrink: 0 }}>
                    <div style={{ height: '100%', width: `${progress}%`, background: progress >= 70 ? '#1565C0' : progress >= 40 ? '#1976D2' : 'var(--brand)', borderRadius: 3, transition: 'width 0.3s' }} />
                  </div>
                  <span style={{ fontSize: 12, fontWeight: 700, color: progress >= 70 ? '#1565C0' : 'var(--text3)', width: 36, textAlign: 'right' }}>{progress}%</span>
                  <span style={{ fontSize: 10, color: 'var(--text3)' }}>{done}/{pt.length}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
