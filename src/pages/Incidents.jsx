import { useState, useMemo } from 'react';
import {
  AlertTriangle, Plus, Trash2, Clock, CheckCircle2, XCircle, Flame,
  Search, ChevronDown, ChevronUp, Users, MessageCircle, Zap, Shield,
  Activity, ArrowUp, ArrowDown, Minus,
  Database, Eye, FileText, Globe, Link2, Lock, Monitor, Package, Smartphone, Target,
} from 'lucide-react';

const LS_KEY = 'rtm-incidents';
const SEED_INCIDENTS = [
  { id: 1, title: 'API Gateway High Latency', severity: 'high', status: 'monitoring', category: 'infrastructure', description: 'API response times increased to 2s+. Identified bottleneck in load balancer config.', assignee: 'Sarah Chen', created: Date.now()-3600000, updates: [{ text: 'Investigating root cause', time: Date.now()-3000000 }, { text: 'Found misconfigured rate limiter', time: Date.now()-1800000 }] },
  { id: 2, title: 'Email Notifications Delayed', severity: 'medium', status: 'resolved', category: 'application', description: 'Email queue backed up due to SMTP provider rate limit.', assignee: 'James Wilson', created: Date.now()-86400000, resolved: Date.now()-43200000, updates: [] },
  { id: 3, title: 'Database Connection Pool Exhaustion', severity: 'critical', status: 'postmortem', category: 'database', description: 'Production DB hit max connections causing 500 errors for 12 minutes.', assignee: 'Maria Garcia', created: Date.now()-3*86400000, resolved: Date.now()-3*86400000+1800000, updates: [] },
];
const load = () => { try { const d = JSON.parse(localStorage.getItem(LS_KEY)); return d?.length ? d : SEED_INCIDENTS; } catch { return SEED_INCIDENTS; } };
const save = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

const SEVERITIES = [
  { key: 'critical', label: 'Critical', color: '#C62828', icon: <Flame size={12} />, desc: 'Complete service outage' },
  { key: 'high', label: 'High', color: '#1976D2', icon: <ArrowUp size={12} />, desc: 'Major functionality impacted' },
  { key: 'medium', label: 'Medium', color: '#2196F3', icon: <Minus size={12} />, desc: 'Partial impact, workaround available' },
  { key: 'low', label: 'Low', color: '#6b7280', icon: <ArrowDown size={12} />, desc: 'Minor issue, cosmetic' },
];

const STATUSES = [
  { key: 'investigating', label: 'Investigating', color: '#C62828', Icon: Search },
  { key: 'identified', label: 'Identified', color: '#1976D2', Icon: Target },
  { key: 'monitoring', label: 'Monitoring', color: '#2196F3', Icon: Eye },
  { key: 'resolved', label: 'Resolved', color: '#1565C0', Icon: CheckCircle2 },
  { key: 'postmortem', label: 'Post-mortem', color: '#0D47A1', Icon: FileText },
];

const CATEGORIES = [
  { key: 'infrastructure', label: 'Infrastructure', Icon: Monitor },
  { key: 'application', label: 'Application', Icon: Smartphone },
  { key: 'database', label: 'Database', Icon: Database },
  { key: 'network', label: 'Network', Icon: Globe },
  { key: 'security', label: 'Security', Icon: Lock },
  { key: 'third_party', label: 'Third Party', Icon: Link2 },
  { key: 'other', label: 'Other', Icon: Package },
];

export default function Incidents() {
  const [incidents, setIncidents] = useState(load);
  const [showNew, setShowNew] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [severity, setSeverity] = useState('high');
  const [category, setCategory] = useState('application');
  const [assignee, setAssignee] = useState('');
  const [expandedId, setExpandedId] = useState(null);
  const [tab, setTab] = useState('active');
  const [searchQ, setSearchQ] = useState('');
  const [newUpdate, setNewUpdate] = useState('');
  const [filterSev, setFilterSev] = useState('all');

  const persist = (next) => { setIncidents(next); save(next); };

  const createIncident = () => {
    if (!title.trim()) return;
    const incident = {
      id: Date.now(), title: title.trim(), description: description.trim(),
      severity, category, assignee: assignee.trim(), status: 'investigating',
      created: Date.now(), updates: [{ id: Date.now(), text: 'Incident created', status: 'investigating', at: Date.now() }],
      resolvedAt: null, impactDuration: null,
    };
    persist([incident, ...incidents]);
    setTitle(''); setDescription(''); setAssignee(''); setShowNew(false);
  };

  const updateStatus = (id, newStatus) => {
    persist(incidents.map(inc => {
      if (inc.id !== id) return inc;
      const updated = { ...inc, status: newStatus };
      if (newStatus === 'resolved' && !inc.resolvedAt) {
        updated.resolvedAt = Date.now();
        updated.impactDuration = Date.now() - inc.created;
      }
      updated.updates = [...inc.updates, { id: Date.now(), text: `Status changed to ${newStatus}`, status: newStatus, at: Date.now() }];
      return updated;
    }));
  };

  const addUpdate = (id) => {
    if (!newUpdate.trim()) return;
    persist(incidents.map(inc => {
      if (inc.id !== id) return inc;
      return { ...inc, updates: [...inc.updates, { id: Date.now(), text: newUpdate.trim(), status: inc.status, at: Date.now() }] };
    }));
    setNewUpdate('');
  };

  const deleteIncident = (id) => persist(incidents.filter(i => i.id !== id));

  const active = useMemo(() => incidents.filter(i => i.status !== 'resolved' && i.status !== 'postmortem'), [incidents]);
  const resolved = useMemo(() => incidents.filter(i => i.status === 'resolved' || i.status === 'postmortem'), [incidents]);
  const list = useMemo(() => {
    let l = tab === 'active' ? active : resolved;
    if (filterSev !== 'all') l = l.filter(i => i.severity === filterSev);
    if (searchQ.trim()) {
      const q = searchQ.toLowerCase();
      l = l.filter(i => i.title.toLowerCase().includes(q) || i.description.toLowerCase().includes(q));
    }
    return l;
  }, [tab, active, resolved, filterSev, searchQ]);

  const avgResolution = useMemo(() => {
    const r = resolved.filter(i => i.impactDuration);
    if (r.length === 0) return '—';
    const avg = r.reduce((s, i) => s + i.impactDuration, 0) / r.length;
    if (avg < 3600000) return `${Math.round(avg / 60000)}m`;
    if (avg < 86400000) return `${(avg / 3600000).toFixed(1)}h`;
    return `${(avg / 86400000).toFixed(1)}d`;
  }, [resolved]);

  const formatDuration = (ms) => {
    if (!ms) return '—';
    if (ms < 60000) return `${Math.round(ms / 1000)}s`;
    if (ms < 3600000) return `${Math.round(ms / 60000)}m`;
    if (ms < 86400000) return `${(ms / 3600000).toFixed(1)}h`;
    return `${(ms / 86400000).toFixed(1)}d`;
  };

  const timeAgo = (ts) => {
    const d = Date.now() - ts;
    if (d < 60000) return 'just now';
    if (d < 3600000) return `${Math.floor(d / 60000)}m ago`;
    if (d < 86400000) return `${Math.floor(d / 3600000)}h ago`;
    return new Date(ts).toLocaleDateString();
  };

  const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
  const pillStyle = (c) => ({ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: `${c}14`, color: c });

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <AlertTriangle size={22} style={{ color: active.some(i => i.severity === 'critical') ? '#C62828' : 'var(--brand)' }} /> Incident Tracker
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>
            {active.length} active &middot; {resolved.length} resolved &middot; Avg resolution: {avgResolution}
          </p>
        </div>
        <button onClick={() => setShowNew(!showNew)}
          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', borderRadius: 10, border: 'none', background: showNew ? 'var(--bg3)' : '#C62828', color: '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
          {showNew ? <span style={{ color: 'var(--text3)' }}>Cancel</span> : <><Zap size={14} /> Report Incident</>}
        </button>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 8 }}>
        {SEVERITIES.map(sev => {
          const count = active.filter(i => i.severity === sev.key).length;
          return (
            <div key={sev.key} style={{ ...cardBase, padding: '10px 14px', borderTop: `3px solid ${sev.color}`, cursor: 'pointer', opacity: filterSev === sev.key ? 1 : 0.7 }}
              onClick={() => setFilterSev(filterSev === sev.key ? 'all' : sev.key)}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <span style={{ color: sev.color }}>{sev.icon}</span>
                <span style={{ fontSize: 18, fontWeight: 800, color: count > 0 ? sev.color : 'var(--text)' }}>{count}</span>
              </div>
              <div style={{ fontSize: 10, color: 'var(--text3)', fontWeight: 600 }}>{sev.label}</div>
            </div>
          );
        })}
      </div>

      {/* New Incident */}
      {showNew && (
        <div style={{ ...cardBase, borderLeft: '4px solid #C62828' }}>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: '#C62828', margin: '0 0 12px', display: 'flex', alignItems: 'center', gap: 6 }}>
            <Zap size={14} /> Report New Incident
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 10 }}>
            <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Incident title..."
              style={{ gridColumn: '1 / -1', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 14, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            <textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="What happened? Impact? Affected services?"
              rows={3} style={{ gridColumn: '1 / -1', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', resize: 'none', boxSizing: 'border-box' }} />
            <select value={severity} onChange={e => setSeverity(e.target.value)}
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
              {SEVERITIES.map(s => <option key={s.key} value={s.key}>{s.label} — {s.desc}</option>)}
            </select>
            <select value={category} onChange={e => setCategory(e.target.value)}
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
              {CATEGORIES.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
            </select>
            <input value={assignee} onChange={e => setAssignee(e.target.value)} placeholder="Assigned to..."
              style={{ gridColumn: '1 / -1', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
          </div>
          <button onClick={createIncident} disabled={!title.trim()}
            style={{ width: '100%', padding: '10px', borderRadius: 10, border: 'none', background: title.trim() ? '#C62828' : 'var(--bg3)', color: title.trim() ? '#fff' : 'var(--text3)', cursor: title.trim() ? 'pointer' : 'default', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
            Create Incident
          </button>
        </div>
      )}

      {/* Tabs + Search */}
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        {[{ id: 'active', label: `Active (${active.length})` }, { id: 'resolved', label: `Resolved (${resolved.length})` }].map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            style={{ padding: '6px 14px', borderRadius: 8, border: tab === t.id ? '1px solid var(--brand)' : '1px solid var(--border)', background: tab === t.id ? 'rgba(25,118,210,0.08)' : 'transparent', color: tab === t.id ? 'var(--brand)' : 'var(--text3)', fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
            {t.label}
          </button>
        ))}
        <div style={{ flex: 1 }} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 8, padding: '0 10px', maxWidth: 250 }}>
          <Search size={12} style={{ color: 'var(--text3)' }} />
          <input value={searchQ} onChange={e => setSearchQ(e.target.value)} placeholder="Search..."
            style={{ background: 'transparent', border: 'none', padding: '7px 0', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', width: '100%' }} />
        </div>
      </div>

      {/* Incident List */}
      {list.length === 0 && (
        <div style={{ ...cardBase, textAlign: 'center', padding: 40 }}>
          <Shield size={32} style={{ color: 'var(--text3)', margin: '0 auto 8px' }} />
          <p style={{ color: 'var(--text3)', fontSize: 13, margin: 0 }}>{tab === 'active' ? 'All clear — no active incidents' : 'No resolved incidents'}</p>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {list.map(inc => {
          const sev = SEVERITIES.find(s => s.key === inc.severity) || SEVERITIES[1];
          const st = STATUSES.find(s => s.key === inc.status) || STATUSES[0];
          const cat = CATEGORIES.find(c => c.key === inc.category) || CATEGORIES[6];
          const isExpanded = expandedId === inc.id;
          const elapsed = inc.resolvedAt ? inc.impactDuration : Date.now() - inc.created;
          return (
            <div key={inc.id} style={{ ...cardBase, borderLeft: `4px solid ${sev.color}` }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}
                onClick={() => setExpandedId(isExpanded ? null : inc.id)}>
                <div style={{ width: 28, height: 28, borderRadius: 8, background: `${sev.color}14`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: sev.color, flexShrink: 0 }}>
                  {sev.icon}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{inc.title}</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2, flexWrap: 'wrap' }}>
                    <span style={pillStyle(sev.color)}>{sev.label}</span>
                    <span style={pillStyle(st.color)}><st.Icon size={12} aria-hidden="true" style={{ verticalAlign: '-2px', flexShrink: 0 }} /> {st.label}</span>
                    <span style={{ fontSize: 9, color: 'var(--text3)' }}><cat.Icon size={12} aria-hidden="true" style={{ verticalAlign: '-2px', flexShrink: 0 }} /> {cat.label}</span>
                    <span style={{ fontSize: 9, color: 'var(--text3)', display: 'flex', alignItems: 'center', gap: 2 }}><Clock size={8} /> {formatDuration(elapsed)}</span>
                    {inc.assignee && <span style={{ fontSize: 9, color: 'var(--text3)', display: 'flex', alignItems: 'center', gap: 2 }}><Users size={8} /> {inc.assignee}</span>}
                  </div>
                </div>
                {inc.status !== 'resolved' && inc.status !== 'postmortem' && (
                  <select value={inc.status} onChange={e => { e.stopPropagation(); updateStatus(inc.id, e.target.value); }}
                    onClick={e => e.stopPropagation()}
                    style={{ background: `${st.color}14`, border: `1px solid ${st.color}44`, borderRadius: 6, padding: '4px 8px', color: st.color, fontSize: 10, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', outline: 'none' }}>
                    {STATUSES.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
                  </select>
                )}
                <button onClick={e => { e.stopPropagation(); deleteIncident(inc.id); }}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}
                  onMouseEnter={e => e.currentTarget.style.color = '#C62828'}
                  onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                  <Trash2 size={13} />
                </button>
                {isExpanded ? <ChevronUp size={14} style={{ color: 'var(--text3)' }} /> : <ChevronDown size={14} style={{ color: 'var(--text3)' }} />}
              </div>

              {isExpanded && (
                <div style={{ marginTop: 12, borderTop: '1px solid var(--border)', paddingTop: 12 }}>
                  {inc.description && <p style={{ fontSize: 12, color: 'var(--text2)', margin: '0 0 12px', lineHeight: 1.6 }}>{inc.description}</p>}

                  {/* Timeline */}
                  <div style={{ position: 'relative', paddingLeft: 20 }}>
                    <div style={{ position: 'absolute', left: 5, top: 0, bottom: 0, width: 2, background: 'var(--border)' }} />
                    {inc.updates.map((u, i) => {
                      const us = STATUSES.find(s => s.key === u.status) || STATUSES[0];
                      return (
                        <div key={u.id} style={{ position: 'relative', marginBottom: 10 }}>
                          <div style={{ position: 'absolute', left: -20, top: 4, width: 12, height: 12, borderRadius: '50%', background: us.color, border: '2px solid var(--bg2)', zIndex: 1 }} />
                          <div style={{ padding: '4px 0' }}>
                            <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text)' }}>{u.text}</span>
                            <span style={{ fontSize: 9, color: 'var(--text3)', marginLeft: 8 }}>{timeAgo(u.at)}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Add Update */}
                  {inc.status !== 'resolved' && inc.status !== 'postmortem' && (
                    <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                      <input value={newUpdate} onChange={e => setNewUpdate(e.target.value)} placeholder="Add status update..."
                        onKeyDown={e => e.key === 'Enter' && addUpdate(inc.id)}
                        style={{ flex: 1, background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 6, padding: '6px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
                      <button onClick={() => addUpdate(inc.id)}
                        style={{ padding: '6px 12px', borderRadius: 6, border: 'none', background: 'var(--brand)', color: '#fff', cursor: 'pointer', fontSize: 11, fontWeight: 700, fontFamily: 'inherit' }}>
                        Post
                      </button>
                    </div>
                  )}

                  {inc.resolvedAt && (
                    <div style={{ marginTop: 8, padding: '8px 12px', background: '#1565C014', borderRadius: 8, border: '1px solid #1565C044' }}>
                      <span style={{ fontSize: 11, fontWeight: 700, color: '#1565C0' }}>Resolved</span>
                      <span style={{ fontSize: 10, color: 'var(--text3)', marginLeft: 8 }}>Total impact: {formatDuration(inc.impactDuration)}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
