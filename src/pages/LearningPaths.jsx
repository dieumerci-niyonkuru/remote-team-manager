import { useState, useMemo } from 'react';
import {
  GraduationCap, Plus, Trash2, Check, ChevronDown, ChevronUp,
  BookOpen, Award, Clock, Users, Star, ExternalLink, TrendingUp, Flame,
  BarChart3, Clapperboard, Crown, FileText, Hammer, Laptop, Library, Lock, MessagesSquare, Package, Palette, Video,
} from 'lucide-react';

const LS_KEY = 'rtm-learning';
const SEED_LEARNING = { paths: [
  { id: 1, title: 'React Advanced Patterns', description: 'Compound components, render props, custom hooks', category: 'engineering', difficulty: 'advanced', items: [
    { id: 101, title: 'Compound Components', type: 'article', duration: '20 min' },
    { id: 102, title: 'Custom Hook Patterns', type: 'video', duration: '45 min' },
    { id: 103, title: 'React Performance', type: 'course', duration: '2 hrs' },
  ], created: Date.now()-30*86400000 },
  { id: 2, title: 'DevOps Fundamentals', description: 'CI/CD, Docker, Kubernetes basics', category: 'engineering', difficulty: 'intermediate', items: [
    { id: 201, title: 'Docker Essentials', type: 'course', duration: '3 hrs' },
    { id: 202, title: 'GitHub Actions CI/CD', type: 'tutorial', duration: '1 hr' },
  ], created: Date.now()-45*86400000 },
  { id: 3, title: 'Technical Writing', description: 'Write clear docs, ADRs, and RFCs', category: 'general', difficulty: 'beginner', items: [
    { id: 301, title: 'Writing Good Documentation', type: 'article', duration: '15 min' },
    { id: 302, title: 'ADR Templates', type: 'template', duration: '10 min' },
  ], created: Date.now()-60*86400000 },
], completions: { 101: true, 201: true } };
const load = () => { try { const d = JSON.parse(localStorage.getItem(LS_KEY)); return d && d.paths?.length ? d : SEED_LEARNING; } catch { return SEED_LEARNING; } };
const save = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

const CATEGORIES = [
  { key: 'engineering', label: 'Engineering', color: '#2196F3', Icon: Laptop },
  { key: 'design', label: 'Design', color: '#0D47A1', Icon: Palette },
  { key: 'product', label: 'Product', color: '#1565C0', Icon: Package },
  { key: 'leadership', label: 'Leadership', color: '#1976D2', Icon: Crown },
  { key: 'data', label: 'Data & Analytics', color: '#2196F3', Icon: BarChart3 },
  { key: 'security', label: 'Security', color: '#C62828', Icon: Lock },
  { key: 'soft_skills', label: 'Soft Skills', color: '#2196F3', Icon: MessagesSquare },
  { key: 'other', label: 'Other', color: '#6b7280', Icon: Library },
];

const LEVELS = [
  { key: 'beginner', label: 'Beginner', color: '#1565C0' },
  { key: 'intermediate', label: 'Intermediate', color: '#2196F3' },
  { key: 'advanced', label: 'Advanced', color: '#0D47A1' },
  { key: 'expert', label: 'Expert', color: '#C62828' },
];

const TEMPLATES = [
  { name: 'React Mastery', category: 'engineering', level: 'intermediate', items: [
    { title: 'React Fundamentals', type: 'course', duration: 120 },
    { title: 'Hooks Deep Dive', type: 'course', duration: 90 },
    { title: 'State Management (Zustand)', type: 'article', duration: 30 },
    { title: 'Build a Full App', type: 'project', duration: 300 },
    { title: 'React Performance', type: 'course', duration: 60 },
  ]},
  { name: 'Team Leadership', category: 'leadership', level: 'intermediate', items: [
    { title: 'Giving Effective Feedback', type: 'course', duration: 45 },
    { title: 'Running 1:1 Meetings', type: 'article', duration: 20 },
    { title: 'Conflict Resolution', type: 'course', duration: 60 },
    { title: 'Delegation Framework', type: 'article', duration: 15 },
    { title: 'Practice Session', type: 'project', duration: 120 },
  ]},
  { name: 'Data-Driven Decisions', category: 'data', level: 'beginner', items: [
    { title: 'Intro to Analytics', type: 'course', duration: 60 },
    { title: 'SQL Basics', type: 'course', duration: 90 },
    { title: 'Dashboard Design', type: 'article', duration: 30 },
    { title: 'Build a Report', type: 'project', duration: 120 },
  ]},
];

const ITEM_TYPES = [
  { key: 'course', label: 'Course', Icon: Video },
  { key: 'article', label: 'Article', Icon: FileText },
  { key: 'project', label: 'Project', Icon: Hammer },
  { key: 'certification', label: 'Certification', Icon: Award },
  { key: 'book', label: 'Book', Icon: BookOpen },
  { key: 'video', label: 'Video', Icon: Clapperboard },
];

export default function LearningPaths() {
  const [data, setData] = useState(load);
  const [showNew, setShowNew] = useState(false);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('engineering');
  const [level, setLevel] = useState('beginner');
  const [items, setItems] = useState([]);
  const [newItem, setNewItem] = useState('');
  const [newItemType, setNewItemType] = useState('course');
  const [newDuration, setNewDuration] = useState('60');
  const [expandedId, setExpandedId] = useState(null);
  const [filterCat, setFilterCat] = useState('all');
  const [tab, setTab] = useState('paths');

  const persist = (next) => { setData(next); save(next); };

  const fromTemplate = (tpl) => {
    setName(tpl.name); setCategory(tpl.category); setLevel(tpl.level);
    setItems(tpl.items.map((it, i) => ({ ...it, id: Date.now() + i })));
    setShowNew(true);
  };

  const addItem = () => {
    if (!newItem.trim()) return;
    setItems([...items, { id: Date.now(), title: newItem.trim(), type: newItemType, duration: parseInt(newDuration) || 60 }]);
    setNewItem('');
  };

  const removeItem = (id) => setItems(items.filter(i => i.id !== id));

  const createPath = () => {
    if (!name.trim() || items.length === 0) return;
    const path = { id: Date.now(), name: name.trim(), category, level, items, created: Date.now() };
    persist({ ...data, paths: [path, ...data.paths] });
    setName(''); setItems([]); setShowNew(false);
  };

  const deletePath = (id) => {
    const c = { ...data.completions };
    delete c[id];
    persist({ ...data, paths: data.paths.filter(p => p.id !== id), completions: c });
  };

  const toggleComplete = (pathId, itemId) => {
    const c = { ...data.completions };
    if (!c[pathId]) c[pathId] = {};
    c[pathId][itemId] = !c[pathId][itemId];
    persist({ ...data, completions: c });
  };

  const getPathProgress = (path) => {
    const comps = data.completions[path.id] || {};
    const done = path.items.filter(it => comps[it.id]).length;
    return { done, total: path.items.length, pct: path.items.length > 0 ? Math.round((done / path.items.length) * 100) : 0 };
  };

  const filtered = useMemo(() => {
    let list = data.paths;
    if (filterCat !== 'all') list = list.filter(p => p.category === filterCat);
    return list;
  }, [data.paths, filterCat]);

  const totalPaths = data.paths.length;
  const completedPaths = data.paths.filter(p => getPathProgress(p).pct === 100).length;
  const totalItems = data.paths.reduce((s, p) => s + p.items.length, 0);
  const completedItems = data.paths.reduce((s, p) => s + getPathProgress(p).done, 0);
  const totalHours = Math.round(data.paths.reduce((s, p) => s + p.items.reduce((a, it) => a + (it.duration || 0), 0), 0) / 60);
  const completedHours = Math.round(data.paths.reduce((s, p) => {
    const comps = data.completions[p.id] || {};
    return s + p.items.filter(it => comps[it.id]).reduce((a, it) => a + (it.duration || 0), 0);
  }, 0) / 60);

  const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
  const pillStyle = (c) => ({ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: `${c}14`, color: c });

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <GraduationCap size={22} style={{ color: 'var(--brand)' }} /> Learning Paths
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>
            {totalPaths} paths &middot; {completedItems}/{totalItems} items &middot; {completedHours}/{totalHours}h invested
          </p>
        </div>
        <button onClick={() => setShowNew(!showNew)}
          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', borderRadius: 10, border: 'none', background: showNew ? 'var(--bg3)' : 'var(--brand)', color: showNew ? 'var(--text3)' : '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
          {showNew ? 'Cancel' : <><Plus size={14} /> Create Path</>}
        </button>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 8 }}>
        {[
          { label: 'Paths Completed', value: `${completedPaths}/${totalPaths}`, icon: <Award size={14} />, color: '#1565C0' },
          { label: 'Items Done', value: `${completedItems}/${totalItems}`, icon: <Check size={14} />, color: '#2196F3' },
          { label: 'Hours Invested', value: `${completedHours}h`, icon: <Clock size={14} />, color: '#0D47A1' },
          { label: 'Completion', value: totalItems > 0 ? `${Math.round((completedItems / totalItems) * 100)}%` : '0%', icon: <TrendingUp size={14} />, color: '#1976D2' },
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

      {/* Category filter */}
      <div style={{ display: 'flex', gap: 4, overflowX: 'auto', paddingBottom: 4 }}>
        <button onClick={() => setFilterCat('all')}
          style={{ padding: '5px 10px', borderRadius: 6, border: filterCat === 'all' ? '1px solid var(--brand)' : '1px solid var(--border)', background: filterCat === 'all' ? 'rgba(25,118,210,0.08)' : 'transparent', color: filterCat === 'all' ? 'var(--brand)' : 'var(--text3)', fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap' }}>
          All
        </button>
        {CATEGORIES.map(c => (
          <button key={c.key} onClick={() => setFilterCat(filterCat === c.key ? 'all' : c.key)}
            style={{ padding: '5px 10px', borderRadius: 6, border: filterCat === c.key ? `1px solid ${c.color}` : '1px solid var(--border)', background: filterCat === c.key ? `${c.color}08` : 'transparent', color: filterCat === c.key ? c.color : 'var(--text3)', fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap' }}>
            <c.Icon size={12} aria-hidden="true" style={{ verticalAlign: '-2px', flexShrink: 0 }} /> {c.label}
          </button>
        ))}
      </div>

      {/* Templates */}
      {showNew && (
        <div>
          <h3 style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', margin: '0 0 8px', textTransform: 'uppercase' }}>Start from Template</h3>
          <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4 }}>
            {TEMPLATES.map(tpl => {
              const cat = CATEGORIES.find(c => c.key === tpl.category);
              return (
                <button key={tpl.name} onClick={() => fromTemplate(tpl)}
                  style={{ ...cardBase, padding: '10px 14px', minWidth: 160, flexShrink: 0, cursor: 'pointer', textAlign: 'left', borderTop: `3px solid ${cat?.color}` }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)' }}>{tpl.name}</div>
                  <div style={{ fontSize: 10, color: 'var(--text3)', marginTop: 2 }}>{tpl.items.length} items{cat ? ` · ${cat.label}` : ''}</div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Create Form */}
      {showNew && (
        <div style={cardBase}>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }}>New Learning Path</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 10 }}>
            <input value={name} onChange={e => setName(e.target.value)} placeholder="Path name..."
              style={{ gridColumn: '1 / -1', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 14, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            <select value={category} onChange={e => setCategory(e.target.value)}
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
              {CATEGORIES.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
            </select>
            <select value={level} onChange={e => setLevel(e.target.value)}
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
              {LEVELS.map(l => <option key={l.key} value={l.key}>{l.label}</option>)}
            </select>
          </div>

          <h4 style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', margin: '0 0 6px', textTransform: 'uppercase' }}>Items ({items.length})</h4>
          {items.map((it, i) => {
            const itType = ITEM_TYPES.find(t => t.key === it.type);
            return (
              <div key={it.id} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 8px', background: 'var(--bg3)', borderRadius: 6, marginBottom: 3 }}>
                <span style={{ fontSize: 11, color: 'var(--text3)', minWidth: 16 }}>{i + 1}.</span>
                {itType && <itType.Icon size={12} aria-hidden="true" style={{ flexShrink: 0 }} />}
                <span style={{ flex: 1, fontSize: 12, color: 'var(--text)' }}>{it.title}</span>
                <span style={{ fontSize: 9, color: 'var(--text3)' }}>{it.duration}m</span>
                <button onClick={() => removeItem(it.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}><Trash2 size={10} /></button>
              </div>
            );
          })}
          <div style={{ display: 'flex', gap: 4, marginTop: 6 }}>
            <input value={newItem} onChange={e => setNewItem(e.target.value)} placeholder="Add item..."
              onKeyDown={e => e.key === 'Enter' && addItem()}
              style={{ flex: 1, background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 6, padding: '6px 8px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            <select value={newItemType} onChange={e => setNewItemType(e.target.value)}
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 6, padding: '6px 8px', color: 'var(--text)', fontSize: 10, fontFamily: 'inherit', outline: 'none' }}>
              {ITEM_TYPES.map(t => <option key={t.key} value={t.key}>{t.label}</option>)}
            </select>
            <input value={newDuration} onChange={e => setNewDuration(e.target.value)} placeholder="min" type="number" style={{ width: 50, background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 6, padding: '6px', color: 'var(--text)', fontSize: 10, outline: 'none', fontFamily: 'inherit', textAlign: 'center', boxSizing: 'border-box' }} />
            <button onClick={addItem} style={{ background: 'var(--brand)', border: 'none', borderRadius: 6, padding: '6px 10px', color: '#fff', cursor: 'pointer', fontSize: 10, fontWeight: 700, fontFamily: 'inherit' }}>Add</button>
          </div>

          <button onClick={createPath} disabled={!name.trim() || items.length === 0}
            style={{ width: '100%', marginTop: 10, padding: '10px', borderRadius: 10, border: 'none', background: name.trim() && items.length > 0 ? 'var(--brand)' : 'var(--bg3)', color: name.trim() && items.length > 0 ? '#fff' : 'var(--text3)', cursor: name.trim() && items.length > 0 ? 'pointer' : 'default', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
            Create Learning Path
          </button>
        </div>
      )}

      {/* Paths */}
      {filtered.length === 0 && (
        <div style={{ ...cardBase, textAlign: 'center', padding: 40 }}>
          <GraduationCap size={32} style={{ color: 'var(--text3)', margin: '0 auto 8px' }} />
          <p style={{ color: 'var(--text3)', fontSize: 13, margin: 0 }}>No learning paths — create one or use a template</p>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {filtered.map(path => {
          const cat = CATEGORIES.find(c => c.key === path.category) || CATEGORIES[7];
          const lvl = LEVELS.find(l => l.key === path.level) || LEVELS[0];
          const prog = getPathProgress(path);
          const isExpanded = expandedId === path.id;
          const totalMin = path.items.reduce((s, it) => s + (it.duration || 0), 0);
          return (
            <div key={path.id} style={{ ...cardBase, borderLeft: `3px solid ${cat.color}` }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}
                onClick={() => setExpandedId(isExpanded ? null : path.id)}>
                <cat.Icon size={18} aria-hidden="true" style={{ flexShrink: 0 }} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{path.name}</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
                    <span style={pillStyle(cat.color)}>{cat.label}</span>
                    <span style={pillStyle(lvl.color)}>{lvl.label}</span>
                    <span style={{ fontSize: 9, color: 'var(--text3)' }}>{path.items.length} items · {Math.round(totalMin / 60)}h</span>
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 16, fontWeight: 800, color: prog.pct === 100 ? '#1565C0' : 'var(--brand)' }}>{prog.pct}%</div>
                  <div style={{ fontSize: 9, color: 'var(--text3)' }}>{prog.done}/{prog.total}</div>
                </div>
                {prog.pct === 100 && <Award size={16} style={{ color: '#1976D2' }} />}
                <button onClick={e => { e.stopPropagation(); deletePath(path.id); }}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}
                  onMouseEnter={e => e.currentTarget.style.color = '#C62828'}
                  onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                  <Trash2 size={12} />
                </button>
                {isExpanded ? <ChevronUp size={14} style={{ color: 'var(--text3)' }} /> : <ChevronDown size={14} style={{ color: 'var(--text3)' }} />}
              </div>
              <div style={{ height: 4, background: 'var(--bg3)', borderRadius: 2, overflow: 'hidden', marginTop: 8 }}>
                <div style={{ height: '100%', width: `${prog.pct}%`, background: prog.pct === 100 ? '#1565C0' : cat.color, borderRadius: 2, transition: 'width 0.3s' }} />
              </div>

              {isExpanded && (
                <div style={{ marginTop: 12 }}>
                  {path.items.map((it, i) => {
                    const itType = ITEM_TYPES.find(t => t.key === it.type);
                    const done = data.completions[path.id]?.[it.id];
                    return (
                      <div key={it.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', background: done ? 'var(--bg3)' : 'var(--bg)', borderRadius: 6, marginBottom: 3, opacity: done ? 0.7 : 1 }}>
                        <button onClick={() => toggleComplete(path.id, it.id)}
                          style={{ width: 20, height: 20, borderRadius: 6, border: done ? '2px solid #1565C0' : '2px solid var(--border)', background: done ? '#1565C0' : 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, padding: 0 }}>
                          {done && <Check size={12} style={{ color: '#fff' }} />}
                        </button>
                        <span style={{ fontSize: 11, color: 'var(--text3)', minWidth: 16 }}>{i + 1}.</span>
                        {itType && <itType.Icon size={13} aria-hidden="true" style={{ flexShrink: 0 }} />}
                        <span style={{ flex: 1, fontSize: 13, fontWeight: 600, color: done ? 'var(--text3)' : 'var(--text)', textDecoration: done ? 'line-through' : 'none' }}>{it.title}</span>
                        <span style={pillStyle('#6b7280')}>{itType?.label}</span>
                        <span style={{ fontSize: 10, color: 'var(--text3)', display: 'flex', alignItems: 'center', gap: 2 }}><Clock size={9} /> {it.duration}m</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
