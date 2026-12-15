import { useState, useMemo } from 'react';
import {
  ShieldCheck, Plus, Trash2, Search, Clock, AlertTriangle,
  CheckCircle, TrendingUp, TrendingDown, Star, StarOff, Eye
} from 'lucide-react';

const LS_KEY = 'rtm-sla';
const SLA_TYPES = ['Uptime','Response Time','Resolution Time','Throughput','Error Rate','Availability'];
const STATUSES = ['Healthy','Warning','Breached','Paused'];
const STATUS_COLORS = { Healthy:'#10b981', Warning:'#f59e0b', Breached:'#ef4444', Paused:'#6b7280' };
const PRIORITIES = ['Critical','High','Medium','Low'];
const PRIORITY_COLORS = { Critical:'#ef4444', High:'#f59e0b', Medium:'#3b82f6', Low:'#6b7280' };

const load = () => {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) || 'null') || {
      slas: [
        { id: 1, name: 'Platform Uptime', type: 'Uptime', target: 99.95, current: 99.98, unit: '%', priority: 'Critical', status: 'Healthy', client: 'All Clients', description: 'Monthly platform availability target. Measured by external monitoring.', history: [99.98, 99.97, 99.99, 99.95, 99.99, 99.98], starred: true },
        { id: 2, name: 'API Response Time (p95)', type: 'Response Time', target: 200, current: 145, unit: 'ms', priority: 'High', status: 'Healthy', client: 'Enterprise Tier', description: 'API calls must respond within 200ms at the 95th percentile.', history: [145, 160, 155, 180, 142, 150], starred: false },
        { id: 3, name: 'Support First Response', type: 'Response Time', target: 60, current: 45, unit: 'min', priority: 'High', status: 'Healthy', client: 'All Clients', description: 'First response to support tickets within 60 minutes during business hours.', history: [45, 50, 55, 42, 48, 52], starred: false },
        { id: 4, name: 'Critical Bug Resolution', type: 'Resolution Time', target: 4, current: 3.2, unit: 'hours', priority: 'Critical', status: 'Healthy', client: 'Enterprise Tier', description: 'Critical severity bugs must be resolved within 4 hours.', history: [3.2, 2.8, 5.1, 3.5, 2.9, 3.0], starred: false },
        { id: 5, name: 'Error Rate', type: 'Error Rate', target: 0.1, current: 0.08, unit: '%', priority: 'Medium', status: 'Healthy', client: 'All Clients', description: 'Server-side error rate must remain below 0.1%.', history: [0.08, 0.09, 0.12, 0.07, 0.06, 0.08], starred: false },
        { id: 6, name: 'Data Export Delivery', type: 'Throughput', target: 24, current: 28, unit: 'hours', priority: 'Medium', status: 'Warning', client: 'Enterprise Tier', description: 'Bulk data exports completed within 24 hours. Currently exceeding target.', history: [28, 22, 20, 30, 25, 18], starred: false },
      ],
      incidents: [
        { id: 1, slaId: 4, date: '2026-11-15', duration: '5.1 hours', note: 'Auth service outage caused critical bug resolution SLA breach.' },
        { id: 2, slaId: 5, date: '2026-11-10', duration: '45 min', note: 'Error rate spike to 0.12% during deployment. Auto-rolled back.' },
      ],
      nextId: 7,
    };
  } catch { return { slas: [], incidents: [], nextId: 1 }; }
};
const save = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

function getCompliancePct(sla) {
  if (sla.type === 'Uptime' || sla.type === 'Availability') return sla.current >= sla.target ? 100 : Math.round((sla.current / sla.target) * 100);
  if (sla.type === 'Error Rate') return sla.current <= sla.target ? 100 : Math.max(0, Math.round(((2 * sla.target - sla.current) / sla.target) * 100));
  return sla.current <= sla.target ? 100 : Math.max(0, Math.round(((2 * sla.target - sla.current) / sla.target) * 100));
}

function isMet(sla) {
  if (['Uptime','Availability','Throughput'].includes(sla.type)) {
    if (sla.type === 'Throughput') return sla.current <= sla.target;
    return sla.current >= sla.target;
  }
  return sla.current <= sla.target;
}

export default function SLAMonitor() {
  const [data, setData] = useState(load);
  const [tab, setTab] = useState('dashboard');
  const [showAdd, setShowAdd] = useState(false);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [expanded, setExpanded] = useState(null);
  const [form, setForm] = useState({ name:'', type:'Uptime', target:'', unit:'%', priority:'Medium', client:'', description:'' });

  const persist = (next) => { setData(next); save(next); };

  const stats = useMemo(() => {
    const met = data.slas.filter(s => s.status !== 'Paused' && isMet(s)).length;
    const active = data.slas.filter(s => s.status !== 'Paused').length;
    const breached = data.slas.filter(s => s.status === 'Breached').length;
    const warnings = data.slas.filter(s => s.status === 'Warning').length;
    const compliance = active > 0 ? Math.round((met / active) * 100) : 100;
    return { met, active, breached, warnings, compliance };
  }, [data.slas]);

  const filtered = useMemo(() => {
    let r = data.slas;
    if (filterStatus !== 'all') r = r.filter(s => s.status === filterStatus);
    if (search) {
      const s = search.toLowerCase();
      r = r.filter(sl => sl.name.toLowerCase().includes(s) || sl.client.toLowerCase().includes(s));
    }
    return r.sort((a, b) => (b.starred ? 1 : 0) - (a.starred ? 1 : 0) || PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority));
  }, [data.slas, filterStatus, search]);

  const addSLA = () => {
    if (!form.name.trim()) return;
    const sla = { id: data.nextId, name: form.name.trim(), type: form.type, target: parseFloat(form.target) || 0, current: parseFloat(form.target) || 0, unit: form.unit, priority: form.priority, status: 'Healthy', client: form.client.trim() || 'All Clients', description: form.description.trim(), history: [], starred: false };
    persist({ ...data, slas: [...data.slas, sla], nextId: data.nextId + 1 });
    setForm({ name:'', type:'Uptime', target:'', unit:'%', priority:'Medium', client:'', description:'' });
    setShowAdd(false);
  };

  const deleteSLA = (id) => { persist({ ...data, slas: data.slas.filter(s => s.id !== id) }); if (expanded === id) setExpanded(null); };
  const toggleStar = (id) => persist({ ...data, slas: data.slas.map(s => s.id === id ? { ...s, starred: !s.starred } : s) });
  const updateStatus = (id, status) => persist({ ...data, slas: data.slas.map(s => s.id === id ? { ...s, status } : s) });

  const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
  const pillStyle = (c) => ({ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: `${c}14`, color: c });
  const inputStyle = { background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box', width: '100%' };

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <ShieldCheck size={22} style={{ color: 'var(--brand)' }} /> Response Times
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>{data.slas.length} response targets &middot; {stats.compliance}% met on time</p>
        </div>
        <button onClick={() => setShowAdd(!showAdd)}
          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', borderRadius: 10, border: 'none', background: showAdd ? 'var(--bg3)' : 'var(--brand)', color: showAdd ? 'var(--text3)' : '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
          {showAdd ? 'Cancel' : <><Plus size={14} /> Add SLA</>}
        </button>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 8 }}>
        {[
          { label: 'Compliance', value: `${stats.compliance}%`, color: stats.compliance >= 95 ? '#10b981' : stats.compliance >= 80 ? '#f59e0b' : '#ef4444', icon: <ShieldCheck size={14} /> },
          { label: 'SLAs Met', value: `${stats.met}/${stats.active}`, color: '#10b981', icon: <CheckCircle size={14} /> },
          { label: 'Warnings', value: stats.warnings, color: '#f59e0b', icon: <AlertTriangle size={14} /> },
          { label: 'Breached', value: stats.breached, color: '#ef4444', icon: <TrendingDown size={14} /> },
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
        {[{ key: 'dashboard', label: 'Dashboard' }, { key: 'incidents', label: 'Incidents' }].map(t => (
          <button key={t.key} onClick={() => setTab(t.key)}
            style={{ padding: '6px 14px', borderRadius: 8, border: 'none', background: tab === t.key ? 'var(--brand)' : 'var(--bg2)', color: tab === t.key ? '#fff' : 'var(--text3)', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'dashboard' && (
        <>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ position: 'relative', flex: '1 1 200px' }}>
              <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search SLAs..." style={{ ...inputStyle, paddingLeft: 30 }} />
            </div>
            <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} style={{ ...inputStyle, width: 'auto', fontSize: 12 }}>
              <option value="all">All Statuses</option>
              {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>

          {showAdd && (
            <div style={cardBase}>
              <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }}>New SLA</h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8 }}>
                <input value={form.name} onChange={e => setForm({...form,name:e.target.value})} placeholder="SLA name..." style={inputStyle} />
                <select value={form.type} onChange={e => setForm({...form,type:e.target.value})} style={{ ...inputStyle, fontSize: 12 }}>
                  {SLA_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
                <div style={{ display: 'flex', gap: 4 }}>
                  <input type="number" value={form.target} onChange={e => setForm({...form,target:e.target.value})} placeholder="Target..." style={{ ...inputStyle, flex: 1 }} />
                  <input value={form.unit} onChange={e => setForm({...form,unit:e.target.value})} placeholder="Unit" style={{ ...inputStyle, width: 60, fontSize: 12 }} />
                </div>
                <select value={form.priority} onChange={e => setForm({...form,priority:e.target.value})} style={{ ...inputStyle, fontSize: 12 }}>
                  {PRIORITIES.map(p => <option key={p} value={p}>{p}</option>)}
                </select>
                <input value={form.client} onChange={e => setForm({...form,client:e.target.value})} placeholder="Client scope..." style={inputStyle} />
              </div>
              <textarea value={form.description} onChange={e => setForm({...form,description:e.target.value})} placeholder="Description..." rows={2} style={{ ...inputStyle, marginTop: 8, resize: 'none' }} />
              <button onClick={addSLA} disabled={!form.name.trim()}
                style={{ width: '100%', marginTop: 12, padding: '10px', borderRadius: 10, border: 'none', background: form.name.trim() ? 'var(--brand)' : 'var(--bg3)', color: form.name.trim() ? '#fff' : 'var(--text3)', cursor: form.name.trim() ? 'pointer' : 'default', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
                Add SLA
              </button>
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {filtered.map(sla => {
              const sc = STATUS_COLORS[sla.status];
              const pc = PRIORITY_COLORS[sla.priority];
              const met = isMet(sla);
              const compliance = getCompliancePct(sla);
              const isExp = expanded === sla.id;
              const trend = sla.history.length >= 2 ? sla.history[sla.history.length - 1] - sla.history[sla.history.length - 2] : 0;
              return (
                <div key={sla.id} style={{ ...cardBase, borderLeft: `4px solid ${sc}` }}>
                  <div style={{ display: 'flex', gap: 12, alignItems: 'center', cursor: 'pointer' }} onClick={() => setExpanded(isExp ? null : sla.id)}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{sla.name}</span>
                        {sla.starred && <Star size={10} fill="#f59e0b" stroke="#f59e0b" />}
                      </div>
                      <div style={{ display: 'flex', gap: 4, marginTop: 4, flexWrap: 'wrap' }}>
                        <span style={pillStyle(sc)}>{sla.status}</span>
                        <span style={pillStyle(pc)}>{sla.priority}</span>
                        <span style={pillStyle('#6b7280')}>{sla.type}</span>
                        <span style={pillStyle('#2196F3')}>{sla.client}</span>
                      </div>
                    </div>
                    <div style={{ textAlign: 'right', flexShrink: 0, minWidth: 120 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4, justifyContent: 'flex-end' }}>
                        <span style={{ fontSize: 20, fontWeight: 800, color: met ? '#10b981' : '#ef4444' }}>{sla.current}</span>
                        <span style={{ fontSize: 11, color: 'var(--text3)' }}>{sla.unit}</span>
                        {trend !== 0 && (trend > 0 ? <TrendingUp size={12} style={{ color: '#10b981' }} /> : <TrendingDown size={12} style={{ color: '#ef4444' }} />)}
                      </div>
                      <div style={{ fontSize: 10, color: 'var(--text3)' }}>target: {sla.target}{sla.unit}</div>
                    </div>
                    <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                      <button onClick={e => { e.stopPropagation(); toggleStar(sla.id); }} style={{ background: 'none', border: 'none', cursor: 'pointer', color: sla.starred ? '#f59e0b' : 'var(--text3)', padding: 0, display: 'flex' }}>
                        {sla.starred ? <Star size={12} fill="#f59e0b" /> : <StarOff size={12} />}
                      </button>
                      <button onClick={e => { e.stopPropagation(); deleteSLA(sla.id); }} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}
                        onMouseEnter={e => e.currentTarget.style.color = '#ef4444'}
                        onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}><Trash2 size={12} /></button>
                    </div>
                  </div>

                  {/* Compliance bar */}
                  <div style={{ marginTop: 8, height: 4, background: 'var(--bg3)', borderRadius: 4, overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${compliance}%`, background: met ? '#10b981' : '#ef4444', borderRadius: 4, transition: 'width 0.3s' }} />
                  </div>

                  {isExp && (
                    <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
                      {sla.description && <p style={{ fontSize: 12, color: 'var(--text2)', margin: '0 0 10px', lineHeight: 1.5 }}>{sla.description}</p>}
                      <div style={{ display: 'flex', gap: 4, marginBottom: 10, flexWrap: 'wrap' }}>
                        {STATUSES.map(s => (
                          <button key={s} onClick={() => updateStatus(sla.id, s)}
                            style={{ padding: '3px 8px', borderRadius: 6, border: 'none', background: sla.status === s ? sc : 'var(--bg3)', color: sla.status === s ? '#fff' : 'var(--text3)', fontSize: 9, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>{s}</button>
                        ))}
                      </div>
                      {sla.history.length > 0 && (
                        <div>
                          <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', marginBottom: 6, textTransform: 'uppercase' }}>History (last {sla.history.length} periods)</div>
                          <div style={{ display: 'flex', gap: 4, alignItems: 'flex-end', height: 40 }}>
                            {sla.history.map((v, i) => {
                              const max = Math.max(...sla.history, sla.target);
                              const h = max > 0 ? (v / max) * 100 : 50;
                              const metThis = sla.type === 'Error Rate' ? v <= sla.target : (sla.type === 'Response Time' || sla.type === 'Resolution Time' || sla.type === 'Throughput') ? v <= sla.target : v >= sla.target;
                              return (
                                <div key={i} title={`${v}${sla.unit}`} style={{ flex: 1, height: `${h}%`, minHeight: 4, background: metThis ? '#10b981' : '#ef4444', borderRadius: 2, transition: 'height 0.3s' }} />
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      {tab === 'incidents' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {data.incidents.map(inc => {
            const sla = data.slas.find(s => s.id === inc.slaId);
            return (
              <div key={inc.id} style={{ ...cardBase, borderLeft: '4px solid #ef4444' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{sla?.name || 'Unknown SLA'}</div>
                    <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>
                      <span style={pillStyle('#ef4444')}>Breach</span>
                      <span style={pillStyle('#6b7280')}>{inc.duration}</span>
                    </div>
                    <p style={{ fontSize: 12, color: 'var(--text2)', margin: '6px 0 0', lineHeight: 1.5 }}>{inc.note}</p>
                  </div>
                  <span style={{ fontSize: 10, color: 'var(--text3)', flexShrink: 0 }}>{inc.date}</span>
                </div>
              </div>
            );
          })}
          {data.incidents.length === 0 && <div style={{ textAlign: 'center', padding: 40, color: 'var(--text3)', fontSize: 13 }}>No SLA incidents recorded.</div>}
        </div>
      )}
    </div>
  );
}
