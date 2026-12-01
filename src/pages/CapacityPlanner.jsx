import { useState, useMemo } from 'react';
import {
  BarChart3, Plus, Trash2, Search, Users, Calendar,
  AlertTriangle, CheckCircle, TrendingUp, Clock, Percent
} from 'lucide-react';

const LS_KEY = 'rtm-capacity';
const DEPARTMENTS = ['Engineering','Product','Design','Marketing','Sales','Support','Operations'];
const SKILLS = ['React','Python','DevOps','Design','QA','Data','iOS','Android','Backend','Frontend','ML/AI','Security'];

const load = () => {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) || 'null') || {
      members: [
        { id: 1, name: 'Sarah Chen', department: 'Engineering', role: 'Engineering Manager', hoursPerWeek: 40, skills: ['React','Frontend','Leadership'], allocations: [
          { project: 'RTM Platform', hours: 20, start: '2026-12-01', end: '2027-01-31' },
          { project: 'Mobile App', hours: 12, start: '2026-12-01', end: '2027-02-28' },
        ]},
        { id: 2, name: 'Marcus Johnson', department: 'Engineering', role: 'Senior Developer', hoursPerWeek: 40, skills: ['Backend','Python','DevOps'], allocations: [
          { project: 'API v3', hours: 30, start: '2026-12-01', end: '2027-01-15' },
          { project: 'RTM Platform', hours: 8, start: '2026-12-01', end: '2026-12-31' },
        ]},
        { id: 3, name: 'Aiko Tanaka', department: 'Design', role: 'Product Designer', hoursPerWeek: 40, skills: ['Design','Frontend','React'], allocations: [
          { project: 'RTM Platform', hours: 24, start: '2026-12-01', end: '2027-03-31' },
          { project: 'Brand Refresh', hours: 10, start: '2026-12-15', end: '2027-01-31' },
        ]},
        { id: 4, name: 'Priya Patel', department: 'Product', role: 'Product Manager', hoursPerWeek: 40, skills: ['Data','ML/AI'], allocations: [
          { project: 'RTM Platform', hours: 16, start: '2026-12-01', end: '2027-06-30' },
          { project: 'Customer Research', hours: 12, start: '2026-12-01', end: '2027-01-31' },
        ]},
        { id: 5, name: 'Lars Eriksson', department: 'Engineering', role: 'DevOps Engineer', hoursPerWeek: 40, skills: ['DevOps','Backend','Security'], allocations: [
          { project: 'Infrastructure', hours: 25, start: '2026-12-01', end: '2027-12-31' },
          { project: 'API v3', hours: 10, start: '2026-12-01', end: '2027-01-15' },
        ]},
      ],
      nextId: 6,
    };
  } catch { return { members: [], nextId: 1 }; }
};
const save = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

function getAllocatedHours(member) {
  return member.allocations.reduce((s, a) => s + a.hours, 0);
}

function getUtilization(member) {
  if (!member.hoursPerWeek) return 0;
  return Math.round((getAllocatedHours(member) / member.hoursPerWeek) * 100);
}

function getUtilColor(pct) {
  if (pct > 100) return '#ef4444';
  if (pct > 85) return '#f59e0b';
  if (pct > 50) return '#10b981';
  return '#3b82f6';
}

export default function CapacityPlanner() {
  const [data, setData] = useState(load);
  const [tab, setTab] = useState('team');
  const [showAdd, setShowAdd] = useState(false);
  const [search, setSearch] = useState('');
  const [filterDept, setFilterDept] = useState('all');
  const [expanded, setExpanded] = useState(null);
  const [form, setForm] = useState({ name:'', department:'Engineering', role:'', hoursPerWeek: 40, skills:'' });
  const [allocForm, setAllocForm] = useState({ project:'', hours:'', start:'', end:'' });
  const [addingAllocTo, setAddingAllocTo] = useState(null);

  const persist = (next) => { setData(next); save(next); };

  const stats = useMemo(() => {
    const totalCapacity = data.members.reduce((s, m) => s + m.hoursPerWeek, 0);
    const totalAllocated = data.members.reduce((s, m) => s + getAllocatedHours(m), 0);
    const avgUtil = data.members.length ? Math.round(data.members.reduce((s, m) => s + getUtilization(m), 0) / data.members.length) : 0;
    const overloaded = data.members.filter(m => getUtilization(m) > 100).length;
    const available = data.members.filter(m => getUtilization(m) < 70).length;
    return { totalCapacity, totalAllocated, avgUtil, overloaded, available };
  }, [data.members]);

  const filtered = useMemo(() => {
    let r = data.members;
    if (filterDept !== 'all') r = r.filter(m => m.department === filterDept);
    if (search) {
      const s = search.toLowerCase();
      r = r.filter(m => m.name.toLowerCase().includes(s) || m.role.toLowerCase().includes(s) || m.skills.some(sk => sk.toLowerCase().includes(s)));
    }
    return r.sort((a, b) => getUtilization(b) - getUtilization(a));
  }, [data.members, filterDept, search]);

  const projects = useMemo(() => {
    const pMap = {};
    data.members.forEach(m => {
      m.allocations.forEach(a => {
        if (!pMap[a.project]) pMap[a.project] = { name: a.project, totalHours: 0, members: 0 };
        pMap[a.project].totalHours += a.hours;
        pMap[a.project].members += 1;
      });
    });
    return Object.values(pMap).sort((a, b) => b.totalHours - a.totalHours);
  }, [data.members]);

  const skillDemand = useMemo(() => {
    const sMap = {};
    data.members.forEach(m => {
      m.skills.forEach(sk => {
        if (!sMap[sk]) sMap[sk] = { skill: sk, people: 0, totalHours: 0, avgUtil: 0 };
        sMap[sk].people += 1;
        sMap[sk].totalHours += getAllocatedHours(m);
        sMap[sk].avgUtil += getUtilization(m);
      });
    });
    Object.values(sMap).forEach(s => { s.avgUtil = Math.round(s.avgUtil / s.people); });
    return Object.values(sMap).sort((a, b) => b.avgUtil - a.avgUtil);
  }, [data.members]);

  const addMember = () => {
    if (!form.name.trim()) return;
    const member = { id: data.nextId, name: form.name.trim(), department: form.department, role: form.role.trim(), hoursPerWeek: parseInt(form.hoursPerWeek) || 40, skills: form.skills.split(',').map(s => s.trim()).filter(Boolean), allocations: [] };
    persist({ ...data, members: [...data.members, member], nextId: data.nextId + 1 });
    setForm({ name:'', department:'Engineering', role:'', hoursPerWeek: 40, skills:'' });
    setShowAdd(false);
  };

  const deleteMember = (id) => { persist({ ...data, members: data.members.filter(m => m.id !== id) }); if (expanded === id) setExpanded(null); };

  const addAllocation = (memberId) => {
    if (!allocForm.project.trim()) return;
    const alloc = { project: allocForm.project.trim(), hours: parseInt(allocForm.hours) || 0, start: allocForm.start, end: allocForm.end };
    persist({ ...data, members: data.members.map(m => m.id === memberId ? { ...m, allocations: [...m.allocations, alloc] } : m) });
    setAllocForm({ project:'', hours:'', start:'', end:'' });
    setAddingAllocTo(null);
  };

  const removeAllocation = (memberId, idx) => {
    persist({ ...data, members: data.members.map(m => m.id === memberId ? { ...m, allocations: m.allocations.filter((_, i) => i !== idx) } : m) });
  };

  const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
  const pillStyle = (c) => ({ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: `${c}14`, color: c });
  const inputStyle = { background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box', width: '100%' };

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <BarChart3 size={22} style={{ color: '#8b5cf6' }} /> Capacity Planner
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>{data.members.length} members &middot; {stats.avgUtil}% avg utilization</p>
        </div>
        <button onClick={() => { setShowAdd(!showAdd); setTab('team'); }}
          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', borderRadius: 10, border: 'none', background: showAdd ? 'var(--bg3)' : 'var(--brand)', color: showAdd ? 'var(--text3)' : '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
          {showAdd ? 'Cancel' : <><Plus size={14} /> Add Member</>}
        </button>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 8 }}>
        {[
          { label: 'Total Capacity', value: `${stats.totalCapacity}h/wk`, color: '#3b82f6', icon: <Clock size={14} /> },
          { label: 'Allocated', value: `${stats.totalAllocated}h/wk`, color: '#8b5cf6', icon: <BarChart3 size={14} /> },
          { label: 'Avg Utilization', value: `${stats.avgUtil}%`, color: getUtilColor(stats.avgUtil), icon: <Percent size={14} /> },
          { label: 'Overloaded', value: stats.overloaded, color: '#ef4444', icon: <AlertTriangle size={14} /> },
          { label: 'Available', value: stats.available, color: '#10b981', icon: <CheckCircle size={14} /> },
        ].map(s => (
          <div key={s.label} style={{ ...cardBase, padding: '10px 14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 4 }}>
              <span style={{ color: s.color }}>{s.icon}</span>
              <span style={{ fontSize: 9, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase' }}>{s.label}</span>
            </div>
            <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--text)' }}>{s.value}</div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 6 }}>
        {[{ key: 'team', label: 'Team' }, { key: 'projects', label: 'By Project' }, { key: 'skills', label: 'Skill Demand' }].map(t => (
          <button key={t.key} onClick={() => setTab(t.key)}
            style={{ padding: '6px 14px', borderRadius: 8, border: 'none', background: tab === t.key ? 'var(--brand)' : 'var(--bg2)', color: tab === t.key ? '#fff' : 'var(--text3)', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'team' && (
        <>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ position: 'relative', flex: '1 1 200px' }}>
              <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search..." style={{ ...inputStyle, paddingLeft: 30 }} />
            </div>
            <select value={filterDept} onChange={e => setFilterDept(e.target.value)} style={{ ...inputStyle, width: 'auto', fontSize: 12 }}>
              <option value="all">All Departments</option>
              {DEPARTMENTS.map(d => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>

          {showAdd && (
            <div style={cardBase}>
              <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }}>Add Team Member</h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8 }}>
                <input value={form.name} onChange={e => setForm({...form,name:e.target.value})} placeholder="Name..." style={inputStyle} />
                <input value={form.role} onChange={e => setForm({...form,role:e.target.value})} placeholder="Role..." style={inputStyle} />
                <select value={form.department} onChange={e => setForm({...form,department:e.target.value})} style={{ ...inputStyle, fontSize: 12 }}>
                  {DEPARTMENTS.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
                <input type="number" value={form.hoursPerWeek} onChange={e => setForm({...form,hoursPerWeek:e.target.value})} placeholder="Hours/week..." style={inputStyle} />
                <input value={form.skills} onChange={e => setForm({...form,skills:e.target.value})} placeholder="Skills (comma separated)..." style={inputStyle} />
              </div>
              <button onClick={addMember} disabled={!form.name.trim()}
                style={{ width: '100%', marginTop: 12, padding: '10px', borderRadius: 10, border: 'none', background: form.name.trim() ? 'var(--brand)' : 'var(--bg3)', color: form.name.trim() ? '#fff' : 'var(--text3)', cursor: form.name.trim() ? 'pointer' : 'default', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
                Add Member
              </button>
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {filtered.map(m => {
              const util = getUtilization(m);
              const utilColor = getUtilColor(util);
              const allocated = getAllocatedHours(m);
              const free = Math.max(0, m.hoursPerWeek - allocated);
              const isExp = expanded === m.id;
              return (
                <div key={m.id} style={cardBase}>
                  <div style={{ display: 'flex', gap: 12, alignItems: 'center', cursor: 'pointer' }} onClick={() => setExpanded(isExp ? null : m.id)}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{m.name}</span>
                        <span style={pillStyle('#6b7280')}>{m.department}</span>
                        {util > 100 && <span style={pillStyle('#ef4444')}>OVERLOADED</span>}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 2 }}>{m.role} &middot; {m.allocations.length} projects</div>
                    </div>
                    <div style={{ textAlign: 'right', flexShrink: 0, minWidth: 100 }}>
                      <div style={{ fontSize: 18, fontWeight: 800, color: utilColor }}>{util}%</div>
                      <div style={{ fontSize: 10, color: 'var(--text3)' }}>{allocated}h / {m.hoursPerWeek}h</div>
                    </div>
                    <button onClick={e => { e.stopPropagation(); deleteMember(m.id); }}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex', flexShrink: 0 }}
                      onMouseEnter={e => e.currentTarget.style.color = '#ef4444'}
                      onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                      <Trash2 size={12} />
                    </button>
                  </div>

                  {/* Utilization bar */}
                  <div style={{ marginTop: 8, height: 6, background: 'var(--bg3)', borderRadius: 4, overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${Math.min(util, 100)}%`, background: utilColor, borderRadius: 4, transition: 'width 0.3s' }} />
                  </div>

                  {isExp && (
                    <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
                      {m.skills.length > 0 && (
                        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 8 }}>
                          {m.skills.map((sk, i) => <span key={i} style={pillStyle('#06b6d4')}>{sk}</span>)}
                        </div>
                      )}

                      {m.allocations.map((a, i) => {
                        const pct = m.hoursPerWeek > 0 ? Math.round((a.hours / m.hoursPerWeek) * 100) : 0;
                        return (
                          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px', background: 'var(--bg3)', borderRadius: 6, marginBottom: 4, fontSize: 12 }}>
                            <span style={{ fontWeight: 600, color: 'var(--text)', flex: 1 }}>{a.project}</span>
                            <span style={{ fontWeight: 700, color: 'var(--brand)', fontFamily: 'monospace', fontSize: 11 }}>{a.hours}h/wk ({pct}%)</span>
                            {a.start && <span style={{ fontSize: 9, color: 'var(--text3)' }}>{a.start} → {a.end}</span>}
                            <button onClick={() => removeAllocation(m.id, i)}
                              style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}>
                              <Trash2 size={10} />
                            </button>
                          </div>
                        );
                      })}

                      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 10px', marginTop: 4, background: free > 0 ? '#10b98110' : '#ef444410', borderRadius: 6, fontSize: 11 }}>
                        <span style={{ fontWeight: 700, color: free > 0 ? '#10b981' : '#ef4444' }}>{free > 0 ? 'Available' : 'Over capacity'}</span>
                        <span style={{ fontWeight: 800, color: free > 0 ? '#10b981' : '#ef4444' }}>{free > 0 ? `${free}h/wk free` : `${Math.abs(free)}h/wk over`}</span>
                      </div>

                      {addingAllocTo === m.id ? (
                        <div style={{ display: 'flex', gap: 4, marginTop: 6, flexWrap: 'wrap' }}>
                          <input value={allocForm.project} onChange={e => setAllocForm({...allocForm,project:e.target.value})} placeholder="Project..." style={{ ...inputStyle, flex: '1 1 120px', fontSize: 11 }} />
                          <input type="number" value={allocForm.hours} onChange={e => setAllocForm({...allocForm,hours:e.target.value})} placeholder="h/wk" style={{ ...inputStyle, width: 60, fontSize: 11 }} />
                          <input type="date" value={allocForm.start} onChange={e => setAllocForm({...allocForm,start:e.target.value})} style={{ ...inputStyle, width: 'auto', fontSize: 11 }} />
                          <input type="date" value={allocForm.end} onChange={e => setAllocForm({...allocForm,end:e.target.value})} style={{ ...inputStyle, width: 'auto', fontSize: 11 }} />
                          <button onClick={() => addAllocation(m.id)} style={{ padding: '6px 10px', borderRadius: 6, border: 'none', background: 'var(--brand)', color: '#fff', fontSize: 10, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>Add</button>
                          <button onClick={() => setAddingAllocTo(null)} style={{ padding: '6px 8px', borderRadius: 6, border: 'none', background: 'var(--bg3)', color: 'var(--text3)', fontSize: 10, cursor: 'pointer', fontFamily: 'inherit' }}>X</button>
                        </div>
                      ) : (
                        <button onClick={() => setAddingAllocTo(m.id)}
                          style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 6, padding: '4px 10px', borderRadius: 6, border: '1px dashed var(--border)', background: 'none', color: 'var(--text3)', fontSize: 10, cursor: 'pointer', fontFamily: 'inherit' }}>
                          <Plus size={10} /> Add allocation
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      {tab === 'projects' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {projects.map(p => (
            <div key={p.name} style={cardBase}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{p.name}</div>
                  <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>
                    <span style={pillStyle('#3b82f6')}>{p.members} member{p.members !== 1 ? 's' : ''}</span>
                    <span style={pillStyle('#8b5cf6')}>{p.totalHours}h/wk total</span>
                  </div>
                </div>
              </div>
              <div style={{ marginTop: 8, display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                {data.members.filter(m => m.allocations.some(a => a.project === p.name)).map(m => {
                  const alloc = m.allocations.find(a => a.project === p.name);
                  return (
                    <div key={m.id} style={{ padding: '4px 10px', background: 'var(--bg3)', borderRadius: 6, fontSize: 11, color: 'var(--text2)' }}>
                      {m.name} <span style={{ fontWeight: 700, color: 'var(--brand)' }}>{alloc.hours}h/wk</span>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
          {projects.length === 0 && <div style={{ textAlign: 'center', padding: 40, color: 'var(--text3)', fontSize: 13 }}>No project allocations yet.</div>}
        </div>
      )}

      {tab === 'skills' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {skillDemand.map(s => (
            <div key={s.skill} style={{ ...cardBase, padding: '12px 16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{s.skill}</span>
                  <span style={pillStyle('#6b7280')}>{s.people} people</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 12, fontWeight: 800, color: getUtilColor(s.avgUtil) }}>{s.avgUtil}% avg util</span>
                  {s.avgUtil > 90 && <span style={pillStyle('#ef4444')}>HIGH DEMAND</span>}
                </div>
              </div>
              <div style={{ marginTop: 6, height: 4, background: 'var(--bg3)', borderRadius: 4, overflow: 'hidden' }}>
                <div style={{ height: '100%', width: `${Math.min(s.avgUtil, 100)}%`, background: getUtilColor(s.avgUtil), borderRadius: 4 }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
