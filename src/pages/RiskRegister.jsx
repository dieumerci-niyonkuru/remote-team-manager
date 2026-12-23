import { useState, useMemo } from 'react';
import {
  ShieldAlert, Plus, Trash2, ChevronDown, ChevronUp, Search,
  AlertTriangle, CheckCircle2, Clock, TrendingUp, Eye, Users, Flame,
  BarChart3, CalendarDays, Globe, Handshake, Laptop, Lock, Ruler, Shield, Wallet,
} from 'lucide-react';

const LS_KEY = 'rtm-risks';
const SEED_RISKS = [
  { id: 1, title: 'Key engineer departure', likelihood: 'possible', impact: 'major', status: 'mitigating', category: 'team', owner: 'Sarah Chen', mitigation: 'Cross-training, documentation, competitive compensation review', created: Date.now()-20*86400000 },
  { id: 2, title: 'Third-party API deprecation', likelihood: 'likely', impact: 'moderate', status: 'monitoring', category: 'technical', owner: 'James Wilson', mitigation: 'Abstract integrations behind adapter layer, monitor vendor changelogs', created: Date.now()-30*86400000 },
  { id: 3, title: 'Data breach via supply chain', likelihood: 'rare', impact: 'critical', status: 'open', category: 'security', owner: 'Alex Kim', mitigation: 'Regular dependency audits, Dependabot enabled, SOC 2 compliance roadmap', created: Date.now()-45*86400000 },
];
const load = () => { try { const d = JSON.parse(localStorage.getItem(LS_KEY)); return d?.length ? d : SEED_RISKS; } catch { return SEED_RISKS; } };
const save = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

const LIKELIHOOD = [
  { key: 'rare', label: 'Rare', value: 1, color: '#1565C0' },
  { key: 'unlikely', label: 'Unlikely', value: 2, color: '#2196F3' },
  { key: 'possible', label: 'Possible', value: 3, color: '#1976D2' },
  { key: 'likely', label: 'Likely', value: 4, color: '#C62828' },
  { key: 'certain', label: 'Almost Certain', value: 5, color: '#C62828' },
];

const IMPACT_LEVELS = [
  { key: 'negligible', label: 'Negligible', value: 1, color: '#1565C0' },
  { key: 'minor', label: 'Minor', value: 2, color: '#2196F3' },
  { key: 'moderate', label: 'Moderate', value: 3, color: '#1976D2' },
  { key: 'major', label: 'Major', value: 4, color: '#C62828' },
  { key: 'critical', label: 'Critical', value: 5, color: '#C62828' },
];

const STATUSES = [
  { key: 'identified', label: 'Identified', color: '#1976D2', Icon: Search },
  { key: 'assessing', label: 'Assessing', color: '#2196F3', Icon: BarChart3 },
  { key: 'mitigating', label: 'Mitigating', color: '#0D47A1', Icon: Shield },
  { key: 'monitoring', label: 'Monitoring', color: '#2196F3', Icon: Eye },
  { key: 'resolved', label: 'Resolved', color: '#1565C0', Icon: CheckCircle2 },
  { key: 'accepted', label: 'Accepted', color: '#6b7280', Icon: Handshake },
];

const CATEGORIES = [
  { key: 'technical', label: 'Technical', Icon: Laptop },
  { key: 'schedule', label: 'Schedule', Icon: CalendarDays },
  { key: 'resource', label: 'Resource', Icon: Users },
  { key: 'budget', label: 'Budget', Icon: Wallet },
  { key: 'scope', label: 'Scope', Icon: Ruler },
  { key: 'external', label: 'External', Icon: Globe },
  { key: 'security', label: 'Security', Icon: Lock },
];

const getRiskScore = (likelihood, impact) => {
  const l = LIKELIHOOD.find(x => x.key === likelihood)?.value || 3;
  const i = IMPACT_LEVELS.find(x => x.key === impact)?.value || 3;
  return l * i;
};

const getRiskLevel = (score) => {
  if (score >= 20) return { label: 'Critical', color: '#C62828' };
  if (score >= 12) return { label: 'High', color: '#C62828' };
  if (score >= 6) return { label: 'Medium', color: '#1976D2' };
  return { label: 'Low', color: '#1565C0' };
};

export default function RiskRegister() {
  const [risks, setRisks] = useState(load);
  const [showNew, setShowNew] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('technical');
  const [likelihood, setLikelihood] = useState('possible');
  const [impact, setImpact] = useState('moderate');
  const [mitigation, setMitigation] = useState('');
  const [owner, setOwner] = useState('');
  const [expandedId, setExpandedId] = useState(null);
  const [searchQ, setSearchQ] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [sortBy, setSortBy] = useState('score');

  const persist = (next) => { setRisks(next); save(next); };

  const addRisk = () => {
    if (!title.trim()) return;
    const risk = {
      id: Date.now(), title: title.trim(), description: description.trim(),
      category, likelihood, impact, mitigation: mitigation.trim(),
      owner: owner.trim(), status: 'identified', created: Date.now(),
      score: getRiskScore(likelihood, impact),
    };
    persist([risk, ...risks]);
    setTitle(''); setDescription(''); setMitigation(''); setOwner(''); setShowNew(false);
  };

  const updateStatus = (id, status) => persist(risks.map(r => r.id === id ? { ...r, status } : r));
  const updateLikelihood = (id, l) => persist(risks.map(r => r.id === id ? { ...r, likelihood: l, score: getRiskScore(l, r.impact) } : r));
  const updateImpact = (id, i) => persist(risks.map(r => r.id === id ? { ...r, impact: i, score: getRiskScore(r.likelihood, i) } : r));
  const deleteRisk = (id) => persist(risks.filter(r => r.id !== id));

  const filtered = useMemo(() => {
    let list = risks;
    if (filterStatus !== 'all') list = list.filter(r => r.status === filterStatus);
    if (searchQ.trim()) {
      const q = searchQ.toLowerCase();
      list = list.filter(r => r.title.toLowerCase().includes(q) || r.description.toLowerCase().includes(q));
    }
    if (sortBy === 'score') list = [...list].sort((a, b) => (b.score || 0) - (a.score || 0));
    else if (sortBy === 'recent') list = [...list].sort((a, b) => b.created - a.created);
    return list;
  }, [risks, filterStatus, searchQ, sortBy]);

  const active = risks.filter(r => r.status !== 'resolved' && r.status !== 'accepted');
  const critical = active.filter(r => (r.score || 0) >= 20).length;
  const high = active.filter(r => (r.score || 0) >= 12 && (r.score || 0) < 20).length;
  const avgScore = active.length > 0 ? (active.reduce((s, r) => s + (r.score || 0), 0) / active.length).toFixed(1) : '0';

  const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
  const pillStyle = (c) => ({ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: `${c}14`, color: c });

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <ShieldAlert size={22} style={{ color: critical > 0 ? '#C62828' : 'var(--brand)' }} /> Risk Register
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>
            {active.length} active risks &middot; Avg score: {avgScore}/25 &middot; Identify, assess, mitigate
          </p>
        </div>
        <button onClick={() => setShowNew(!showNew)}
          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', borderRadius: 10, border: 'none', background: showNew ? 'var(--bg3)' : 'var(--brand)', color: showNew ? 'var(--text3)' : '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
          {showNew ? 'Cancel' : <><Plus size={14} /> Add Risk</>}
        </button>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 8 }}>
        {[
          { label: 'Critical Risks', value: critical, icon: <Flame size={14} />, color: '#C62828' },
          { label: 'High Risks', value: high, icon: <AlertTriangle size={14} />, color: '#C62828' },
          { label: 'Active', value: active.length, icon: <Eye size={14} />, color: '#2196F3' },
          { label: 'Resolved', value: risks.filter(r => r.status === 'resolved').length, icon: <CheckCircle2 size={14} />, color: '#1565C0' },
        ].map(s => (
          <div key={s.label} style={{ ...cardBase, display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px' }}>
            <div style={{ color: s.color }}>{s.icon}</div>
            <div>
              <div style={{ fontSize: 16, fontWeight: 800, color: s.value > 0 && s.color === '#C62828' ? s.color : 'var(--text)' }}>{s.value}</div>
              <div style={{ fontSize: 10, color: 'var(--text3)', fontWeight: 600 }}>{s.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Risk Matrix */}
      <div style={cardBase}>
        <h3 style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)', margin: '0 0 10px' }}>Risk Heat Map</h3>
        <div style={{ overflowX: 'auto' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '30px repeat(5, 1fr)', gridTemplateRows: 'repeat(5, 28px) 20px', gap: 2, alignItems: 'center', minWidth: 320 }}>
          {[5, 4, 3, 2, 1].map(impactVal => (
            <>
              <span key={`l${impactVal}`} style={{ fontSize: 8, color: 'var(--text3)', textAlign: 'right', paddingRight: 4 }}>{impactVal}</span>
              {[1, 2, 3, 4, 5].map(likeVal => {
                const score = impactVal * likeVal;
                const level = getRiskLevel(score);
                const count = active.filter(r => {
                  const rl = LIKELIHOOD.find(x => x.key === r.likelihood)?.value;
                  const ri = IMPACT_LEVELS.find(x => x.key === r.impact)?.value;
                  return rl === likeVal && ri === impactVal;
                }).length;
                return (
                  <div key={`${impactVal}-${likeVal}`} style={{ height: '100%', background: `${level.color}${count > 0 ? '40' : '15'}`, borderRadius: 3, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 700, color: count > 0 ? level.color : 'transparent' }}>
                    {count > 0 ? count : ''}
                  </div>
                );
              })}
            </>
          ))}
          <span />
          {[1, 2, 3, 4, 5].map(i => <span key={i} style={{ fontSize: 8, color: 'var(--text3)', textAlign: 'center' }}>{i}</span>)}
        </div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
          <span style={{ fontSize: 8, color: 'var(--text3)' }}>↑ Impact</span>
          <span style={{ fontSize: 8, color: 'var(--text3)' }}>Likelihood →</span>
        </div>
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 200, display: 'flex', alignItems: 'center', gap: 8, background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '0 12px' }}>
          <Search size={14} style={{ color: 'var(--text3)' }} />
          <input value={searchQ} onChange={e => setSearchQ(e.target.value)} placeholder="Search risks..."
            style={{ flex: 1, background: 'transparent', border: 'none', padding: '10px 0', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit' }} />
        </div>
        <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)}
          style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '8px 12px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
          <option value="all">All Statuses</option>
          {STATUSES.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
        </select>
        <select value={sortBy} onChange={e => setSortBy(e.target.value)}
          style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '8px 12px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
          <option value="score">Sort: Risk Score</option>
          <option value="recent">Sort: Recent</option>
        </select>
      </div>

      {/* New Risk */}
      {showNew && (
        <div style={cardBase}>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }}>Identify Risk</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 10 }}>
            <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Risk title..."
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 14, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            <textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Describe the risk and its potential impact..." rows={2}
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', resize: 'none', boxSizing: 'border-box' }} />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
              <select value={category} onChange={e => setCategory(e.target.value)}
                style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
                {CATEGORIES.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
              </select>
              <select value={likelihood} onChange={e => setLikelihood(e.target.value)}
                style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
                {LIKELIHOOD.map(l => <option key={l.key} value={l.key}>{l.label} ({l.value})</option>)}
              </select>
              <select value={impact} onChange={e => setImpact(e.target.value)}
                style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
                {IMPACT_LEVELS.map(i => <option key={i.key} value={i.key}>{i.label} ({i.value})</option>)}
              </select>
            </div>
            <textarea value={mitigation} onChange={e => setMitigation(e.target.value)} placeholder="Mitigation strategy..." rows={2}
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', resize: 'none', boxSizing: 'border-box' }} />
            <input value={owner} onChange={e => setOwner(e.target.value)} placeholder="Risk owner..."
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            <div style={{ padding: '8px 12px', background: `${getRiskLevel(getRiskScore(likelihood, impact)).color}14`, borderRadius: 8, border: `1px solid ${getRiskLevel(getRiskScore(likelihood, impact)).color}30` }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: getRiskLevel(getRiskScore(likelihood, impact)).color }}>
                Risk Score: {getRiskScore(likelihood, impact)}/25 — {getRiskLevel(getRiskScore(likelihood, impact)).label}
              </span>
            </div>
          </div>
          <button onClick={addRisk} disabled={!title.trim()}
            style={{ width: '100%', padding: '10px', borderRadius: 10, border: 'none', background: title.trim() ? 'var(--brand)' : 'var(--bg3)', color: title.trim() ? '#fff' : 'var(--text3)', cursor: title.trim() ? 'pointer' : 'default', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
            Add Risk
          </button>
        </div>
      )}

      {/* Risk List */}
      {filtered.length === 0 && (
        <div style={{ ...cardBase, textAlign: 'center', padding: 40 }}>
          <ShieldAlert size={32} style={{ color: 'var(--text3)', margin: '0 auto 8px' }} />
          <p style={{ color: 'var(--text3)', fontSize: 13, margin: 0 }}>No risks found</p>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {filtered.map(risk => {
          const st = STATUSES.find(s => s.key === risk.status) || STATUSES[0];
          const cat = CATEGORIES.find(c => c.key === risk.category);
          const level = getRiskLevel(risk.score || 0);
          const isExpanded = expandedId === risk.id;
          return (
            <div key={risk.id} style={{ ...cardBase, borderLeft: `4px solid ${level.color}` }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}
                onClick={() => setExpandedId(isExpanded ? null : risk.id)}>
                <div style={{ width: 36, height: 36, borderRadius: 8, background: `${level.color}14`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <span style={{ fontSize: 14, fontWeight: 800, color: level.color }}>{risk.score}</span>
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{risk.title}</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2, flexWrap: 'wrap' }}>
                    <span style={pillStyle(level.color)}>{level.label}</span>
                    <span style={pillStyle(st.color)}><st.Icon size={12} aria-hidden="true" style={{ verticalAlign: '-2px', flexShrink: 0 }} /> {st.label}</span>
                    {cat && <span style={{ fontSize: 9, color: 'var(--text3)' }}><cat.Icon size={12} aria-hidden="true" style={{ verticalAlign: '-2px', flexShrink: 0 }} /> {cat.label}</span>}
                    {risk.owner && <span style={{ fontSize: 9, color: 'var(--text3)', display: 'flex', alignItems: 'center', gap: 2 }}><Users size={8} /> {risk.owner}</span>}
                  </div>
                </div>
                <select value={risk.status} onChange={e => { e.stopPropagation(); updateStatus(risk.id, e.target.value); }}
                  onClick={e => e.stopPropagation()}
                  style={{ background: `${st.color}14`, border: `1px solid ${st.color}44`, borderRadius: 6, padding: '3px 8px', color: st.color, fontSize: 9, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', outline: 'none' }}>
                  {STATUSES.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
                </select>
                <button onClick={e => { e.stopPropagation(); deleteRisk(risk.id); }}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}
                  onMouseEnter={e => e.currentTarget.style.color = '#C62828'}
                  onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                  <Trash2 size={12} />
                </button>
                {isExpanded ? <ChevronUp size={14} style={{ color: 'var(--text3)' }} /> : <ChevronDown size={14} style={{ color: 'var(--text3)' }} />}
              </div>

              {isExpanded && (
                <div style={{ marginTop: 12, borderTop: '1px solid var(--border)', paddingTop: 12 }}>
                  {risk.description && <p style={{ fontSize: 12, color: 'var(--text2)', margin: '0 0 10px', lineHeight: 1.6 }}>{risk.description}</p>}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 10 }}>
                    <div>
                      <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase' }}>Likelihood</span>
                      <select value={risk.likelihood} onChange={e => updateLikelihood(risk.id, e.target.value)}
                        style={{ display: 'block', width: '100%', marginTop: 4, background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 6, padding: '5px 8px', color: 'var(--text)', fontSize: 11, fontFamily: 'inherit', outline: 'none', boxSizing: 'border-box' }}>
                        {LIKELIHOOD.map(l => <option key={l.key} value={l.key}>{l.label}</option>)}
                      </select>
                    </div>
                    <div>
                      <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase' }}>Impact</span>
                      <select value={risk.impact} onChange={e => updateImpact(risk.id, e.target.value)}
                        style={{ display: 'block', width: '100%', marginTop: 4, background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 6, padding: '5px 8px', color: 'var(--text)', fontSize: 11, fontFamily: 'inherit', outline: 'none', boxSizing: 'border-box' }}>
                        {IMPACT_LEVELS.map(i => <option key={i.key} value={i.key}>{i.label}</option>)}
                      </select>
                    </div>
                  </div>
                  {risk.mitigation && (
                    <div style={{ padding: '8px 12px', background: '#0D47A114', borderRadius: 8, border: '1px solid #0D47A130' }}>
                      <span style={{ fontSize: 10, fontWeight: 700, color: '#0D47A1', textTransform: 'uppercase' }}>Mitigation</span>
                      <p style={{ fontSize: 12, color: 'var(--text2)', margin: '4px 0 0', lineHeight: 1.5 }}>{risk.mitigation}</p>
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
