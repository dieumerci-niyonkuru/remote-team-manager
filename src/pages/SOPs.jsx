import { useState, useMemo } from 'react';
import {
  BookOpen, Plus, Trash2, ChevronDown, ChevronUp, Search, Edit3,
  CheckCircle2, Clock, Users, Eye, Star, StarOff, Copy, AlertCircle,
  ClipboardList, Laptop, Lock, MessageSquare, Package, Rocket, Siren, Wallet,
} from 'lucide-react';

const LS_KEY = 'rtm-sops';
const SEED_SOPS = [
  { id: 1, title: 'Code Review Process', category: 'engineering', content: '## Steps\n1. Author opens PR with description\n2. At least 1 reviewer assigned\n3. Review within 24 hours\n4. All comments resolved before merge\n5. CI must pass\n6. Squash merge to main', version: '2.0', owner: 'Sarah Chen', starred: true, lastReviewed: new Date(Date.now()-7*86400000).toISOString().slice(0,10), created: Date.now()-60*86400000 },
  { id: 2, title: 'New Employee Onboarding', category: 'hr', content: '## Day 1\n- IT setup: laptop, accounts, VPN\n- HR paperwork\n- Meet buddy\n\n## Week 1\n- Architecture overview\n- First PR (small fix)\n- Team introductions\n\n## Month 1\n- Complete onboarding checklist\n- First solo feature', version: '1.5', owner: 'Emily Brown', starred: false, lastReviewed: new Date(Date.now()-14*86400000).toISOString().slice(0,10), created: Date.now()-90*86400000 },
  { id: 3, title: 'Incident Escalation', category: 'operations', content: '## Severity Levels\n- P1: All users affected → page on-call immediately\n- P2: Major feature down → notify team lead\n- P3: Minor impact → next business day\n- P4: Cosmetic → backlog', version: '3.0', owner: 'Alex Kim', starred: true, lastReviewed: new Date(Date.now()-3*86400000).toISOString().slice(0,10), created: Date.now()-120*86400000 },
];
// The samples above (and older saved SOPs) keep their steps as text, not a
// list. Turn each line into a step so the checklist works.
const stepsFrom = (s) => (Array.isArray(s.steps) ? s.steps : String(s.content || '').split('\n')
  .filter(l => !/^\s*#/.test(l))
  .map(l => l.replace(/^\s*(\d+\.|[-*•])\s*/, '').trim()).filter(Boolean));
const normalise = (s) => ({ ...s, steps: stepsFrom(s), checklist: s.checklist || {}, views: s.views || 0 });
const load = () => {
  try { const d = JSON.parse(localStorage.getItem(LS_KEY)); return (d?.length ? d : SEED_SOPS).map(normalise); }
  catch { return SEED_SOPS.map(normalise); }
};
const save = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

const CATEGORIES = [
  { key: 'engineering', label: 'Engineering', Icon: Laptop, color: '#2196F3' },
  { key: 'onboarding', label: 'Onboarding', Icon: Rocket, color: '#0D47A1' },
  { key: 'security', label: 'Security', Icon: Lock, color: '#C62828' },
  { key: 'deployment', label: 'Deployment', Icon: Package, color: '#2196F3' },
  { key: 'incident', label: 'Incident Response', Icon: Siren, color: '#1976D2' },
  { key: 'communication', label: 'Communication', Icon: MessageSquare, color: '#1565C0' },
  { key: 'hr', label: 'HR & People', Icon: Users, color: '#2196F3' },
  { key: 'finance', label: 'Finance', Icon: Wallet, color: '#2196F3' },
  { key: 'other', label: 'Other', Icon: ClipboardList, color: '#6b7280' },
];

const TEMPLATES = [
  { name: 'New Hire Onboarding', category: 'onboarding', steps: [
    'Send welcome email with login credentials', 'Schedule intro meetings with team leads',
    'Assign buddy/mentor from same team', 'Walk through codebase architecture',
    'Set up development environment', 'Complete security training module',
    'Review team norms and communication channels', 'First 30/60/90 day goals check-in',
  ]},
  { name: 'Incident Response', category: 'incident', steps: [
    'Acknowledge alert in #incidents channel', 'Assign incident commander',
    'Assess severity level (P1-P4)', 'Create war room if P1/P2',
    'Begin investigation and log timeline', 'Communicate status to stakeholders every 30 min',
    'Implement fix and verify in staging', 'Deploy fix to production',
    'Send all-clear notification', 'Schedule post-mortem within 48 hours',
  ]},
  { name: 'Production Deployment', category: 'deployment', steps: [
    'Merge PR after two approvals', 'Run full test suite in CI',
    'Verify staging environment passes smoke tests', 'Notify team in #deployments channel',
    'Create database backup if schema changes', 'Deploy to canary (10% traffic)',
    'Monitor error rates for 15 minutes', 'Roll out to 100% traffic',
    'Verify dashboards and key metrics', 'Update changelog with release notes',
  ]},
  { name: 'Security Breach Protocol', category: 'security', steps: [
    'Isolate affected systems immediately', 'Notify security team lead and CTO',
    'Document initial findings and timeline', 'Assess data exposure scope',
    'Engage legal/compliance if personal data affected', 'Revoke compromised credentials',
    'Patch vulnerability', 'Conduct forensic analysis',
    'Prepare disclosure notice if required', 'Implement preventive measures',
  ]},
];

export default function SOPs() {
  const [sops, setSops] = useState(load);
  const [showNew, setShowNew] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('engineering');
  const [steps, setSteps] = useState(['']);
  const [owner, setOwner] = useState('');
  const [expandedId, setExpandedId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [searchQ, setSearchQ] = useState('');
  const [filterCat, setFilterCat] = useState('all');
  const [tab, setTab] = useState('all');

  const persist = (next) => { setSops(next); save(next); };

  const addStep = () => setSteps([...steps, '']);
  const updateStep = (idx, val) => setSteps(steps.map((s, i) => i === idx ? val : s));
  const removeStep = (idx) => setSteps(steps.filter((_, i) => i !== idx));

  const addSOP = () => {
    if (!title.trim()) return;
    const sop = {
      id: Date.now(), title: title.trim(), description: description.trim(),
      category, steps: steps.filter(s => s.trim()),
      owner: owner.trim(), starred: false, views: 0,
      version: 1, created: Date.now(), updated: Date.now(),
      checklist: {},
    };
    persist([sop, ...sops]);
    setTitle(''); setDescription(''); setSteps(['']); setOwner(''); setShowNew(false);
  };

  const fromTemplate = (t) => {
    setTitle(t.name);
    setCategory(t.category);
    setSteps([...t.steps]);
    setShowNew(true);
  };

  const toggleStar = (id) => persist(sops.map(s => s.id === id ? { ...s, starred: !s.starred } : s));
  const viewSOP = (id) => {
    persist(sops.map(s => s.id === id ? { ...s, views: (s.views || 0) + 1 } : s));
    setExpandedId(expandedId === id ? null : id);
  };
  const toggleCheck = (sopId, stepIdx) => {
    persist(sops.map(s => {
      if (s.id !== sopId) return s;
      const cl = { ...(s.checklist || {}) };
      cl[stepIdx] = !cl[stepIdx];
      return { ...s, checklist: cl };
    }));
  };
  const resetChecklist = (id) => persist(sops.map(s => s.id === id ? { ...s, checklist: {} } : s));
  const duplicateSOP = (sop) => {
    const dup = { ...sop, id: Date.now(), title: `${sop.title} (Copy)`, created: Date.now(), updated: Date.now(), views: 0, checklist: {} };
    persist([dup, ...sops]);
  };
  const deleteSOP = (id) => persist(sops.filter(s => s.id !== id));

  const filtered = useMemo(() => {
    let list = sops;
    if (tab === 'starred') list = list.filter(s => s.starred);
    if (filterCat !== 'all') list = list.filter(s => s.category === filterCat);
    if (searchQ.trim()) {
      const q = searchQ.toLowerCase();
      list = list.filter(s => s.title.toLowerCase().includes(q) || s.description.toLowerCase().includes(q) || s.steps.some(st => st.toLowerCase().includes(q)));
    }
    return list;
  }, [sops, tab, filterCat, searchQ]);

  const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
  const pillStyle = (c) => ({ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: `${c}14`, color: c });

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <BookOpen size={22} style={{ color: 'var(--brand)' }} /> Standard Operating Procedures
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>
            {sops.length} procedures &middot; Repeatable processes for your team
          </p>
        </div>
        <button onClick={() => setShowNew(!showNew)}
          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', borderRadius: 10, border: 'none', background: showNew ? 'var(--bg3)' : 'var(--brand)', color: showNew ? 'var(--text3)' : '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
          {showNew ? 'Cancel' : <><Plus size={14} /> New SOP</>}
        </button>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 8 }}>
        {[
          { label: 'Total SOPs', value: sops.length, icon: <BookOpen size={14} />, color: 'var(--brand)' },
          { label: 'Categories', value: new Set(sops.map(s => s.category)).size, icon: <AlertCircle size={14} />, color: '#0D47A1' },
          { label: 'Starred', value: sops.filter(s => s.starred).length, icon: <Star size={14} />, color: '#1976D2' },
          { label: 'Total Views', value: sops.reduce((a, s) => a + (s.views || 0), 0), icon: <Eye size={14} />, color: '#1565C0' },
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
      {!showNew && sops.length < 4 && (
        <div style={cardBase}>
          <h3 style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)', margin: '0 0 10px' }}>Quick Start Templates</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8 }}>
            {TEMPLATES.map(t => {
              const cat = CATEGORIES.find(c => c.key === t.category);
              return (
                <button key={t.name} onClick={() => fromTemplate(t)}
                  style={{ ...cardBase, padding: '10px 14px', cursor: 'pointer', textAlign: 'left', display: 'flex', alignItems: 'center', gap: 8, border: '1px solid var(--border)', transition: 'border-color 0.15s' }}
                  onMouseEnter={e => e.currentTarget.style.borderColor = cat?.color || 'var(--brand)'}
                  onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--border)'}>
                  {cat && <cat.Icon size={16} aria-hidden="true" style={{ flexShrink: 0 }} />}
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)' }}>{t.name}</div>
                    <div style={{ fontSize: 10, color: 'var(--text3)' }}>{t.steps.length} steps</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Tabs & Filters */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        {['all', 'starred'].map(t => (
          <button key={t} onClick={() => setTab(t)}
            style={{ padding: '6px 14px', borderRadius: 8, border: 'none', background: tab === t ? 'var(--brand)' : 'var(--bg2)', color: tab === t ? '#fff' : 'var(--text3)', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
            {t === 'all' ? 'All' : '★ Starred'}
          </button>
        ))}
        <div style={{ flex: 1, minWidth: 180, display: 'flex', alignItems: 'center', gap: 8, background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '0 12px' }}>
          <Search size={14} style={{ color: 'var(--text3)' }} />
          <input value={searchQ} onChange={e => setSearchQ(e.target.value)} placeholder="Search SOPs..."
            style={{ flex: 1, background: 'transparent', border: 'none', padding: '8px 0', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit' }} />
        </div>
        <select value={filterCat} onChange={e => setFilterCat(e.target.value)}
          style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '8px 12px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
          <option value="all">All Categories</option>
          {CATEGORIES.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
        </select>
      </div>

      {/* New SOP Form */}
      {showNew && (
        <div style={cardBase}>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }}>Create Procedure</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Procedure name..."
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 14, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            <textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="When should this procedure be followed?" rows={2}
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', resize: 'none', boxSizing: 'border-box' }} />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <select value={category} onChange={e => setCategory(e.target.value)}
                style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
                {CATEGORIES.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
              </select>
              <input value={owner} onChange={e => setOwner(e.target.value)} placeholder="Process owner..."
                style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            </div>
            <div>
              <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase' }}>Steps</span>
              {steps.map((s, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 6 }}>
                  <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--brand)', minWidth: 20, textAlign: 'center' }}>{i + 1}</span>
                  <input value={s} onChange={e => updateStep(i, e.target.value)} placeholder={`Step ${i + 1}...`}
                    style={{ flex: 1, background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
                  {steps.length > 1 && (
                    <button onClick={() => removeStep(i)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}>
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
          <button onClick={addSOP} disabled={!title.trim()}
            style={{ width: '100%', marginTop: 12, padding: '10px', borderRadius: 10, border: 'none', background: title.trim() ? 'var(--brand)' : 'var(--bg3)', color: title.trim() ? '#fff' : 'var(--text3)', cursor: title.trim() ? 'pointer' : 'default', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
            Create SOP
          </button>
        </div>
      )}

      {/* SOP List */}
      {filtered.length === 0 && (
        <div style={{ ...cardBase, textAlign: 'center', padding: 40 }}>
          <BookOpen size={32} style={{ color: 'var(--text3)', margin: '0 auto 8px' }} />
          <p style={{ color: 'var(--text3)', fontSize: 13, margin: 0 }}>
            {sops.length === 0 ? 'No procedures yet — start from a template' : 'No matching procedures'}
          </p>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {filtered.map(sop => {
          const cat = CATEGORIES.find(c => c.key === sop.category) || CATEGORIES[8];
          const isExpanded = expandedId === sop.id;
          const checked = Object.values(sop.checklist || {}).filter(Boolean).length;
          const total = sop.steps.length;
          const pct = total > 0 ? Math.round((checked / total) * 100) : 0;
          return (
            <div key={sop.id} style={{ ...cardBase, borderLeft: `4px solid ${cat.color}` }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}
                onClick={() => viewSOP(sop.id)}>
                <cat.Icon size={18} aria-hidden="true" style={{ flexShrink: 0 }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{sop.title}</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2, flexWrap: 'wrap' }}>
                    <span style={pillStyle(cat.color)}>{cat.label}</span>
                    <span style={{ fontSize: 9, color: 'var(--text3)' }}>v{sop.version}</span>
                    {sop.owner && <span style={{ fontSize: 9, color: 'var(--text3)', display: 'flex', alignItems: 'center', gap: 2 }}><Users size={8} /> {sop.owner}</span>}
                    <span style={{ fontSize: 9, color: 'var(--text3)', display: 'flex', alignItems: 'center', gap: 2 }}><Eye size={8} /> {sop.views || 0}</span>
                    {total > 0 && <span style={{ fontSize: 9, color: pct === 100 ? '#1565C0' : 'var(--text3)' }}>{checked}/{total} steps</span>}
                  </div>
                </div>
                <button onClick={e => { e.stopPropagation(); toggleStar(sop.id); }}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: sop.starred ? '#1976D2' : 'var(--text3)', padding: 0, display: 'flex' }}>
                  {sop.starred ? <Star size={14} fill="#1976D2" /> : <StarOff size={14} />}
                </button>
                <button onClick={e => { e.stopPropagation(); duplicateSOP(sop); }}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}
                  title="Duplicate">
                  <Copy size={12} />
                </button>
                <button onClick={e => { e.stopPropagation(); deleteSOP(sop.id); }}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}
                  onMouseEnter={e => e.currentTarget.style.color = '#C62828'}
                  onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                  <Trash2 size={12} />
                </button>
                {isExpanded ? <ChevronUp size={14} style={{ color: 'var(--text3)' }} /> : <ChevronDown size={14} style={{ color: 'var(--text3)' }} />}
              </div>

              {isExpanded && (
                <div style={{ marginTop: 12, borderTop: '1px solid var(--border)', paddingTop: 12 }}>
                  {sop.description && <p style={{ fontSize: 12, color: 'var(--text2)', margin: '0 0 12px', lineHeight: 1.6 }}>{sop.description}</p>}

                  {/* Progress bar */}
                  {total > 0 && (
                    <div style={{ marginBottom: 12 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                        <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)' }}>Progress</span>
                        <span style={{ fontSize: 10, fontWeight: 700, color: pct === 100 ? '#1565C0' : 'var(--brand)' }}>{pct}%</span>
                      </div>
                      <div style={{ height: 4, background: 'var(--bg3)', borderRadius: 4 }}>
                        <div style={{ height: '100%', width: `${pct}%`, background: pct === 100 ? '#1565C0' : 'var(--brand)', borderRadius: 4, transition: 'width 0.3s' }} />
                      </div>
                    </div>
                  )}

                  {/* Steps checklist */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {sop.steps.map((step, idx) => {
                      const done = sop.checklist?.[idx];
                      return (
                        <div key={idx} onClick={() => toggleCheck(sop.id, idx)}
                          style={{ display: 'flex', alignItems: 'flex-start', gap: 8, padding: '6px 8px', borderRadius: 6, cursor: 'pointer', background: done ? '#1565C008' : 'transparent', transition: 'background 0.15s' }}>
                          <div style={{ width: 18, height: 18, borderRadius: 4, border: done ? '2px solid #1565C0' : '2px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 1, background: done ? '#1565C014' : 'transparent' }}>
                            {done && <CheckCircle2 size={12} style={{ color: '#1565C0' }} />}
                          </div>
                          <div>
                            <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--brand)', marginRight: 6 }}>{idx + 1}.</span>
                            <span style={{ fontSize: 12, color: done ? 'var(--text3)' : 'var(--text)', textDecoration: done ? 'line-through' : 'none' }}>{step}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {checked > 0 && (
                    <button onClick={() => resetChecklist(sop.id)}
                      style={{ marginTop: 8, padding: '4px 10px', borderRadius: 6, border: '1px solid var(--border)', background: 'transparent', color: 'var(--text3)', fontSize: 10, cursor: 'pointer', fontFamily: 'inherit' }}>
                      Reset Checklist
                    </button>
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
