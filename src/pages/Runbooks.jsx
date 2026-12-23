import { useState, useMemo } from 'react';
import {
  Terminal, Plus, Trash2, Search, ChevronDown, ChevronUp,
  CheckCircle2, Clock, Play, Copy, Star, StarOff,
  AlertTriangle, Users, Eye, Zap,
  BarChart3, ClipboardList, Database, Lock, Rocket, Siren, TrendingUp,
  HardDrive,
} from 'lucide-react';

const LS_KEY = 'rtm-runbooks';
const SEED_RUNBOOKS = [
  { id: 1, title: 'Production Deployment', category: 'deployment', severity: 'high', starred: true, steps: [
    { text: 'Run test suite: `npm test`', done: false },
    { text: 'Build production bundle: `npm run build`', done: false },
    { text: 'Deploy to staging and verify', done: false },
    { text: 'Run smoke tests on staging', done: false },
    { text: 'Deploy to production via CI/CD', done: false },
    { text: 'Monitor error rates for 15 minutes', done: false },
  ], lastRun: Date.now()-3*86400000, owner: 'Sarah Chen', created: Date.now()-30*86400000 },
  { id: 2, title: 'Database Backup & Restore', category: 'database', severity: 'critical', starred: true, steps: [
    { text: 'Connect to DB host via SSH', done: false },
    { text: 'Run `pg_dump` with timestamp', done: false },
    { text: 'Upload backup to S3', done: false },
    { text: 'Verify backup integrity', done: false },
  ], lastRun: Date.now()-7*86400000, owner: 'Maria Garcia', created: Date.now()-60*86400000 },
  { id: 3, title: 'Incident Response', category: 'incident', severity: 'critical', starred: false, steps: [
    { text: 'Acknowledge in #incidents channel', done: false },
    { text: 'Assign incident commander', done: false },
    { text: 'Identify affected services', done: false },
    { text: 'Communicate status to stakeholders', done: false },
    { text: 'Implement fix or rollback', done: false },
    { text: 'Write post-mortem within 48 hours', done: false },
  ], lastRun: null, owner: 'Alex Kim', created: Date.now()-45*86400000 },
];
const load = () => { try { const d = JSON.parse(localStorage.getItem(LS_KEY)); return d?.length ? d : SEED_RUNBOOKS; } catch { return SEED_RUNBOOKS; } };
const save = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

const CATEGORIES = [
  { key: 'deployment', label: 'Deployment', Icon: Rocket, color: '#2196F3' },
  { key: 'incident', label: 'Incident Response', Icon: Siren, color: '#C62828' },
  { key: 'scaling', label: 'Scaling', Icon: TrendingUp, color: '#0D47A1' },
  { key: 'database', label: 'Database', Icon: Database, color: '#2196F3' },
  { key: 'monitoring', label: 'Monitoring', Icon: BarChart3, color: '#1565C0' },
  { key: 'security', label: 'Security', Icon: Lock, color: '#1976D2' },
  { key: 'backup', label: 'Backup & Recovery', Icon: HardDrive, color: '#2196F3' },
  { key: 'other', label: 'Other', Icon: ClipboardList, color: '#6b7280' },
];

const SEVERITY = [
  { key: 'critical', label: 'Critical', color: '#C62828' },
  { key: 'high', label: 'High', color: '#C62828' },
  { key: 'medium', label: 'Medium', color: '#1976D2' },
  { key: 'low', label: 'Low', color: '#1565C0' },
];

const TEMPLATES = [
  { name: 'Production Rollback', category: 'deployment', severity: 'critical',
    steps: [
      { cmd: 'kubectl get deployments -n production', desc: 'Check current deployment status' },
      { cmd: 'kubectl rollout history deployment/<service> -n production', desc: 'View rollout history' },
      { cmd: 'kubectl rollout undo deployment/<service> -n production', desc: 'Rollback to previous version' },
      { cmd: 'kubectl rollout status deployment/<service> -n production', desc: 'Verify rollback completed' },
      { cmd: 'curl -s https://api.example.com/health | jq .', desc: 'Health check API' },
      { cmd: '', desc: 'Notify team in #incidents channel' },
    ]},
  { name: 'Database Failover', category: 'database', severity: 'critical',
    steps: [
      { cmd: 'pg_isready -h primary-db.internal', desc: 'Check primary DB status' },
      { cmd: 'pg_isready -h replica-db.internal', desc: 'Verify replica is healthy' },
      { cmd: '', desc: 'Promote replica to primary in cloud console' },
      { cmd: '', desc: 'Update connection strings in secrets manager' },
      { cmd: 'kubectl rollout restart deployment/api -n production', desc: 'Restart API pods' },
      { cmd: '', desc: 'Monitor error rates for 15 minutes' },
    ]},
  { name: 'SSL Certificate Renewal', category: 'security', severity: 'high',
    steps: [
      { cmd: 'certbot certificates', desc: 'Check current certificate expiry' },
      { cmd: 'certbot renew --dry-run', desc: 'Test renewal process' },
      { cmd: 'certbot renew', desc: 'Renew certificates' },
      { cmd: 'nginx -t && systemctl reload nginx', desc: 'Reload web server' },
      { cmd: 'openssl s_client -connect example.com:443 2>/dev/null | openssl x509 -noout -dates', desc: 'Verify new certificate' },
    ]},
  { name: 'Auto-Scaling Alert', category: 'scaling', severity: 'medium',
    steps: [
      { cmd: 'kubectl top pods -n production --sort-by=cpu', desc: 'Check pod resource usage' },
      { cmd: 'kubectl get hpa -n production', desc: 'View HPA status' },
      { cmd: '', desc: 'Check Grafana dashboard for traffic spike pattern' },
      { cmd: '', desc: 'If sustained: increase HPA max replicas' },
      { cmd: 'kubectl patch hpa <service> -n production -p \'{"spec":{"maxReplicas":20}}\'', desc: 'Scale up max replicas' },
    ]},
];

export default function Runbooks() {
  const [runbooks, setRunbooks] = useState(load);
  const [showNew, setShowNew] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('deployment');
  const [severity, setSeverity] = useState('medium');
  const [steps, setSteps] = useState([{ cmd: '', desc: '' }]);
  const [owner, setOwner] = useState('');
  const [expandedId, setExpandedId] = useState(null);
  const [searchQ, setSearchQ] = useState('');
  const [filterCat, setFilterCat] = useState('all');

  const persist = (next) => { setRunbooks(next); save(next); };

  const addStep = () => setSteps([...steps, { cmd: '', desc: '' }]);
  const updateStep = (idx, field, val) => setSteps(steps.map((s, i) => i === idx ? { ...s, [field]: val } : s));
  const removeStep = (idx) => steps.length > 1 && setSteps(steps.filter((_, i) => i !== idx));

  const addRunbook = () => {
    if (!title.trim()) return;
    const rb = {
      id: Date.now(), title: title.trim(), description: description.trim(),
      category, severity, owner: owner.trim(),
      steps: steps.filter(s => s.cmd.trim() || s.desc.trim()),
      starred: false, runs: 0, lastRun: null, created: Date.now(),
      checklist: {},
    };
    persist([rb, ...runbooks]);
    setTitle(''); setDescription(''); setSteps([{ cmd: '', desc: '' }]); setOwner(''); setShowNew(false);
  };

  const fromTemplate = (t) => {
    setTitle(t.name); setCategory(t.category); setSeverity(t.severity);
    setSteps([...t.steps]); setShowNew(true);
  };

  const toggleStar = (id) => persist(runbooks.map(r => r.id === id ? { ...r, starred: !r.starred } : r));
  const startRun = (id) => persist(runbooks.map(r => r.id === id ? { ...r, runs: (r.runs || 0) + 1, lastRun: Date.now(), checklist: {} } : r));
  const toggleCheck = (rbId, stepIdx) => {
    persist(runbooks.map(r => {
      if (r.id !== rbId) return r;
      const cl = { ...(r.checklist || {}) };
      cl[stepIdx] = !cl[stepIdx];
      return { ...r, checklist: cl };
    }));
  };
  const copyCmd = (cmd) => { try { navigator.clipboard.writeText(cmd); } catch {} };
  const deleteRunbook = (id) => persist(runbooks.filter(r => r.id !== id));

  const filtered = useMemo(() => {
    let list = runbooks;
    if (filterCat !== 'all') list = list.filter(r => r.category === filterCat);
    if (searchQ.trim()) {
      const q = searchQ.toLowerCase();
      list = list.filter(r => r.title.toLowerCase().includes(q) || r.description.toLowerCase().includes(q));
    }
    return list;
  }, [runbooks, filterCat, searchQ]);

  const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
  const pillStyle = (c) => ({ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: `${c}14`, color: c });

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Terminal size={22} style={{ color: 'var(--brand)' }} /> Runbooks
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>
            {runbooks.length} runbooks &middot; Operational playbooks for your team
          </p>
        </div>
        <button onClick={() => setShowNew(!showNew)}
          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', borderRadius: 10, border: 'none', background: showNew ? 'var(--bg3)' : 'var(--brand)', color: showNew ? 'var(--text3)' : '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
          {showNew ? 'Cancel' : <><Plus size={14} /> New Runbook</>}
        </button>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 8 }}>
        {[
          { label: 'Total Runbooks', value: runbooks.length, icon: <Terminal size={14} />, color: 'var(--brand)' },
          { label: 'Critical', value: runbooks.filter(r => r.severity === 'critical').length, icon: <AlertTriangle size={14} />, color: '#C62828' },
          { label: 'Total Runs', value: runbooks.reduce((a, r) => a + (r.runs || 0), 0), icon: <Play size={14} />, color: '#1565C0' },
          { label: 'Starred', value: runbooks.filter(r => r.starred).length, icon: <Star size={14} />, color: '#1976D2' },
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

      {/* Templates */}
      {!showNew && runbooks.length < 4 && (
        <div style={cardBase}>
          <h3 style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)', margin: '0 0 10px' }}>Quick Start Templates</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8 }}>
            {TEMPLATES.map(t => {
              const cat = CATEGORIES.find(c => c.key === t.category);
              const sev = SEVERITY.find(s => s.key === t.severity);
              return (
                <button key={t.name} onClick={() => fromTemplate(t)}
                  style={{ ...cardBase, padding: '10px 14px', cursor: 'pointer', textAlign: 'left', display: 'flex', alignItems: 'center', gap: 8, border: '1px solid var(--border)', transition: 'border-color 0.15s' }}
                  onMouseEnter={e => e.currentTarget.style.borderColor = cat?.color || 'var(--brand)'}
                  onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--border)'}>
                  {cat && <cat.Icon size={16} aria-hidden="true" style={{ flexShrink: 0 }} />}
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)' }}>{t.name}</div>
                    <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                      <span style={pillStyle(sev?.color || '#6b7280')}>{sev?.label}</span>
                      <span style={{ fontSize: 9, color: 'var(--text3)' }}>{t.steps.length} steps</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Filters */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 200, display: 'flex', alignItems: 'center', gap: 8, background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '0 12px' }}>
          <Search size={14} style={{ color: 'var(--text3)' }} />
          <input value={searchQ} onChange={e => setSearchQ(e.target.value)} placeholder="Search runbooks..."
            style={{ flex: 1, background: 'transparent', border: 'none', padding: '10px 0', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit' }} />
        </div>
        <select value={filterCat} onChange={e => setFilterCat(e.target.value)}
          style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '8px 12px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
          <option value="all">All Categories</option>
          {CATEGORIES.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
        </select>
      </div>

      {/* New Runbook */}
      {showNew && (
        <div style={cardBase}>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }}>Create Runbook</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Runbook name..."
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 14, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            <textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="When to use this runbook..." rows={2}
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', resize: 'none', boxSizing: 'border-box' }} />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
              <select value={category} onChange={e => setCategory(e.target.value)}
                style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
                {CATEGORIES.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
              </select>
              <select value={severity} onChange={e => setSeverity(e.target.value)}
                style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
                {SEVERITY.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
              </select>
              <input value={owner} onChange={e => setOwner(e.target.value)} placeholder="Owner..."
                style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            </div>
            <div>
              <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase' }}>Steps</span>
              {steps.map((s, i) => (
                <div key={i} style={{ display: 'flex', gap: 6, marginTop: 6, alignItems: 'flex-start' }}>
                  <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--brand)', minWidth: 20, textAlign: 'center', paddingTop: 6 }}>{i + 1}</span>
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <input value={s.cmd} onChange={e => updateStep(i, 'cmd', e.target.value)} placeholder="$ command..."
                      style={{ background: '#1a1a2e', border: '1px solid var(--border)', borderRadius: 6, padding: '5px 8px', color: '#42A5F5', fontSize: 11, outline: 'none', fontFamily: 'monospace', boxSizing: 'border-box' }} />
                    <input value={s.desc} onChange={e => updateStep(i, 'desc', e.target.value)} placeholder="Description..."
                      style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 6, padding: '5px 8px', color: 'var(--text)', fontSize: 11, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
                  </div>
                  {steps.length > 1 && (
                    <button onClick={() => removeStep(i)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex', marginTop: 6 }}>
                      <Trash2 size={12} />
                    </button>
                  )}
                </div>
              ))}
              <button onClick={addStep}
                style={{ marginTop: 6, padding: '4px 10px', borderRadius: 6, border: '1px dashed var(--border)', background: 'transparent', color: 'var(--text3)', fontSize: 11, cursor: 'pointer', fontFamily: 'inherit' }}>
                + Add Step
              </button>
            </div>
          </div>
          <button onClick={addRunbook} disabled={!title.trim()}
            style={{ width: '100%', marginTop: 12, padding: '10px', borderRadius: 10, border: 'none', background: title.trim() ? 'var(--brand)' : 'var(--bg3)', color: title.trim() ? '#fff' : 'var(--text3)', cursor: title.trim() ? 'pointer' : 'default', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
            Create Runbook
          </button>
        </div>
      )}

      {/* Runbook List */}
      {filtered.length === 0 && (
        <div style={{ ...cardBase, textAlign: 'center', padding: 40 }}>
          <Terminal size={32} style={{ color: 'var(--text3)', margin: '0 auto 8px' }} />
          <p style={{ color: 'var(--text3)', fontSize: 13, margin: 0 }}>
            {runbooks.length === 0 ? 'No runbooks yet — start from a template' : 'No matching runbooks'}
          </p>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {filtered.map(rb => {
          const cat = CATEGORIES.find(c => c.key === rb.category) || CATEGORIES[7];
          const sev = SEVERITY.find(s => s.key === rb.severity) || SEVERITY[2];
          const isExpanded = expandedId === rb.id;
          const checked = Object.values(rb.checklist || {}).filter(Boolean).length;
          const total = rb.steps.length;
          return (
            <div key={rb.id} style={{ ...cardBase, borderLeft: `4px solid ${sev.color}` }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}
                onClick={() => setExpandedId(isExpanded ? null : rb.id)}>
                <cat.Icon size={18} aria-hidden="true" style={{ flexShrink: 0 }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{rb.title}</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2, flexWrap: 'wrap' }}>
                    <span style={pillStyle(cat.color)}>{cat.label}</span>
                    <span style={pillStyle(sev.color)}>{sev.label}</span>
                    <span style={{ fontSize: 9, color: 'var(--text3)' }}>{total} steps</span>
                    {rb.runs > 0 && <span style={{ fontSize: 9, color: 'var(--text3)', display: 'flex', alignItems: 'center', gap: 2 }}><Play size={8} /> {rb.runs} runs</span>}
                    {rb.owner && <span style={{ fontSize: 9, color: 'var(--text3)', display: 'flex', alignItems: 'center', gap: 2 }}><Users size={8} /> {rb.owner}</span>}
                  </div>
                </div>
                <button onClick={e => { e.stopPropagation(); toggleStar(rb.id); }}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: rb.starred ? '#1976D2' : 'var(--text3)', padding: 0, display: 'flex' }}>
                  {rb.starred ? <Star size={14} fill="#1976D2" /> : <StarOff size={14} />}
                </button>
                <button onClick={e => { e.stopPropagation(); startRun(rb.id); }}
                  style={{ padding: '3px 8px', borderRadius: 6, border: 'none', background: '#1565C014', color: '#1565C0', fontSize: 9, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', display: 'flex', alignItems: 'center', gap: 3 }}>
                  <Play size={10} /> Run
                </button>
                <button onClick={e => { e.stopPropagation(); deleteRunbook(rb.id); }}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}
                  onMouseEnter={e => e.currentTarget.style.color = '#C62828'}
                  onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                  <Trash2 size={12} />
                </button>
                {isExpanded ? <ChevronUp size={14} style={{ color: 'var(--text3)' }} /> : <ChevronDown size={14} style={{ color: 'var(--text3)' }} />}
              </div>

              {isExpanded && (
                <div style={{ marginTop: 12, borderTop: '1px solid var(--border)', paddingTop: 12 }}>
                  {rb.description && <p style={{ fontSize: 12, color: 'var(--text2)', margin: '0 0 12px', lineHeight: 1.6 }}>{rb.description}</p>}
                  {total > 0 && (
                    <div style={{ marginBottom: 10 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                        <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)' }}>Progress</span>
                        <span style={{ fontSize: 10, fontWeight: 700, color: checked === total ? '#1565C0' : 'var(--brand)' }}>{checked}/{total}</span>
                      </div>
                      <div style={{ height: 4, background: 'var(--bg3)', borderRadius: 4 }}>
                        <div style={{ height: '100%', width: `${total > 0 ? (checked / total) * 100 : 0}%`, background: checked === total ? '#1565C0' : 'var(--brand)', borderRadius: 4, transition: 'width 0.3s' }} />
                      </div>
                    </div>
                  )}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {rb.steps.map((step, idx) => {
                      const done = rb.checklist?.[idx];
                      return (
                        <div key={idx} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', padding: '6px 8px', borderRadius: 6, background: done ? '#1565C008' : 'transparent' }}>
                          <div onClick={() => toggleCheck(rb.id, idx)}
                            style={{ width: 18, height: 18, borderRadius: 4, border: done ? '2px solid #1565C0' : '2px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 1, cursor: 'pointer', background: done ? '#1565C014' : 'transparent' }}>
                            {done && <CheckCircle2 size={12} style={{ color: '#1565C0' }} />}
                          </div>
                          <div style={{ flex: 1 }}>
                            <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--brand)', marginRight: 4 }}>{idx + 1}.</span>
                            <span style={{ fontSize: 12, color: done ? 'var(--text3)' : 'var(--text)', textDecoration: done ? 'line-through' : 'none' }}>{step.desc}</span>
                            {step.cmd && (
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 4 }}>
                                <code style={{ flex: 1, background: '#1a1a2e', borderRadius: 4, padding: '4px 8px', color: '#42A5F5', fontSize: 10, fontFamily: 'monospace', display: 'block', overflow: 'auto' }}>
                                  $ {step.cmd}
                                </code>
                                <button onClick={() => copyCmd(step.cmd)}
                                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex', flexShrink: 0 }}
                                  title="Copy command">
                                  <Copy size={12} />
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
