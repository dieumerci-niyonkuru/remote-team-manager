import { useState, useMemo } from 'react';
import {
  Scale, Plus, Trash2, ChevronDown, ChevronUp, Search, Calendar,
  Users, CheckCircle2, Clock, AlertTriangle, Eye, ThumbsUp, ThumbsDown,
  Blocks, ClipboardList, Lightbulb, MessagesSquare, Package, RefreshCw, Rocket, Settings, Target, Wrench,
} from 'lucide-react';

const LS_KEY = 'rtm-decisions';
const SEED_DECISIONS = [
  { id: 1, title: 'Adopt TypeScript for all new frontend code', status: 'decided', context: 'Growing codebase with increasing type-related bugs. Need better IDE support and refactoring confidence.', decision: 'All new React components must be written in TypeScript. Existing JS files migrated opportunistically.', participants: 'Sarah, James, Maria', date: new Date(Date.now()-14*86400000).toISOString().slice(0,10), created: Date.now()-14*86400000 },
  { id: 2, title: 'Use PostgreSQL over MongoDB for new services', status: 'implemented', context: 'Need ACID transactions for payment and billing features. Relational data model fits better.', decision: 'PostgreSQL is the default database. MongoDB remains for event logs only.', participants: 'Sarah, Alex', date: new Date(Date.now()-30*86400000).toISOString().slice(0,10), created: Date.now()-30*86400000 },
  { id: 3, title: 'Weekly async standups vs daily sync standups', status: 'discussing', context: 'Remote team across 4 time zones. Sync standups exclude APAC members.', decision: '', participants: 'Full team', date: new Date(Date.now()-3*86400000).toISOString().slice(0,10), created: Date.now()-3*86400000 },
];
// Decisions are also saved by the dashboard's Decision log card, with fewer
// fields, and the samples above have none of the counters. Fill in what's
// missing so the page never trips over an older or simpler record.
const toList = (v) => (Array.isArray(v) ? v : String(v || '').split(/[,\n]/).map(x => x.trim()).filter(Boolean));
const normalise = (d) => ({
  ...d,
  status: d.status || 'proposed',
  category: String(d.category || 'other').toLowerCase(),
  impact: d.impact || 'medium',
  votes: { up: d.votes?.up || 0, down: d.votes?.down || 0 },
  views: d.views || 0,
  owners: toList(d.owners ?? d.participants),
  alternatives: toList(d.alternatives),
  created: d.created || (d.date ? Date.parse(d.date) : Date.now()),
});
const load = () => {
  try { const d = JSON.parse(localStorage.getItem(LS_KEY)); return (d?.length ? d : SEED_DECISIONS).map(normalise); }
  catch { return SEED_DECISIONS.map(normalise); }
};
const save = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

const STATUSES = [
  { key: 'proposed', label: 'Proposed', color: '#1976D2', Icon: Lightbulb },
  { key: 'discussing', label: 'Discussing', color: '#2196F3', Icon: MessagesSquare },
  { key: 'decided', label: 'Decided', color: '#1565C0', Icon: CheckCircle2 },
  { key: 'implemented', label: 'Implemented', color: '#0D47A1', Icon: Rocket },
  { key: 'revisiting', label: 'Revisiting', color: '#C62828', Icon: RefreshCw },
  { key: 'superseded', label: 'Superseded', color: '#6b7280', Icon: Package },
];

const CATEGORIES = [
  { key: 'architecture', label: 'Architecture', color: '#2196F3', Icon: Blocks },
  { key: 'product', label: 'Product', color: '#1565C0', Icon: Package },
  { key: 'process', label: 'Process', color: '#1976D2', Icon: Settings },
  { key: 'hiring', label: 'Hiring', color: '#0D47A1', Icon: Users },
  { key: 'strategy', label: 'Strategy', color: '#C62828', Icon: Target },
  { key: 'tooling', label: 'Tooling', color: '#2196F3', Icon: Wrench },
  { key: 'other', label: 'Other', color: '#6b7280', Icon: ClipboardList },
];

const IMPACTS = [
  { key: 'high', label: 'High Impact', color: '#C62828' },
  { key: 'medium', label: 'Medium', color: '#1976D2' },
  { key: 'low', label: 'Low Impact', color: '#6b7280' },
];

export default function DecisionLog() {
  const [decisions, setDecisions] = useState(load);
  const [showNew, setShowNew] = useState(false);
  const [title, setTitle] = useState('');
  const [context, setContext] = useState('');
  const [decision, setDecision] = useState('');
  const [alternatives, setAlternatives] = useState('');
  const [category, setCategory] = useState('product');
  const [impact, setImpact] = useState('medium');
  const [owners, setOwners] = useState('');
  const [expandedId, setExpandedId] = useState(null);
  const [searchQ, setSearchQ] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterCat, setFilterCat] = useState('all');

  const persist = (next) => { setDecisions(next); save(next); };

  const addDecision = () => {
    if (!title.trim()) return;
    const dec = {
      id: Date.now(), title: title.trim(), context: context.trim(),
      decision: decision.trim(), category, impact, status: 'proposed',
      alternatives: alternatives.split('\n').map(a => a.trim()).filter(Boolean),
      owners: owners.split(',').map(o => o.trim()).filter(Boolean),
      created: Date.now(), votes: { up: 0, down: 0 }, outcome: '', views: 0,
    };
    persist([dec, ...decisions]);
    setTitle(''); setContext(''); setDecision(''); setAlternatives(''); setOwners(''); setShowNew(false);
  };

  const updateStatus = (id, status) => persist(decisions.map(d => d.id === id ? { ...d, status } : d));
  const deleteDecision = (id) => persist(decisions.filter(d => d.id !== id));
  const vote = (id, dir) => {
    persist(decisions.map(d => d.id === id ? { ...d, votes: { ...d.votes, [dir]: (d.votes[dir] || 0) + 1 } } : d));
  };
  const setOutcome = (id, outcome) => persist(decisions.map(d => d.id === id ? { ...d, outcome } : d));
  const viewDecision = (id) => persist(decisions.map(d => d.id === id ? { ...d, views: (d.views || 0) + 1 } : d));

  const filtered = useMemo(() => {
    let list = decisions;
    if (filterStatus !== 'all') list = list.filter(d => d.status === filterStatus);
    if (filterCat !== 'all') list = list.filter(d => d.category === filterCat);
    if (searchQ.trim()) {
      const q = searchQ.toLowerCase();
      list = list.filter(d => d.title.toLowerCase().includes(q) || d.context.toLowerCase().includes(q) || d.decision.toLowerCase().includes(q));
    }
    return list;
  }, [decisions, filterStatus, filterCat, searchQ]);

  const statusCounts = useMemo(() => {
    const c = {};
    STATUSES.forEach(s => { c[s.key] = decisions.filter(d => d.status === s.key).length; });
    return c;
  }, [decisions]);

  const timeAgo = (ts) => {
    const d = Date.now() - ts;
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
            <Scale size={22} style={{ color: 'var(--brand)' }} /> Decision Log
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>
            {decisions.length} decisions &middot; Track rationale, outcomes, and learnings
          </p>
        </div>
        <button onClick={() => setShowNew(!showNew)}
          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', borderRadius: 10, border: 'none', background: showNew ? 'var(--bg3)' : 'var(--brand)', color: showNew ? 'var(--text3)' : '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
          {showNew ? 'Cancel' : <><Plus size={14} /> Log Decision</>}
        </button>
      </div>

      {/* Stats */}
      <div style={{ display: 'flex', gap: 4, overflowX: 'auto', paddingBottom: 4 }}>
        <button onClick={() => setFilterStatus('all')}
          style={{ padding: '5px 10px', borderRadius: 6, border: filterStatus === 'all' ? '1px solid var(--brand)' : '1px solid var(--border)', background: filterStatus === 'all' ? 'rgba(25,118,210,0.08)' : 'transparent', color: filterStatus === 'all' ? 'var(--brand)' : 'var(--text3)', fontSize: 10, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap' }}>
          All ({decisions.length})
        </button>
        {STATUSES.map(s => statusCounts[s.key] > 0 && (
          <button key={s.key} onClick={() => setFilterStatus(filterStatus === s.key ? 'all' : s.key)}
            style={{ padding: '5px 10px', borderRadius: 6, border: filterStatus === s.key ? `1px solid ${s.color}` : '1px solid var(--border)', background: filterStatus === s.key ? `${s.color}08` : 'transparent', color: filterStatus === s.key ? s.color : 'var(--text3)', fontSize: 10, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap' }}>
            <s.Icon size={12} aria-hidden="true" style={{ verticalAlign: '-2px', flexShrink: 0 }} /> {s.label} ({statusCounts[s.key]})
          </button>
        ))}
      </div>

      {/* Search + Filter */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 200, display: 'flex', alignItems: 'center', gap: 8, background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '0 12px' }}>
          <Search size={14} style={{ color: 'var(--text3)' }} />
          <input value={searchQ} onChange={e => setSearchQ(e.target.value)} placeholder="Search decisions..."
            style={{ flex: 1, background: 'transparent', border: 'none', padding: '10px 0', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit' }} />
        </div>
        <select value={filterCat} onChange={e => setFilterCat(e.target.value)}
          style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '8px 12px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
          <option value="all">All Categories</option>
          {CATEGORIES.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
        </select>
      </div>

      {/* New Form */}
      {showNew && (
        <div style={cardBase}>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }}>Log a Decision</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 10 }}>
            <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Decision title — what was decided?"
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 14, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            <textarea value={context} onChange={e => setContext(e.target.value)} placeholder="Context — why was this decision needed?" rows={2}
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', resize: 'none', boxSizing: 'border-box' }} />
            <textarea value={decision} onChange={e => setDecision(e.target.value)} placeholder="Decision — what was chosen and why?" rows={2}
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', resize: 'none', boxSizing: 'border-box' }} />
            <textarea value={alternatives} onChange={e => setAlternatives(e.target.value)} placeholder="Alternatives considered (one per line)" rows={2}
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', resize: 'none', boxSizing: 'border-box' }} />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
              <select value={category} onChange={e => setCategory(e.target.value)}
                style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
                {CATEGORIES.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
              </select>
              <select value={impact} onChange={e => setImpact(e.target.value)}
                style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
                {IMPACTS.map(i => <option key={i.key} value={i.key}>{i.label}</option>)}
              </select>
              <input value={owners} onChange={e => setOwners(e.target.value)} placeholder="Owners (comma sep)"
                style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            </div>
          </div>
          <button onClick={addDecision} disabled={!title.trim()}
            style={{ width: '100%', padding: '10px', borderRadius: 10, border: 'none', background: title.trim() ? 'var(--brand)' : 'var(--bg3)', color: title.trim() ? '#fff' : 'var(--text3)', cursor: title.trim() ? 'pointer' : 'default', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
            Log Decision
          </button>
        </div>
      )}

      {/* List */}
      {filtered.length === 0 && (
        <div style={{ ...cardBase, textAlign: 'center', padding: 40 }}>
          <Scale size={32} style={{ color: 'var(--text3)', margin: '0 auto 8px' }} />
          <p style={{ color: 'var(--text3)', fontSize: 13, margin: 0 }}>No decisions logged yet</p>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {filtered.map(dec => {
          const st = STATUSES.find(s => s.key === dec.status) || STATUSES[0];
          const cat = CATEGORIES.find(c => c.key === dec.category) || CATEGORIES[6];
          const imp = IMPACTS.find(i => i.key === dec.impact) || IMPACTS[1];
          const isExpanded = expandedId === dec.id;
          return (
            <div key={dec.id} style={{ ...cardBase, borderLeft: `3px solid ${cat.color}` }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}
                onClick={() => { setExpandedId(isExpanded ? null : dec.id); if (!isExpanded) viewDecision(dec.id); }}>
                <st.Icon size={18} aria-hidden="true" style={{ flexShrink: 0 }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{dec.title}</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2, flexWrap: 'wrap' }}>
                    <span style={pillStyle(st.color)}>{st.label}</span>
                    <span style={pillStyle(cat.color)}><cat.Icon size={12} aria-hidden="true" style={{ verticalAlign: '-2px', flexShrink: 0 }} /> {cat.label}</span>
                    <span style={pillStyle(imp.color)}>{imp.label}</span>
                    <span style={{ fontSize: 9, color: 'var(--text3)' }}>{timeAgo(dec.created)}</span>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  <button onClick={e => { e.stopPropagation(); vote(dec.id, 'up'); }}
                    style={{ display: 'flex', alignItems: 'center', gap: 2, padding: '3px 6px', borderRadius: 4, border: '1px solid var(--border)', background: 'transparent', cursor: 'pointer', color: 'var(--text3)', fontSize: 10, fontFamily: 'inherit' }}>
                    <ThumbsUp size={10} /> {dec.votes.up || 0}
                  </button>
                  <button onClick={e => { e.stopPropagation(); vote(dec.id, 'down'); }}
                    style={{ display: 'flex', alignItems: 'center', gap: 2, padding: '3px 6px', borderRadius: 4, border: '1px solid var(--border)', background: 'transparent', cursor: 'pointer', color: 'var(--text3)', fontSize: 10, fontFamily: 'inherit' }}>
                    <ThumbsDown size={10} /> {dec.votes.down || 0}
                  </button>
                </div>
                <select value={dec.status} onChange={e => { e.stopPropagation(); updateStatus(dec.id, e.target.value); }}
                  onClick={e => e.stopPropagation()}
                  style={{ background: `${st.color}14`, border: `1px solid ${st.color}44`, borderRadius: 6, padding: '3px 8px', color: st.color, fontSize: 9, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', outline: 'none' }}>
                  {STATUSES.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
                </select>
                <button onClick={e => { e.stopPropagation(); deleteDecision(dec.id); }}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}
                  onMouseEnter={e => e.currentTarget.style.color = '#C62828'}
                  onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                  <Trash2 size={12} />
                </button>
                {isExpanded ? <ChevronUp size={14} style={{ color: 'var(--text3)' }} /> : <ChevronDown size={14} style={{ color: 'var(--text3)' }} />}
              </div>

              {isExpanded && (
                <div style={{ marginTop: 12, borderTop: '1px solid var(--border)', paddingTop: 12 }}>
                  {dec.owners.length > 0 && (
                    <div style={{ display: 'flex', gap: 4, marginBottom: 8 }}>
                      <Users size={12} style={{ color: 'var(--text3)' }} />
                      {dec.owners.map(o => <span key={o} style={{ fontSize: 10, fontWeight: 600, padding: '2px 8px', borderRadius: 20, background: 'var(--bg3)', color: 'var(--text3)' }}>{o}</span>)}
                    </div>
                  )}

                  {dec.context && (
                    <div style={{ marginBottom: 10 }}>
                      <h4 style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', margin: '0 0 4px', textTransform: 'uppercase' }}>Context</h4>
                      <p style={{ fontSize: 12, color: 'var(--text2)', margin: 0, lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{dec.context}</p>
                    </div>
                  )}

                  {dec.decision && (
                    <div style={{ marginBottom: 10, padding: '10px', background: '#1565C010', borderRadius: 8, border: '1px solid #1565C030' }}>
                      <h4 style={{ fontSize: 11, fontWeight: 700, color: '#1565C0', margin: '0 0 4px', textTransform: 'uppercase' }}>Decision</h4>
                      <p style={{ fontSize: 12, color: 'var(--text)', margin: 0, lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{dec.decision}</p>
                    </div>
                  )}

                  {dec.alternatives.length > 0 && (
                    <div style={{ marginBottom: 10 }}>
                      <h4 style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', margin: '0 0 4px', textTransform: 'uppercase' }}>Alternatives Considered</h4>
                      {dec.alternatives.map((alt, i) => (
                        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 0' }}>
                          <span style={{ fontSize: 11, color: 'var(--text3)' }}>•</span>
                          <span style={{ fontSize: 12, color: 'var(--text2)' }}>{alt}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div>
                    <h4 style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', margin: '0 0 4px', textTransform: 'uppercase' }}>Outcome / Follow-up</h4>
                    <textarea value={dec.outcome || ''} onChange={e => setOutcome(dec.id, e.target.value)}
                      placeholder="What happened after? Was this the right call?" rows={2}
                      style={{ width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 6, padding: '8px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', resize: 'none', boxSizing: 'border-box', lineHeight: 1.6 }} />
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
