import { useState, useMemo } from 'react';
import {
  Activity, Plus, Trash2, CheckCircle2, AlertTriangle, XCircle,
  Clock, Edit3, Check, X, Globe, Server, Database, Shield, Wifi, Cloud
} from 'lucide-react';

const LS_KEY = 'rtm-status-page';
const SEED_STATUS = { services: [
  { id: 1, name: 'Web Application', type: 'web', status: 'operational', uptime: 99.98 },
  { id: 2, name: 'REST API', type: 'api', status: 'operational', uptime: 99.95 },
  { id: 3, name: 'Database Cluster', type: 'database', status: 'operational', uptime: 99.99 },
  { id: 4, name: 'WebSocket Server', type: 'api', status: 'operational', uptime: 99.9 },
  { id: 5, name: 'File Storage', type: 'storage', status: 'degraded', uptime: 99.5 },
  { id: 6, name: 'Email Service', type: 'email', status: 'operational', uptime: 99.8 },
], incidents: [
  { id: 1, title: 'File upload slowness', service: 'File Storage', status: 'monitoring', severity: 'minor', created: Date.now()-7200000, description: 'Increased latency on file uploads due to storage provider maintenance.' },
]};
const load = () => { try { const d = JSON.parse(localStorage.getItem(LS_KEY)); return d && (d.services?.length || d.incidents?.length) ? d : SEED_STATUS; } catch { return SEED_STATUS; } };
const save = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

const SERVICE_STATUSES = [
  { key: 'operational', label: 'Operational', color: '#1565C0', icon: <CheckCircle2 size={14} /> },
  { key: 'degraded', label: 'Degraded', color: '#1976D2', icon: <AlertTriangle size={14} /> },
  { key: 'partial', label: 'Partial Outage', color: '#C62828', icon: <AlertTriangle size={14} /> },
  { key: 'major', label: 'Major Outage', color: '#C62828', icon: <XCircle size={14} /> },
  { key: 'maintenance', label: 'Maintenance', color: '#2196F3', icon: <Clock size={14} /> },
];

const SERVICE_ICONS = {
  api: <Globe size={16} />, web: <Globe size={16} />, database: <Database size={16} />,
  auth: <Shield size={16} />, cdn: <Wifi size={16} />, cloud: <Cloud size={16} />,
  server: <Server size={16} />,
};

const DEFAULT_SERVICES = [
  { id: 1, name: 'Web Application', type: 'web', status: 'operational', uptime: 99.98 },
  { id: 2, name: 'API Gateway', type: 'api', status: 'operational', uptime: 99.95 },
  { id: 3, name: 'Database Cluster', type: 'database', status: 'operational', uptime: 99.99 },
  { id: 4, name: 'Authentication', type: 'auth', status: 'operational', uptime: 100 },
  { id: 5, name: 'File Storage / CDN', type: 'cdn', status: 'operational', uptime: 99.97 },
  { id: 6, name: 'WebSocket Server', type: 'server', status: 'operational', uptime: 99.90 },
];

export default function StatusPage() {
  const [data, setData] = useState(() => {
    const d = load();
    if (d.services.length === 0) d.services = DEFAULT_SERVICES;
    return d;
  });
  const [showNewService, setShowNewService] = useState(false);
  const [name, setName] = useState('');
  const [type, setType] = useState('web');
  const [showNewIncident, setShowNewIncident] = useState(false);
  const [incTitle, setIncTitle] = useState('');
  const [incDesc, setIncDesc] = useState('');
  const [incService, setIncService] = useState('');
  const [incSeverity, setIncSeverity] = useState('degraded');
  const [editingId, setEditingId] = useState(null);

  const persist = (next) => { setData(next); save(next); };

  const addService = () => {
    if (!name.trim()) return;
    persist({ ...data, services: [...data.services, { id: Date.now(), name: name.trim(), type, status: 'operational', uptime: 100 }] });
    setName(''); setShowNewService(false);
  };

  const updateServiceStatus = (id, status) => {
    persist({ ...data, services: data.services.map(s => s.id === id ? { ...s, status } : s) });
  };

  const deleteService = (id) => persist({ ...data, services: data.services.filter(s => s.id !== id) });

  const addIncident = () => {
    if (!incTitle.trim()) return;
    const inc = {
      id: Date.now(), title: incTitle.trim(), description: incDesc.trim(),
      service: incService, severity: incSeverity, status: 'investigating',
      created: Date.now(), updates: [{ id: Date.now(), text: 'Investigating the issue', at: Date.now() }],
    };
    persist({ ...data, incidents: [inc, ...data.incidents] });
    if (incService) {
      const svc = data.services.find(s => s.name === incService);
      if (svc) updateServiceStatus(svc.id, incSeverity);
    }
    setIncTitle(''); setIncDesc(''); setShowNewIncident(false);
  };

  const resolveIncident = (id) => {
    persist({ ...data, incidents: data.incidents.map(i => i.id === id ? { ...i, status: 'resolved', resolvedAt: Date.now(), updates: [...i.updates, { id: Date.now(), text: 'Issue resolved', at: Date.now() }] } : i) });
  };

  const deleteIncident = (id) => persist({ ...data, incidents: data.incidents.filter(i => i.id !== id) });

  const overallStatus = useMemo(() => {
    if (data.services.some(s => s.status === 'major')) return { label: 'Major Outage', color: '#C62828', icon: <XCircle size={20} /> };
    if (data.services.some(s => s.status === 'partial')) return { label: 'Partial Outage', color: '#C62828', icon: <AlertTriangle size={20} /> };
    if (data.services.some(s => s.status === 'degraded')) return { label: 'Degraded Performance', color: '#1976D2', icon: <AlertTriangle size={20} /> };
    if (data.services.some(s => s.status === 'maintenance')) return { label: 'Under Maintenance', color: '#2196F3', icon: <Clock size={20} /> };
    return { label: 'All Systems Operational', color: '#1565C0', icon: <CheckCircle2 size={20} /> };
  }, [data.services]);

  const avgUptime = useMemo(() => {
    if (data.services.length === 0) return 0;
    return (data.services.reduce((s, svc) => s + (svc.uptime || 100), 0) / data.services.length).toFixed(2);
  }, [data.services]);

  const activeIncidents = data.incidents.filter(i => i.status !== 'resolved');
  const recentIncidents = data.incidents.slice(0, 10);

  const timeAgo = (ts) => {
    const d = Date.now() - ts;
    if (d < 60000) return 'just now';
    if (d < 3600000) return `${Math.floor(d / 60000)}m ago`;
    if (d < 86400000) return `${Math.floor(d / 3600000)}h ago`;
    return new Date(ts).toLocaleDateString();
  };

  const last30 = useMemo(() => {
    return Array.from({ length: 30 }, (_, i) => {
      const d = new Date(); d.setDate(d.getDate() - (29 - i));
      return { date: d.toISOString().slice(0, 10), ok: !data.incidents.some(inc => {
        const cd = new Date(inc.created).toISOString().slice(0, 10);
        return cd === d.toISOString().slice(0, 10) && inc.status !== 'resolved';
      })};
    });
  }, [data.incidents]);

  const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
  const pillStyle = (c) => ({ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: `${c}14`, color: c });

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Activity size={22} style={{ color: 'var(--brand)' }} /> Status Page
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>
            {data.services.length} services &middot; {avgUptime}% avg uptime
          </p>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button onClick={() => { setShowNewService(!showNewService); setShowNewIncident(false); }}
            style={{ padding: '8px 14px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--text3)', cursor: 'pointer', fontSize: 12, fontWeight: 600, fontFamily: 'inherit', display: 'flex', alignItems: 'center', gap: 4 }}>
            <Plus size={12} /> Service
          </button>
          <button onClick={() => { setShowNewIncident(!showNewIncident); setShowNewService(false); }}
            style={{ padding: '8px 14px', borderRadius: 10, border: 'none', background: '#C62828', color: '#fff', cursor: 'pointer', fontSize: 12, fontWeight: 700, fontFamily: 'inherit', display: 'flex', alignItems: 'center', gap: 4 }}>
            <AlertTriangle size={12} /> Report Issue
          </button>
        </div>
      </div>

      {/* Overall Status */}
      <div style={{ ...cardBase, display: 'flex', alignItems: 'center', gap: 12, borderLeft: `4px solid ${overallStatus.color}` }}>
        <div style={{ color: overallStatus.color }}>{overallStatus.icon}</div>
        <div>
          <span style={{ fontSize: 16, fontWeight: 800, color: overallStatus.color }}>{overallStatus.label}</span>
          <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 2 }}>Last checked: {timeAgo(Date.now())}</div>
        </div>
        <div style={{ flex: 1 }} />
        <div style={{ textAlign: 'right' }}>
          <span style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)' }}>{avgUptime}%</span>
          <div style={{ fontSize: 9, color: 'var(--text3)' }}>Avg Uptime</div>
        </div>
      </div>

      {/* 30-day bar */}
      <div style={cardBase}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase' }}>30-Day Uptime</span>
          <span style={{ fontSize: 10, color: 'var(--text3)' }}>{last30.filter(d => d.ok).length}/30 days clear</span>
        </div>
        <div style={{ display: 'flex', gap: 2 }}>
          {last30.map((d, i) => (
            <div key={i} title={d.date} style={{ flex: 1, height: 20, borderRadius: 2, background: d.ok ? '#1565C0' : '#C62828', opacity: 0.8 }} />
          ))}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
          <span style={{ fontSize: 8, color: 'var(--text3)' }}>30 days ago</span>
          <span style={{ fontSize: 8, color: 'var(--text3)' }}>Today</span>
        </div>
      </div>

      {/* New Service / Incident forms */}
      {showNewService && (
        <div style={cardBase}>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 10px' }}>Add Service</h3>
          <div style={{ display: 'flex', gap: 8 }}>
            <input value={name} onChange={e => setName(e.target.value)} placeholder="Service name..."
              style={{ flex: 1, background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            <select value={type} onChange={e => setType(e.target.value)}
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
              {Object.keys(SERVICE_ICONS).map(k => <option key={k} value={k}>{k}</option>)}
            </select>
            <button onClick={addService} disabled={!name.trim()}
              style={{ padding: '8px 16px', borderRadius: 8, border: 'none', background: name.trim() ? 'var(--brand)' : 'var(--bg3)', color: name.trim() ? '#fff' : 'var(--text3)', cursor: name.trim() ? 'pointer' : 'default', fontSize: 12, fontWeight: 700, fontFamily: 'inherit' }}>
              Add
            </button>
          </div>
        </div>
      )}

      {showNewIncident && (
        <div style={{ ...cardBase, borderLeft: '4px solid #C62828' }}>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: '#C62828', margin: '0 0 10px' }}>Report Issue</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 10 }}>
            <input value={incTitle} onChange={e => setIncTitle(e.target.value)} placeholder="Issue title..."
              style={{ gridColumn: '1 / -1', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 14, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            <textarea value={incDesc} onChange={e => setIncDesc(e.target.value)} placeholder="Description..." rows={2}
              style={{ gridColumn: '1 / -1', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', resize: 'none', boxSizing: 'border-box' }} />
            <select value={incService} onChange={e => setIncService(e.target.value)}
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
              <option value="">Affected service</option>
              {data.services.map(s => <option key={s.id} value={s.name}>{s.name}</option>)}
            </select>
            <select value={incSeverity} onChange={e => setIncSeverity(e.target.value)}
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
              {SERVICE_STATUSES.filter(s => s.key !== 'operational').map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
            </select>
          </div>
          <button onClick={addIncident} disabled={!incTitle.trim()}
            style={{ width: '100%', padding: '10px', borderRadius: 10, border: 'none', background: incTitle.trim() ? '#C62828' : 'var(--bg3)', color: incTitle.trim() ? '#fff' : 'var(--text3)', cursor: incTitle.trim() ? 'pointer' : 'default', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
            Report Issue
          </button>
        </div>
      )}

      {/* Services */}
      <div style={cardBase}>
        <h3 style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }}>Services</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {data.services.map(svc => {
            const st = SERVICE_STATUSES.find(s => s.key === svc.status) || SERVICE_STATUSES[0];
            return (
              <div key={svc.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', background: 'var(--bg3)', borderRadius: 8 }}>
                <div style={{ color: 'var(--text3)' }}>{SERVICE_ICONS[svc.type] || <Server size={16} />}</div>
                <span style={{ flex: 1, fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>{svc.name}</span>
                <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)' }}>{svc.uptime}%</span>
                <select value={svc.status} onChange={e => updateServiceStatus(svc.id, e.target.value)}
                  style={{ background: `${st.color}14`, border: `1px solid ${st.color}44`, borderRadius: 6, padding: '3px 8px', color: st.color, fontSize: 10, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', outline: 'none' }}>
                  {SERVICE_STATUSES.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
                </select>
                <button onClick={() => deleteService(svc.id)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}
                  onMouseEnter={e => e.currentTarget.style.color = '#C62828'}
                  onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                  <Trash2 size={11} />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Recent incidents */}
      {recentIncidents.length > 0 && (
        <div style={cardBase}>
          <h3 style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }}>Recent Incidents</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {recentIncidents.map(inc => {
              const st = SERVICE_STATUSES.find(s => s.key === inc.severity) || SERVICE_STATUSES[1];
              return (
                <div key={inc.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px', background: 'var(--bg3)', borderRadius: 8, borderLeft: `3px solid ${inc.status === 'resolved' ? '#1565C0' : st.color}` }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)' }}>{inc.title}</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
                      <span style={pillStyle(inc.status === 'resolved' ? '#1565C0' : st.color)}>
                        {inc.status === 'resolved' ? <><CheckCircle2 size={11} aria-hidden="true" style={{ verticalAlign: '-1px' }} /> Resolved</> : st.label}
                      </span>
                      {inc.service && <span style={{ fontSize: 9, color: 'var(--text3)' }}>{inc.service}</span>}
                      <span style={{ fontSize: 9, color: 'var(--text3)' }}>{timeAgo(inc.created)}</span>
                    </div>
                  </div>
                  {inc.status !== 'resolved' && (
                    <button onClick={() => resolveIncident(inc.id)}
                      style={{ padding: '4px 10px', borderRadius: 6, border: 'none', background: '#1565C0', color: '#fff', cursor: 'pointer', fontSize: 10, fontWeight: 700, fontFamily: 'inherit' }}>
                      Resolve
                    </button>
                  )}
                  <button onClick={() => deleteIncident(inc.id)}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}
                    onMouseEnter={e => e.currentTarget.style.color = '#C62828'}
                    onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                    <Trash2 size={11} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
