import { useState, useMemo } from 'react';
import {
  Crosshair, Plus, Trash2, Search, ChevronDown, ChevronUp,
  TrendingUp, TrendingDown, Minus, Star, StarOff,
  Eye, BarChart3, Shield, Zap, Users, Globe,
  RefreshCw, Shuffle, Sprout, Target,
} from 'lucide-react';

const LS_KEY = 'rtm-competitors';
const SEED_COMP = { competitors: [
  { id: 1, name: 'ClickUp', website: 'clickup.com', tier: 'enterprise', notes: 'Full project management suite', strengths: 'Feature-rich, good integrations', weaknesses: 'Steep learning curve, slow' },
  { id: 2, name: 'Linear', website: 'linear.app', tier: 'growth', notes: 'Developer-focused tracker', strengths: 'Fast UI, great shortcuts', weaknesses: 'Limited non-dev features' },
  { id: 3, name: 'Notion', website: 'notion.so', tier: 'enterprise', notes: 'All-in-one workspace', strengths: 'Flexible docs, database views', weaknesses: 'No real PM, slow search' },
], features: [
  { id: 1, name: 'Real-time Chat', us: true, competitors: { 1: true, 2: false, 3: false } },
  { id: 2, name: 'Video Calls', us: true, competitors: { 1: false, 2: false, 3: false } },
  { id: 3, name: 'Sprint Planning', us: true, competitors: { 1: true, 2: true, 3: false } },
  { id: 4, name: 'Wiki/Docs', us: true, competitors: { 1: true, 2: false, 3: true } },
  { id: 5, name: 'OKR Tracking', us: true, competitors: { 1: true, 2: false, 3: false } },
]};
const load = () => { try { const d = JSON.parse(localStorage.getItem(LS_KEY)); return d && d.competitors?.length ? d : SEED_COMP; } catch { return SEED_COMP; } };
const save = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

const CATEGORIES = [
  { key: 'direct', label: 'Direct', color: '#C62828', Icon: Target },
  { key: 'indirect', label: 'Indirect', color: '#1976D2', Icon: RefreshCw },
  { key: 'emerging', label: 'Emerging', color: '#0D47A1', Icon: Sprout },
  { key: 'substitute', label: 'Substitute', color: '#2196F3', Icon: Shuffle },
];

const THREAT_LEVELS = [
  { key: 1, label: 'Low', color: '#1565C0' },
  { key: 2, label: 'Medium-Low', color: '#2196F3' },
  { key: 3, label: 'Medium', color: '#1976D2' },
  { key: 4, label: 'High', color: '#C62828' },
  { key: 5, label: 'Critical', color: '#C62828' },
];

const DIMENSIONS = [
  { key: 'product', label: 'Product' },
  { key: 'pricing', label: 'Pricing' },
  { key: 'ux', label: 'UX/Design' },
  { key: 'market', label: 'Market Share' },
  { key: 'support', label: 'Support' },
  { key: 'innovation', label: 'Innovation' },
];

export default function CompetitiveAnalysis() {
  const [data, setData] = useState(load);
  const [showNew, setShowNew] = useState(false);
  const [name, setName] = useState('');
  const [website, setWebsite] = useState('');
  const [category, setCategory] = useState('direct');
  const [threat, setThreat] = useState(3);
  const [scores, setScores] = useState(Object.fromEntries(DIMENSIONS.map(d => [d.key, 3])));
  const [strengths, setStrengths] = useState('');
  const [weaknesses, setWeaknesses] = useState('');
  const [notes, setNotes] = useState('');
  const [expandedId, setExpandedId] = useState(null);
  const [searchQ, setSearchQ] = useState('');
  const [filterCat, setFilterCat] = useState('all');
  const [tab, setTab] = useState('list');
  const [showAddFeature, setShowAddFeature] = useState(false);
  const [featureName, setFeatureName] = useState('');

  const persist = (next) => { setData(next); save(next); };

  const addCompetitor = () => {
    if (!name.trim()) return;
    const comp = {
      id: Date.now(), name: name.trim(), website: website.trim(),
      category, threat, scores: { ...scores },
      strengths: strengths.trim(), weaknesses: weaknesses.trim(),
      notes: notes.trim(), starred: false, created: Date.now(),
    };
    persist({ ...data, competitors: [comp, ...data.competitors] });
    setName(''); setWebsite(''); setStrengths(''); setWeaknesses(''); setNotes('');
    setScores(Object.fromEntries(DIMENSIONS.map(d => [d.key, 3]))); setShowNew(false);
  };

  const toggleStar = (id) => persist({ ...data, competitors: data.competitors.map(c => c.id === id ? { ...c, starred: !c.starred } : c) });
  const deleteComp = (id) => persist({ ...data, competitors: data.competitors.filter(c => c.id !== id) });

  const addFeature = () => {
    if (!featureName.trim()) return;
    const f = { id: Date.now(), name: featureName.trim(), ratings: {} };
    persist({ ...data, features: [...data.features, f] });
    setFeatureName(''); setShowAddFeature(false);
  };

  const rateFeature = (featureId, compId, val) => {
    persist({
      ...data,
      features: data.features.map(f => f.id === featureId ? { ...f, ratings: { ...f.ratings, [compId]: val } } : f),
    });
  };

  const deleteFeature = (id) => persist({ ...data, features: data.features.filter(f => f.id !== id) });

  const filtered = useMemo(() => {
    let list = data.competitors;
    if (filterCat !== 'all') list = list.filter(c => c.category === filterCat);
    if (searchQ.trim()) {
      const q = searchQ.toLowerCase();
      list = list.filter(c => c.name.toLowerCase().includes(q));
    }
    return list.sort((a, b) => b.threat - a.threat);
  }, [data.competitors, filterCat, searchQ]);

  const avgThreat = data.competitors.length > 0
    ? (data.competitors.reduce((a, c) => a + c.threat, 0) / data.competitors.length).toFixed(1) : '—';

  const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
  const pillStyle = (c) => ({ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: `${c}14`, color: c });

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Crosshair size={22} style={{ color: 'var(--brand)' }} /> Competitive Analysis
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>
            {data.competitors.length} competitors &middot; Avg threat: {avgThreat}/5
          </p>
        </div>
        <button onClick={() => setShowNew(!showNew)}
          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', borderRadius: 10, border: 'none', background: showNew ? 'var(--bg3)' : 'var(--brand)', color: showNew ? 'var(--text3)' : '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
          {showNew ? 'Cancel' : <><Plus size={14} /> Add Competitor</>}
        </button>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 8 }}>
        {[
          { label: 'Competitors', value: data.competitors.length, icon: <Eye size={14} />, color: 'var(--brand)' },
          { label: 'Direct', value: data.competitors.filter(c => c.category === 'direct').length, icon: <Crosshair size={14} />, color: '#C62828' },
          { label: 'High Threat', value: data.competitors.filter(c => c.threat >= 4).length, icon: <Shield size={14} />, color: '#1976D2' },
          { label: 'Features Tracked', value: data.features.length, icon: <BarChart3 size={14} />, color: '#0D47A1' },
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

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 6 }}>
        {['list', 'matrix'].map(t => (
          <button key={t} onClick={() => setTab(t)}
            style={{ padding: '6px 14px', borderRadius: 8, border: 'none', background: tab === t ? 'var(--brand)' : 'var(--bg2)', color: tab === t ? '#fff' : 'var(--text3)', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', textTransform: 'capitalize' }}>
            {t === 'matrix' ? 'Feature Matrix' : 'Competitors'}
          </button>
        ))}
      </div>

      {/* Filters */}
      {tab === 'list' && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: 200, display: 'flex', alignItems: 'center', gap: 8, background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '0 12px' }}>
            <Search size={14} style={{ color: 'var(--text3)' }} />
            <input value={searchQ} onChange={e => setSearchQ(e.target.value)} placeholder="Search..."
              style={{ flex: 1, background: 'transparent', border: 'none', padding: '10px 0', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit' }} />
          </div>
          <select value={filterCat} onChange={e => setFilterCat(e.target.value)}
            style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '8px 12px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
            <option value="all">All Categories</option>
            {CATEGORIES.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
          </select>
        </div>
      )}

      {/* New Competitor */}
      {showNew && (
        <div style={cardBase}>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }}>Add Competitor</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <input value={name} onChange={e => setName(e.target.value)} placeholder="Company name..."
                style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 14, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
              <input value={website} onChange={e => setWebsite(e.target.value)} placeholder="Website URL..."
                style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <select value={category} onChange={e => setCategory(e.target.value)}
                style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
                {CATEGORIES.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
              </select>
              <div>
                <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)' }}>Threat Level: {threat}/5</span>
                <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>
                  {THREAT_LEVELS.map(t => (
                    <button key={t.key} onClick={() => setThreat(t.key)}
                      style={{ flex: 1, padding: '4px', borderRadius: 4, border: threat === t.key ? `2px solid ${t.color}` : '1px solid var(--border)', background: threat === t.key ? `${t.color}14` : 'var(--bg3)', color: threat === t.key ? t.color : 'var(--text3)', fontSize: 10, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
                      {t.key}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div>
              <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase' }}>Dimension Scores (1-5)</span>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 6, marginTop: 6 }}>
                {DIMENSIONS.map(d => (
                  <div key={d.key}>
                    <span style={{ fontSize: 10, color: 'var(--text3)' }}>{d.label}</span>
                    <div style={{ display: 'flex', gap: 2, marginTop: 2 }}>
                      {[1, 2, 3, 4, 5].map(v => (
                        <button key={v} onClick={() => setScores({ ...scores, [d.key]: v })}
                          style={{ width: 22, height: 22, borderRadius: 4, border: 'none', background: scores[d.key] >= v ? 'var(--brand)' : 'var(--bg3)', color: scores[d.key] >= v ? '#fff' : 'var(--text3)', fontSize: 9, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
                          {v}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <textarea value={strengths} onChange={e => setStrengths(e.target.value)} placeholder="Strengths..." rows={2}
                style={{ background: '#1565C008', border: '1px solid #1565C030', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', resize: 'none', boxSizing: 'border-box' }} />
              <textarea value={weaknesses} onChange={e => setWeaknesses(e.target.value)} placeholder="Weaknesses..." rows={2}
                style={{ background: '#C6282808', border: '1px solid #C6282830', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', resize: 'none', boxSizing: 'border-box' }} />
            </div>
            <textarea value={notes} onChange={e => setNotes(e.target.value)} placeholder="Additional notes..." rows={2}
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', resize: 'none', boxSizing: 'border-box' }} />
          </div>
          <button onClick={addCompetitor} disabled={!name.trim()}
            style={{ width: '100%', marginTop: 12, padding: '10px', borderRadius: 10, border: 'none', background: name.trim() ? 'var(--brand)' : 'var(--bg3)', color: name.trim() ? '#fff' : 'var(--text3)', cursor: name.trim() ? 'pointer' : 'default', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
            Add Competitor
          </button>
        </div>
      )}

      {/* List View */}
      {tab === 'list' && (
        <>
          {filtered.length === 0 && (
            <div style={{ ...cardBase, textAlign: 'center', padding: 40 }}>
              <Crosshair size={32} style={{ color: 'var(--text3)', margin: '0 auto 8px' }} />
              <p style={{ color: 'var(--text3)', fontSize: 13, margin: 0 }}>No competitors tracked yet</p>
            </div>
          )}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {filtered.map(comp => {
              const cat = CATEGORIES.find(c => c.key === comp.category) || CATEGORIES[0];
              const thr = THREAT_LEVELS.find(t => t.key === comp.threat) || THREAT_LEVELS[2];
              const isExpanded = expandedId === comp.id;
              const avgScore = (DIMENSIONS.reduce((a, d) => a + (comp.scores?.[d.key] || 3), 0) / DIMENSIONS.length).toFixed(1);
              return (
                <div key={comp.id} style={{ ...cardBase, borderLeft: `4px solid ${thr.color}` }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}
                    onClick={() => setExpandedId(isExpanded ? null : comp.id)}>
                    <div style={{ width: 36, height: 36, borderRadius: 8, background: `${cat.color}14`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, flexShrink: 0 }}>
                      <cat.Icon size={12} aria-hidden="true" style={{ verticalAlign: '-2px', flexShrink: 0 }} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{comp.name}</div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2, flexWrap: 'wrap' }}>
                        <span style={pillStyle(cat.color)}>{cat.label}</span>
                        <span style={pillStyle(thr.color)}>Threat: {comp.threat}/5</span>
                        <span style={{ fontSize: 9, color: 'var(--text3)' }}>Avg: {avgScore}/5</span>
                        {comp.website && <span style={{ fontSize: 9, color: 'var(--text3)', display: 'flex', alignItems: 'center', gap: 2 }}><Globe size={8} /> {comp.website}</span>}
                      </div>
                    </div>
                    <button onClick={e => { e.stopPropagation(); toggleStar(comp.id); }}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: comp.starred ? '#1976D2' : 'var(--text3)', padding: 0, display: 'flex' }}>
                      {comp.starred ? <Star size={14} fill="#1976D2" /> : <StarOff size={14} />}
                    </button>
                    <button onClick={e => { e.stopPropagation(); deleteComp(comp.id); }}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}
                      onMouseEnter={e => e.currentTarget.style.color = '#C62828'}
                      onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                      <Trash2 size={12} />
                    </button>
                    {isExpanded ? <ChevronUp size={14} style={{ color: 'var(--text3)' }} /> : <ChevronDown size={14} style={{ color: 'var(--text3)' }} />}
                  </div>

                  {isExpanded && (
                    <div style={{ marginTop: 12, borderTop: '1px solid var(--border)', paddingTop: 12 }}>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(100px, 1fr))', gap: 8, marginBottom: 12 }}>
                        {DIMENSIONS.map(d => {
                          const v = comp.scores?.[d.key] || 3;
                          return (
                            <div key={d.key} style={{ textAlign: 'center' }}>
                              <div style={{ fontSize: 10, color: 'var(--text3)', fontWeight: 600 }}>{d.label}</div>
                              <div style={{ fontSize: 18, fontWeight: 800, color: v >= 4 ? '#1565C0' : v >= 3 ? '#1976D2' : '#C62828' }}>{v}</div>
                              <div style={{ height: 3, background: 'var(--bg3)', borderRadius: 3, marginTop: 4 }}>
                                <div style={{ height: '100%', width: `${(v / 5) * 100}%`, background: v >= 4 ? '#1565C0' : v >= 3 ? '#1976D2' : '#C62828', borderRadius: 3 }} />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                        {comp.strengths && (
                          <div style={{ padding: '8px 12px', background: '#1565C008', borderRadius: 8, border: '1px solid #1565C030' }}>
                            <span style={{ fontSize: 10, fontWeight: 700, color: '#1565C0', textTransform: 'uppercase' }}>Strengths</span>
                            <p style={{ fontSize: 12, color: 'var(--text2)', margin: '4px 0 0', lineHeight: 1.5 }}>{comp.strengths}</p>
                          </div>
                        )}
                        {comp.weaknesses && (
                          <div style={{ padding: '8px 12px', background: '#C6282808', borderRadius: 8, border: '1px solid #C6282830' }}>
                            <span style={{ fontSize: 10, fontWeight: 700, color: '#C62828', textTransform: 'uppercase' }}>Weaknesses</span>
                            <p style={{ fontSize: 12, color: 'var(--text2)', margin: '4px 0 0', lineHeight: 1.5 }}>{comp.weaknesses}</p>
                          </div>
                        )}
                      </div>
                      {comp.notes && (
                        <div style={{ padding: '8px 12px', background: 'var(--bg3)', borderRadius: 8, marginTop: 8 }}>
                          <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase' }}>Notes</span>
                          <p style={{ fontSize: 12, color: 'var(--text2)', margin: '4px 0 0', lineHeight: 1.5 }}>{comp.notes}</p>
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

      {/* Feature Matrix */}
      {tab === 'matrix' && (
        <div style={cardBase}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: 0 }}>Feature Comparison Matrix</h3>
            <button onClick={() => setShowAddFeature(!showAddFeature)}
              style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '5px 10px', borderRadius: 6, border: 'none', background: showAddFeature ? 'var(--bg3)' : 'var(--brand)', color: showAddFeature ? 'var(--text3)' : '#fff', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
              {showAddFeature ? 'Cancel' : <><Plus size={10} /> Feature</>}
            </button>
          </div>
          {showAddFeature && (
            <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
              <input value={featureName} onChange={e => setFeatureName(e.target.value)} placeholder="Feature name..."
                onKeyDown={e => e.key === 'Enter' && addFeature()}
                style={{ flex: 1, background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
              <button onClick={addFeature} disabled={!featureName.trim()}
                style={{ padding: '6px 14px', borderRadius: 8, border: 'none', background: featureName.trim() ? 'var(--brand)' : 'var(--bg3)', color: featureName.trim() ? '#fff' : 'var(--text3)', fontSize: 12, fontWeight: 700, cursor: featureName.trim() ? 'pointer' : 'default', fontFamily: 'inherit' }}>
                Add
              </button>
            </div>
          )}
          {data.competitors.length === 0 || data.features.length === 0 ? (
            <p style={{ color: 'var(--text3)', fontSize: 12, textAlign: 'center', padding: 20, margin: 0 }}>
              Add competitors and features to build your comparison matrix
            </p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
                <thead>
                  <tr>
                    <th style={{ textAlign: 'left', padding: '6px 8px', borderBottom: '2px solid var(--border)', color: 'var(--text3)', fontWeight: 700, fontSize: 10 }}>Feature</th>
                    {data.competitors.map(c => (
                      <th key={c.id} style={{ textAlign: 'center', padding: '6px 8px', borderBottom: '2px solid var(--border)', color: 'var(--text)', fontWeight: 700, fontSize: 10, minWidth: 80 }}>{c.name}</th>
                    ))}
                    <th style={{ width: 24 }} />
                  </tr>
                </thead>
                <tbody>
                  {data.features.map(f => (
                    <tr key={f.id}>
                      <td style={{ padding: '6px 8px', borderBottom: '1px solid var(--border)', color: 'var(--text)', fontWeight: 600 }}>{f.name}</td>
                      {data.competitors.map(c => {
                        const val = f.ratings?.[c.id];
                        const colors = { yes: '#1565C0', partial: '#1976D2', no: '#C62828' };
                        return (
                          <td key={c.id} style={{ textAlign: 'center', padding: '4px', borderBottom: '1px solid var(--border)' }}>
                            <div style={{ display: 'flex', gap: 2, justifyContent: 'center' }}>
                              {['yes', 'partial', 'no'].map(v => (
                                <button key={v} onClick={() => rateFeature(f.id, c.id, v)}
                                  style={{ width: 22, height: 22, borderRadius: 4, border: val === v ? `2px solid ${colors[v]}` : '1px solid var(--border)', background: val === v ? `${colors[v]}20` : 'transparent', color: val === v ? colors[v] : 'var(--text3)', fontSize: 8, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', textTransform: 'capitalize' }}>
                                  {v === 'yes' ? '✓' : v === 'partial' ? '~' : '✗'}
                                </button>
                              ))}
                            </div>
                          </td>
                        );
                      })}
                      <td style={{ borderBottom: '1px solid var(--border)' }}>
                        <button onClick={() => deleteFeature(f.id)}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}
                          onMouseEnter={e => e.currentTarget.style.color = '#C62828'}
                          onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                          <Trash2 size={10} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
