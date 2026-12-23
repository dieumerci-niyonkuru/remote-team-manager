import { useState, useMemo } from 'react';
import {
  Building2, Plus, Trash2, Search, Mail, Phone, Globe, Star,
  StarOff, FileText, DollarSign, Calendar, CheckCircle, Clock,
  AlertTriangle, Users, TrendingUp, Eye,
  Handshake, Rocket, LifeBuoy,
} from 'lucide-react';

const LS_KEY = 'rtm-clients';
const STATUSES = ['Active','Prospect','Onboarding','Paused','Churned'];
const STATUS_COLORS = { Active:'#1565C0', Prospect:'#2196F3', Onboarding:'#1976D2', Paused:'#0D47A1', Churned:'#C62828' };
const TIERS = ['Enterprise','Business','Starter','Free Trial','Custom'];
const TIER_COLORS = { Enterprise:'#1976D2', Business:'#2196F3', Starter:'#1565C0', 'Free Trial':'#0D47A1', Custom:'#2196F3' };
const HEALTH_SCORES = [
  { min: 80, label: 'Excellent', color: '#1565C0' },
  { min: 60, label: 'Good', color: '#2196F3' },
  { min: 40, label: 'At Risk', color: '#1976D2' },
  { min: 0, label: 'Critical', color: '#C62828' },
];
const getHealth = (score) => HEALTH_SCORES.find(h => score >= h.min) || HEALTH_SCORES[3];

const load = () => {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) || 'null') || {
      clients: [
        { id: 1, name: 'Acme Corporation', contact: 'John Smith', email: 'john@acme.com', phone: '+1 (555) 100-2000', website: 'acme.com', status: 'Active', tier: 'Enterprise', mrr: 4500, healthScore: 92, notes: 'Key account. Renewed Q4 contract. Expanding to 3 more teams.', projects: 5, startDate: '2024-06-15', lastContact: '2026-11-28', starred: false },
        { id: 2, name: 'TechFlow Inc', contact: 'Lisa Park', email: 'lisa@techflow.io', phone: '+1 (555) 200-3000', website: 'techflow.io', status: 'Active', tier: 'Business', mrr: 1200, healthScore: 78, notes: 'Using mainly project and task features. Interested in API access.', projects: 3, startDate: '2025-01-10', lastContact: '2026-11-25', starred: false },
        { id: 3, name: 'GlobalReach Media', contact: 'Ahmed Hassan', email: 'ahmed@globalreach.co', phone: '+44 20 7946 0958', website: 'globalreach.co', status: 'Prospect', tier: 'Enterprise', mrr: 0, healthScore: 60, notes: 'Demo scheduled for next week. 200+ employee org. High potential.', projects: 0, startDate: '', lastContact: '2026-11-30', starred: true },
        { id: 4, name: 'StartupLab', contact: 'Maya Chen', email: 'maya@startuplab.dev', phone: '+1 (555) 400-5000', website: 'startuplab.dev', status: 'Onboarding', tier: 'Starter', mrr: 299, healthScore: 55, notes: 'Just signed up. Need help with workspace setup and team invites.', projects: 1, startDate: '2026-11-20', lastContact: '2026-11-29', starred: false },
        { id: 5, name: 'DataPrime Analytics', contact: 'Robert Torres', email: 'rtorres@dataprime.com', phone: '+1 (555) 600-7000', website: 'dataprime.com', status: 'Paused', tier: 'Business', mrr: 0, healthScore: 25, notes: 'Paused subscription due to budget cuts. Follow up in Q1 2027.', projects: 2, startDate: '2024-09-01', lastContact: '2026-10-15', starred: false },
      ],
      activities: [
        { id: 1, clientId: 1, type: 'call', note: 'Quarterly review call. Discussed expansion plans.', date: '2026-11-28' },
        { id: 2, clientId: 2, type: 'email', note: 'Sent API documentation and pricing for developer tier.', date: '2026-11-25' },
        { id: 3, clientId: 3, type: 'meeting', note: 'Initial discovery meeting. Very interested in team health features.', date: '2026-11-22' },
        { id: 4, clientId: 4, type: 'onboarding', note: 'Completed workspace setup walkthrough.', date: '2026-11-29' },
      ],
      nextId: 6,
    };
  } catch { return { clients: [], activities: [], nextId: 1 }; }
};
const save = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

const ACTIVITY_TYPES = ['call','email','meeting','onboarding','support','note'];
const ACTIVITY_ICONS = { call: Phone, email: Mail, meeting: Handshake, onboarding: Rocket, support: LifeBuoy, note: FileText };
function ActivityIcon({ type, size = 13 }) {
  const Icon = ACTIVITY_ICONS[type] || FileText;
  return <Icon size={size} aria-hidden="true" style={{ color: '#1565C0', flexShrink: 0, marginTop: 1 }} />;
}

export default function ClientPortal() {
  const [data, setData] = useState(load);
  const [tab, setTab] = useState('clients');
  const [showAdd, setShowAdd] = useState(false);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [expanded, setExpanded] = useState(null);
  const [form, setForm] = useState({ name:'', contact:'', email:'', phone:'', website:'', status:'Prospect', tier:'Starter', mrr:'', notes:'' });
  const [actForm, setActForm] = useState({ type:'call', note:'' });
  const [addingActTo, setAddingActTo] = useState(null);

  const persist = (next) => { setData(next); save(next); };

  const stats = useMemo(() => {
    const totalMRR = data.clients.reduce((s, c) => s + (c.mrr || 0), 0);
    const active = data.clients.filter(c => c.status === 'Active').length;
    const atRisk = data.clients.filter(c => c.healthScore < 40).length;
    const avgHealth = data.clients.length ? Math.round(data.clients.reduce((s, c) => s + c.healthScore, 0) / data.clients.length) : 0;
    return { totalMRR, active, atRisk, avgHealth };
  }, [data.clients]);

  const filtered = useMemo(() => {
    let r = data.clients;
    if (filterStatus !== 'all') r = r.filter(c => c.status === filterStatus);
    if (search) {
      const s = search.toLowerCase();
      r = r.filter(c => c.name.toLowerCase().includes(s) || c.contact.toLowerCase().includes(s) || c.email.toLowerCase().includes(s));
    }
    return r.sort((a, b) => (b.starred ? 1 : 0) - (a.starred ? 1 : 0) || b.mrr - a.mrr);
  }, [data.clients, filterStatus, search]);

  const addClient = () => {
    if (!form.name.trim()) return;
    const client = { ...form, id: data.nextId, mrr: parseFloat(form.mrr) || 0, healthScore: 50, projects: 0, startDate: new Date().toISOString().split('T')[0], lastContact: new Date().toISOString().split('T')[0], starred: false };
    persist({ ...data, clients: [...data.clients, client], nextId: data.nextId + 1 });
    setForm({ name:'', contact:'', email:'', phone:'', website:'', status:'Prospect', tier:'Starter', mrr:'', notes:'' });
    setShowAdd(false);
  };

  const deleteClient = (id) => { persist({ ...data, clients: data.clients.filter(c => c.id !== id), activities: data.activities.filter(a => a.clientId !== id) }); if (expanded === id) setExpanded(null); };
  const toggleStar = (id) => persist({ ...data, clients: data.clients.map(c => c.id === id ? { ...c, starred: !c.starred } : c) });

  const updateHealth = (id, delta) => {
    persist({ ...data, clients: data.clients.map(c => c.id === id ? { ...c, healthScore: Math.max(0, Math.min(100, c.healthScore + delta)) } : c) });
  };

  const addActivity = (clientId) => {
    if (!actForm.note.trim()) return;
    const act = { id: Date.now(), clientId, type: actForm.type, note: actForm.note.trim(), date: new Date().toISOString().split('T')[0] };
    persist({ ...data, activities: [act, ...data.activities], clients: data.clients.map(c => c.id === clientId ? { ...c, lastContact: act.date } : c) });
    setActForm({ type: 'call', note: '' });
    setAddingActTo(null);
  };

  const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
  const pillStyle = (c) => ({ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: `${c}14`, color: c });
  const inputStyle = { background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box', width: '100%' };

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Building2 size={22} style={{ color: '#1976D2' }} /> Client Portal
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>{data.clients.length} clients &middot; ${stats.totalMRR.toLocaleString()}/mo MRR</p>
        </div>
        <button onClick={() => setShowAdd(!showAdd)}
          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', borderRadius: 10, border: 'none', background: showAdd ? 'var(--bg3)' : 'var(--brand)', color: showAdd ? 'var(--text3)' : '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
          {showAdd ? 'Cancel' : <><Plus size={14} /> Add Client</>}
        </button>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 }}>
        {[
          { label: 'Monthly MRR', value: `$${stats.totalMRR.toLocaleString()}`, color: '#1565C0', icon: <DollarSign size={14} /> },
          { label: 'Active Clients', value: stats.active, color: '#2196F3', icon: <CheckCircle size={14} /> },
          { label: 'At Risk', value: stats.atRisk, color: '#C62828', icon: <AlertTriangle size={14} /> },
          { label: 'Avg Health', value: `${stats.avgHealth}%`, color: getHealth(stats.avgHealth).color, icon: <TrendingUp size={14} /> },
        ].map(s => (
          <div key={s.label} style={{ ...cardBase, padding: '12px 14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
              <span style={{ color: s.color }}>{s.icon}</span>
              <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase' }}>{s.label}</span>
            </div>
            <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)' }}>{s.value}</div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 6 }}>
        {[{ key: 'clients', label: 'Clients' }, { key: 'activity', label: 'Activity Log' }].map(t => (
          <button key={t.key} onClick={() => setTab(t.key)}
            style={{ padding: '6px 14px', borderRadius: 8, border: 'none', background: tab === t.key ? 'var(--brand)' : 'var(--bg2)', color: tab === t.key ? '#fff' : 'var(--text3)', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
            {t.label}
          </button>
        ))}
      </div>

      {/* Search & Filter */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', flex: '1 1 200px' }}>
          <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search clients..." style={{ ...inputStyle, paddingLeft: 30 }} />
        </div>
        <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} style={{ ...inputStyle, width: 'auto', fontSize: 12 }}>
          <option value="all">All Statuses</option>
          {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {/* Add Form */}
      {showAdd && (
        <div style={cardBase}>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }}>New Client</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 8 }}>
            <input value={form.name} onChange={e => setForm({...form,name:e.target.value})} placeholder="Company name..." style={inputStyle} />
            <input value={form.contact} onChange={e => setForm({...form,contact:e.target.value})} placeholder="Primary contact..." style={inputStyle} />
            <input value={form.email} onChange={e => setForm({...form,email:e.target.value})} placeholder="Email..." style={inputStyle} />
            <input value={form.phone} onChange={e => setForm({...form,phone:e.target.value})} placeholder="Phone..." style={inputStyle} />
            <input value={form.website} onChange={e => setForm({...form,website:e.target.value})} placeholder="Website..." style={inputStyle} />
            <select value={form.status} onChange={e => setForm({...form,status:e.target.value})} style={{ ...inputStyle, fontSize: 12 }}>
              {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
            <select value={form.tier} onChange={e => setForm({...form,tier:e.target.value})} style={{ ...inputStyle, fontSize: 12 }}>
              {TIERS.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
            <input type="number" value={form.mrr} onChange={e => setForm({...form,mrr:e.target.value})} placeholder="Monthly revenue ($)..." style={inputStyle} />
          </div>
          <textarea value={form.notes} onChange={e => setForm({...form,notes:e.target.value})} placeholder="Notes..." rows={2} style={{ ...inputStyle, marginTop: 8, resize: 'none' }} />
          <button onClick={addClient} disabled={!form.name.trim()}
            style={{ width: '100%', marginTop: 12, padding: '10px', borderRadius: 10, border: 'none', background: form.name.trim() ? 'var(--brand)' : 'var(--bg3)', color: form.name.trim() ? '#fff' : 'var(--text3)', cursor: form.name.trim() ? 'pointer' : 'default', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
            Add Client
          </button>
        </div>
      )}

      {/* Clients Tab */}
      {tab === 'clients' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {filtered.map(client => {
            const sc = STATUS_COLORS[client.status] || '#6b7280';
            const tc = TIER_COLORS[client.tier] || '#6b7280';
            const health = getHealth(client.healthScore);
            const isExp = expanded === client.id;
            const clientActs = data.activities.filter(a => a.clientId === client.id).slice(0, 5);
            return (
              <div key={client.id} style={{ ...cardBase, borderLeft: `4px solid ${sc}` }}>
                <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', cursor: 'pointer' }} onClick={() => setExpanded(isExp ? null : client.id)}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)' }}>{client.name}</span>
                      {client.starred && <Star size={10} fill="#1976D2" stroke="#1976D2" />}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 2 }}>{client.contact} &middot; {client.email}</div>
                    <div style={{ display: 'flex', gap: 4, marginTop: 6, flexWrap: 'wrap' }}>
                      <span style={pillStyle(sc)}>{client.status}</span>
                      <span style={pillStyle(tc)}>{client.tier}</span>
                      <span style={pillStyle(health.color)}>{health.label} ({client.healthScore}%)</span>
                      {client.mrr > 0 && <span style={pillStyle('#1565C0')}>${client.mrr.toLocaleString()}/mo</span>}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                    <button onClick={e => { e.stopPropagation(); toggleStar(client.id); }}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: client.starred ? '#1976D2' : 'var(--text3)', padding: 0, display: 'flex' }}>
                      {client.starred ? <Star size={12} fill="#1976D2" /> : <StarOff size={12} />}
                    </button>
                    <button onClick={e => { e.stopPropagation(); deleteClient(client.id); }}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}
                      onMouseEnter={e => e.currentTarget.style.color = '#C62828'}
                      onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>

                {isExp && (
                  <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 8, marginBottom: 10 }}>
                      {client.phone && <div style={{ fontSize: 11, color: 'var(--text2)', display: 'flex', alignItems: 'center', gap: 4 }}><Phone size={10} style={{ color: '#1565C0' }} /> {client.phone}</div>}
                      {client.website && <div style={{ fontSize: 11, color: 'var(--text2)', display: 'flex', alignItems: 'center', gap: 4 }}><Globe size={10} style={{ color: '#2196F3' }} /> {client.website}</div>}
                      {client.startDate && <div style={{ fontSize: 11, color: 'var(--text2)', display: 'flex', alignItems: 'center', gap: 4 }}><Calendar size={10} style={{ color: '#0D47A1' }} /> Since {client.startDate}</div>}
                      <div style={{ fontSize: 11, color: 'var(--text2)', display: 'flex', alignItems: 'center', gap: 4 }}><Clock size={10} style={{ color: '#1976D2' }} /> Last: {client.lastContact}</div>
                    </div>

                    {/* Health score adjuster */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, padding: '8px 12px', background: `${health.color}08`, borderRadius: 8, border: `1px solid ${health.color}20` }}>
                      <span style={{ fontSize: 11, fontWeight: 700, color: health.color }}>Health: {client.healthScore}%</span>
                      <div style={{ flex: 1, height: 6, background: 'var(--bg3)', borderRadius: 4, overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: `${client.healthScore}%`, background: health.color, borderRadius: 4 }} />
                      </div>
                      <button onClick={() => updateHealth(client.id, -5)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 14, color: '#C62828', fontWeight: 800, padding: '0 4px' }}>−</button>
                      <button onClick={() => updateHealth(client.id, 5)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 14, color: '#1565C0', fontWeight: 800, padding: '0 4px' }}>+</button>
                    </div>

                    {client.notes && <p style={{ fontSize: 12, color: 'var(--text2)', margin: '0 0 10px', padding: '8px 10px', background: 'var(--bg3)', borderRadius: 8, lineHeight: 1.5 }}>{client.notes}</p>}

                    {/* Recent activities */}
                    <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text)', marginBottom: 6 }}>Recent Activity</div>
                    {clientActs.map(a => (
                      <div key={a.id} style={{ display: 'flex', alignItems: 'flex-start', gap: 6, padding: '4px 0', fontSize: 11, color: 'var(--text2)' }}>
                        <ActivityIcon type={a.type} />
                        <span style={{ flex: 1 }}>{a.note}</span>
                        <span style={{ fontSize: 9, color: 'var(--text3)', flexShrink: 0 }}>{a.date}</span>
                      </div>
                    ))}

                    {addingActTo === client.id ? (
                      <div style={{ display: 'flex', gap: 4, marginTop: 6 }}>
                        <select value={actForm.type} onChange={e => setActForm({...actForm,type:e.target.value})} style={{ ...inputStyle, width: 'auto', fontSize: 11 }}>
                          {ACTIVITY_TYPES.map(t => <option key={t} value={t}>{ACTIVITY_ICONS[t]} {t}</option>)}
                        </select>
                        <input value={actForm.note} onChange={e => setActForm({...actForm,note:e.target.value})} placeholder="Activity note..." style={{ ...inputStyle, flex: 1, fontSize: 11 }} />
                        <button onClick={() => addActivity(client.id)} style={{ padding: '6px 10px', borderRadius: 6, border: 'none', background: 'var(--brand)', color: '#fff', fontSize: 10, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>Add</button>
                        <button onClick={() => setAddingActTo(null)} style={{ padding: '6px 8px', borderRadius: 6, border: 'none', background: 'var(--bg3)', color: 'var(--text3)', fontSize: 10, cursor: 'pointer', fontFamily: 'inherit' }}>X</button>
                      </div>
                    ) : (
                      <button onClick={() => setAddingActTo(client.id)}
                        style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 6, padding: '4px 10px', borderRadius: 6, border: '1px dashed var(--border)', background: 'none', color: 'var(--text3)', fontSize: 10, cursor: 'pointer', fontFamily: 'inherit' }}>
                        <Plus size={10} /> Log activity
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Activity Log Tab */}
      {tab === 'activity' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {data.activities.map(a => {
            const client = data.clients.find(c => c.id === a.clientId);
            return (
              <div key={a.id} style={{ ...cardBase, padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
                <ActivityIcon type={a.type} size={15} />
                <span style={{ fontWeight: 700, color: 'var(--text)' }}>{client?.name || 'Unknown'}</span>
                <span style={pillStyle('#6b7280')}>{a.type}</span>
                <span style={{ flex: 1, color: 'var(--text2)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.note}</span>
                <span style={{ fontSize: 10, color: 'var(--text3)', flexShrink: 0 }}>{a.date}</span>
              </div>
            );
          })}
          {data.activities.length === 0 && <div style={{ textAlign: 'center', padding: 40, color: 'var(--text3)', fontSize: 13 }}>No activity logged yet.</div>}
        </div>
      )}
    </div>
  );
}
