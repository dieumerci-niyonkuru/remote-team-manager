import { useState, useMemo } from 'react';
import { FileText, Plus, Search, Tag, Calendar, ChevronDown, ChevronUp, Trash2, Edit3, Check, X,
  Blocks, ClipboardList, Package, Palette, Settings, Users,
} from 'lucide-react';

const LS_KEY = 'rtm-decisions';
const getDecisions = () => { try { return JSON.parse(localStorage.getItem(LS_KEY) || '[]'); } catch { return []; } };
const saveDecisions = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d.slice(-100))); } catch {} };

const CATEGORIES = [
  { label: 'Architecture', color: '#0D47A1', Icon: Blocks },
  { label: 'Product', color: '#1976D2', Icon: Package },
  { label: 'Process', color: '#1565C0', Icon: Settings },
  { label: 'Design', color: '#1976D2', Icon: Palette },
  { label: 'Team', color: '#C62828', Icon: Users },
  { label: 'Other', color: '#64748b', Icon: ClipboardList },
];

export default function DecisionLog() {
  const [decisions, setDecisions] = useState(getDecisions);
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState('all');
  const [expandedId, setExpandedId] = useState(null);

  const [title, setTitle] = useState('');
  const [context, setContext] = useState('');
  const [decision, setDecision] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);

  const filtered = useMemo(() => {
    let list = [...decisions].reverse();
    if (filterCat !== 'all') list = list.filter(d => d.category === filterCat);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(d => d.title.toLowerCase().includes(q) || d.decision.toLowerCase().includes(q) || (d.context || '').toLowerCase().includes(q));
    }
    return list;
  }, [decisions, filterCat, search]);

  const handleAdd = () => {
    if (!title.trim() || !decision.trim()) return;
    const entry = {
      id: Date.now(),
      title: title.trim(),
      context: context.trim(),
      decision: decision.trim(),
      category: category.label,
      color: category.color,
      date: new Date().toISOString().split('T')[0],
    };
    const updated = [...decisions, entry];
    setDecisions(updated);
    saveDecisions(updated);
    setTitle(''); setContext(''); setDecision(''); setShowForm(false);
  };

  const handleDelete = (id) => {
    const updated = decisions.filter(d => d.id !== id);
    setDecisions(updated);
    saveDecisions(updated);
  };

  const inputStyle = {
    width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8,
    padding: '8px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box',
  };

  return (
    <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <FileText size={16} style={{ color: '#1976D2' }} />
          <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>Decision Log</span>
          <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', background: 'var(--bg3)', padding: '2px 7px', borderRadius: 6 }}>{decisions.length}</span>
        </div>
        <button onClick={() => setShowForm(!showForm)}
          style={{ background: showForm ? 'var(--bg3)' : 'var(--brand)', border: 'none', cursor: 'pointer', fontSize: 10, fontWeight: 700, color: showForm ? 'var(--text3)' : '#fff', padding: '5px 12px', borderRadius: 6, fontFamily: 'inherit' }}>
          {showForm ? 'Cancel' : '+ Record'}
        </button>
      </div>

      {showForm && (
        <div style={{ padding: '12px 14px', background: 'var(--bg3)', borderRadius: 10, marginBottom: 14, border: '1px solid var(--border)' }}>
          <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Decision title" style={{ ...inputStyle, marginBottom: 8 }} />
          <textarea value={context} onChange={e => setContext(e.target.value)} placeholder="Context / Why this decision was made..." style={{ ...inputStyle, marginBottom: 8, resize: 'vertical', minHeight: 48 }} rows={2} />
          <textarea value={decision} onChange={e => setDecision(e.target.value)} placeholder="The decision / What was decided..." style={{ ...inputStyle, marginBottom: 8, resize: 'vertical', minHeight: 48 }} rows={2} />
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
            {CATEGORIES.map((c, i) => (
              <button key={i} onClick={() => setCategory(c)}
                style={{
                  padding: '4px 10px', borderRadius: 8, cursor: 'pointer', fontSize: 11, transition: '0.15s',
                  border: category.label === c.label ? `2px solid ${c.color}` : '1px solid var(--border)',
                  background: category.label === c.label ? `${c.color}15` : 'var(--bg)',
                  color: category.label === c.label ? c.color : 'var(--text3)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4,
                }}>
                <c.Icon size={12} aria-hidden="true" style={{ verticalAlign: '-2px', flexShrink: 0 }} /> {c.label}
              </button>
            ))}
          </div>
          <button onClick={handleAdd} disabled={!title.trim() || !decision.trim()}
            style={{
              padding: '8px 16px', borderRadius: 8, border: 'none',
              background: (title.trim() && decision.trim()) ? 'var(--brand)' : 'var(--bg)',
              color: (title.trim() && decision.trim()) ? '#fff' : 'var(--text3)',
              cursor: (title.trim() && decision.trim()) ? 'pointer' : 'default',
              fontSize: 12, fontWeight: 700, fontFamily: 'inherit', display: 'flex', alignItems: 'center', gap: 6,
            }}>
            <Check size={12} /> Record Decision
          </button>
        </div>
      )}

      {/* Search and filter */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
        <div style={{ flex: 1, position: 'relative' }}>
          <Search size={12} style={{ position: 'absolute', left: 8, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search decisions..."
            style={{ ...inputStyle, paddingLeft: 26, background: 'var(--bg3)' }} />
        </div>
      </div>
      <div style={{ display: 'flex', gap: 4, marginBottom: 12, flexWrap: 'wrap' }}>
        <button onClick={() => setFilterCat('all')}
          style={{ padding: '3px 10px', borderRadius: 6, border: filterCat === 'all' ? '1px solid var(--brand)' : '1px solid var(--border)', background: filterCat === 'all' ? 'rgba(25,118,210,0.08)' : 'var(--bg3)', color: filterCat === 'all' ? 'var(--brand)' : 'var(--text3)', fontSize: 10, fontWeight: 600, cursor: 'pointer' }}>
          All
        </button>
        {CATEGORIES.map((c, i) => (
          <button key={i} onClick={() => setFilterCat(c.label)}
            style={{ padding: '3px 8px', borderRadius: 6, border: filterCat === c.label ? `1px solid ${c.color}` : '1px solid var(--border)', background: filterCat === c.label ? `${c.color}12` : 'var(--bg3)', color: filterCat === c.label ? c.color : 'var(--text3)', fontSize: 10, fontWeight: 600, cursor: 'pointer' }}>
            <c.Icon size={12} aria-hidden="true" style={{ verticalAlign: '-2px', flexShrink: 0 }} />
          </button>
        ))}
      </div>

      {/* Decisions list */}
      <div style={{ maxHeight: 300, overflowY: 'auto' }}>
        {filtered.length === 0 ? (
          <p style={{ fontSize: 12, color: 'var(--text3)', textAlign: 'center', padding: 20 }}>
            {decisions.length === 0 ? 'No decisions recorded yet' : 'No matching decisions'}
          </p>
        ) : (
          filtered.slice(0, 15).map((d) => {
            const isExpanded = expandedId === d.id;
            return (
              <div key={d.id} style={{ marginBottom: 8, background: 'var(--bg3)', borderRadius: 10, border: '1px solid var(--border)', borderLeft: `3px solid ${d.color || 'var(--brand)'}`, overflow: 'hidden' }}>
                <div onClick={() => setExpandedId(isExpanded ? null : d.id)}
                  style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px', cursor: 'pointer' }}>
                  {(() => { const I = (CATEGORIES.find(c => c.label === d.category) || CATEGORIES[CATEGORIES.length - 1]).Icon; return <I size={14} aria-hidden="true" style={{ color: d.color || 'var(--brand)', flexShrink: 0 }} />; })()}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.title}</p>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2, fontSize: 10, color: 'var(--text3)' }}>
                      <span style={{ padding: '1px 6px', background: `${d.color || 'var(--brand)'}12`, borderRadius: 4, color: d.color || 'var(--brand)', fontWeight: 600 }}>{d.category}</span>
                      <span>{d.date}</span>
                    </div>
                  </div>
                  {isExpanded ? <ChevronUp size={12} style={{ color: 'var(--text3)' }} /> : <ChevronDown size={12} style={{ color: 'var(--text3)' }} />}
                </div>
                {isExpanded && (
                  <div style={{ padding: '0 12px 10px 36px' }}>
                    {d.context && (
                      <div style={{ marginBottom: 8 }}>
                        <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Context</span>
                        <p style={{ fontSize: 12, color: 'var(--text2)', margin: '3px 0 0', lineHeight: 1.5 }}>{d.context}</p>
                      </div>
                    )}
                    <div style={{ marginBottom: 8 }}>
                      <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--brand)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Decision</span>
                      <p style={{ fontSize: 12, color: 'var(--text)', margin: '3px 0 0', lineHeight: 1.5, fontWeight: 600 }}>{d.decision}</p>
                    </div>
                    <button onClick={(e) => { e.stopPropagation(); handleDelete(d.id); }}
                      style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontSize: 10, color: '#C62828', display: 'flex', alignItems: 'center', gap: 4, padding: 0, fontFamily: 'inherit' }}>
                      <Trash2 size={10} /> Delete
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
