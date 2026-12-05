import React, { useState, useMemo } from 'react';
import {
  History, Plus, Trash2, ChevronDown, ChevronUp, Rocket, Bug, Wrench,
  Sparkles, AlertTriangle, Tag, Calendar, User, Eye, Heart
} from 'lucide-react';

const LS_KEY = 'rtm-changelog';
const SEED_CHANGELOG = [
  { id: 1, version: '2.1.0', title: 'Real-time Chat & Video Calls', category: 'feature', description: 'Added WebSocket-powered chat with channels, threads, reactions, and WebRTC video conferencing with screen sharing.', author: 'Engineering Team', date: new Date(Date.now()-3*86400000).toISOString().slice(0,10), created: Date.now()-3*86400000 },
  { id: 2, version: '2.0.1', title: 'Auth Token Refresh Fix', category: 'bugfix', description: 'Fixed an issue where expired tokens caused silent logouts. Sessions now refresh automatically.', author: 'James Wilson', date: new Date(Date.now()-7*86400000).toISOString().slice(0,10), created: Date.now()-7*86400000 },
  { id: 3, version: '2.0.0', title: 'Platform Redesign with Blue Palette', category: 'improvement', description: 'Complete UI overhaul with unified blue brand palette, dark mode support, and responsive layout improvements.', author: 'Design Team', date: new Date(Date.now()-14*86400000).toISOString().slice(0,10), created: Date.now()-14*86400000 },
  { id: 4, version: '1.9.0', title: 'OKR & Sprint Planning', category: 'feature', description: 'New Objectives & Key Results tracking and Sprint Planning board with velocity charts.', author: 'Sarah Chen', date: new Date(Date.now()-21*86400000).toISOString().slice(0,10), created: Date.now()-21*86400000 },
  { id: 5, version: '1.8.5', title: 'Database Migration Performance', category: 'maintenance', description: 'Optimized database migrations to run 3x faster. Reduced deployment downtime from 90s to 30s.', author: 'Maria Garcia', date: new Date(Date.now()-30*86400000).toISOString().slice(0,10), created: Date.now()-30*86400000 },
];
const load = () => { try { const d = JSON.parse(localStorage.getItem(LS_KEY)); return d?.length ? d : SEED_CHANGELOG; } catch { return SEED_CHANGELOG; } };
const save = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

const CATEGORIES = [
  { key: 'feature', label: 'New Feature', color: '#10b981', icon: <Sparkles size={14} /> },
  { key: 'improvement', label: 'Improvement', color: '#3b82f6', icon: <Rocket size={14} /> },
  { key: 'bugfix', label: 'Bug Fix', color: '#ef4444', icon: <Bug size={14} /> },
  { key: 'maintenance', label: 'Maintenance', color: '#6b7280', icon: <Wrench size={14} /> },
  { key: 'breaking', label: 'Breaking Change', color: '#f59e0b', icon: <AlertTriangle size={14} /> },
];

export default function Changelog() {
  const [entries, setEntries] = useState(load);
  const [showNew, setShowNew] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('feature');
  const [version, setVersion] = useState('');
  const [expandedId, setExpandedId] = useState(null);
  const [filterCat, setFilterCat] = useState('all');
  const [searchQ, setSearchQ] = useState('');

  const persist = (next) => { setEntries(next); save(next); };

  const addEntry = () => {
    if (!title.trim()) return;
    const entry = {
      id: Date.now(), title: title.trim(), description: description.trim(),
      category, version: version.trim(), created: Date.now(), reactions: {}, views: 0,
    };
    persist([entry, ...entries]);
    setTitle(''); setDescription(''); setVersion(''); setShowNew(false);
  };

  const deleteEntry = (id) => persist(entries.filter(e => e.id !== id));
  const react = (id, emoji) => {
    persist(entries.map(e => {
      if (e.id !== id) return e;
      const r = { ...e.reactions };
      r[emoji] = (r[emoji] || 0) + 1;
      return { ...e, reactions: r };
    }));
  };
  const view = (id) => persist(entries.map(e => e.id === id ? { ...e, views: (e.views || 0) + 1 } : e));

  const filtered = useMemo(() => {
    let list = entries;
    if (filterCat !== 'all') list = list.filter(e => e.category === filterCat);
    if (searchQ.trim()) {
      const q = searchQ.toLowerCase();
      list = list.filter(e => e.title.toLowerCase().includes(q) || e.description.toLowerCase().includes(q) || (e.version || '').toLowerCase().includes(q));
    }
    return list;
  }, [entries, filterCat, searchQ]);

  const catCounts = useMemo(() => {
    const c = {};
    CATEGORIES.forEach(cat => { c[cat.key] = entries.filter(e => e.category === cat.key).length; });
    return c;
  }, [entries]);

  const timeAgo = (ts) => {
    const d = Date.now() - ts;
    if (d < 60000) return 'just now';
    if (d < 3600000) return `${Math.floor(d / 60000)}m ago`;
    if (d < 86400000) return `${Math.floor(d / 3600000)}h ago`;
    if (d < 604800000) return `${Math.floor(d / 86400000)}d ago`;
    return new Date(ts).toLocaleDateString();
  };

  const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
  const pillStyle = (c) => ({ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: `${c}14`, color: c });

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <History size={22} style={{ color: 'var(--brand)' }} /> Changelog
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>
            {entries.length} entries &middot; Keep the team informed on what shipped
          </p>
        </div>
        <button onClick={() => setShowNew(!showNew)}
          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', borderRadius: 10, border: 'none', background: showNew ? 'var(--bg3)' : 'var(--brand)', color: showNew ? 'var(--text3)' : '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
          {showNew ? 'Cancel' : <><Plus size={14} /> New Entry</>}
        </button>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(100px, 1fr))', gap: 8 }}>
        {CATEGORIES.map(cat => (
          <div key={cat.key} style={{ ...cardBase, padding: '10px 12px', borderTop: `3px solid ${cat.color}`, cursor: 'pointer', opacity: filterCat === cat.key ? 1 : 0.7 }}
            onClick={() => setFilterCat(filterCat === cat.key ? 'all' : cat.key)}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <span style={{ color: cat.color }}>{cat.icon}</span>
              <span style={{ fontSize: 16, fontWeight: 800, color: 'var(--text)' }}>{catCounts[cat.key] || 0}</span>
            </div>
            <div style={{ fontSize: 10, color: 'var(--text3)', fontWeight: 600 }}>{cat.label}</div>
          </div>
        ))}
      </div>

      {/* Search */}
      <input value={searchQ} onChange={e => setSearchQ(e.target.value)} placeholder="Search changelog..."
        style={{ width: '100%', background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '10px 14px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />

      {/* New Entry */}
      {showNew && (
        <div style={cardBase}>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }}>New Changelog Entry</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 10 }}>
            <input value={title} onChange={e => setTitle(e.target.value)} placeholder="What changed?"
              style={{ gridColumn: '1 / -1', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 14, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            <textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Details..."
              rows={3} style={{ gridColumn: '1 / -1', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', resize: 'none', boxSizing: 'border-box' }} />
            <select value={category} onChange={e => setCategory(e.target.value)}
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
              {CATEGORIES.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
            </select>
            <input value={version} onChange={e => setVersion(e.target.value)} placeholder="Version (e.g. v2.1.0)"
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
          </div>
          <button onClick={addEntry} disabled={!title.trim()}
            style={{ width: '100%', padding: '10px', borderRadius: 10, border: 'none', background: title.trim() ? 'var(--brand)' : 'var(--bg3)', color: title.trim() ? '#fff' : 'var(--text3)', cursor: title.trim() ? 'pointer' : 'default', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
            Publish Entry
          </button>
        </div>
      )}

      {/* Timeline */}
      {filtered.length === 0 && (
        <div style={{ ...cardBase, textAlign: 'center', padding: 40 }}>
          <History size={32} style={{ color: 'var(--text3)', margin: '0 auto 8px' }} />
          <p style={{ color: 'var(--text3)', fontSize: 13, margin: 0 }}>No entries found</p>
        </div>
      )}

      <div style={{ position: 'relative' }}>
        {filtered.length > 0 && <div style={{ position: 'absolute', left: 15, top: 0, bottom: 0, width: 2, background: 'var(--border)' }} />}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {filtered.map(entry => {
            const cat = CATEGORIES.find(c => c.key === entry.category) || CATEGORIES[0];
            const isExpanded = expandedId === entry.id;
            return (
              <div key={entry.id} style={{ display: 'flex', gap: 12, paddingLeft: 6 }}>
                <div style={{ width: 20, height: 20, borderRadius: '50%', background: cat.color, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 14, zIndex: 1 }}>
                  <span style={{ color: '#fff', display: 'flex' }}>{React.cloneElement(cat.icon, { size: 10 })}</span>
                </div>
                <div style={{ flex: 1, ...cardBase }}
                  onClick={() => { setExpandedId(isExpanded ? null : entry.id); if (!isExpanded) view(entry.id); }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{entry.title}</span>
                        {entry.version && <span style={{ ...pillStyle('#6b7280'), display: 'flex', alignItems: 'center', gap: 3 }}><Tag size={8} />{entry.version}</span>}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 3 }}>
                        <span style={pillStyle(cat.color)}>{cat.label}</span>
                        <span style={{ fontSize: 10, color: 'var(--text3)', display: 'flex', alignItems: 'center', gap: 3 }}>
                          <Calendar size={9} /> {timeAgo(entry.created)}
                        </span>
                        <span style={{ fontSize: 10, color: 'var(--text3)', display: 'flex', alignItems: 'center', gap: 3 }}>
                          <Eye size={9} /> {entry.views || 0}
                        </span>
                      </div>
                    </div>
                    <button onClick={e => { e.stopPropagation(); deleteEntry(entry.id); }}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}
                      onMouseEnter={e => e.currentTarget.style.color = '#ef4444'}
                      onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                      <Trash2 size={12} />
                    </button>
                    {isExpanded ? <ChevronUp size={14} style={{ color: 'var(--text3)' }} /> : <ChevronDown size={14} style={{ color: 'var(--text3)' }} />}
                  </div>
                  {isExpanded && entry.description && (
                    <p style={{ fontSize: 12, color: 'var(--text2)', margin: '10px 0 0', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{entry.description}</p>
                  )}
                  {isExpanded && (
                    <div style={{ display: 'flex', gap: 4, marginTop: 8 }}>
                      {['👍', '🎉', '❤️', '🚀', '👀'].map(emoji => (
                        <button key={emoji} onClick={e => { e.stopPropagation(); react(entry.id, emoji); }}
                          style={{ padding: '3px 8px', borderRadius: 20, border: '1px solid var(--border)', background: entry.reactions[emoji] ? 'rgba(25,118,210,0.08)' : 'transparent', cursor: 'pointer', fontSize: 12, display: 'flex', alignItems: 'center', gap: 3 }}>
                          {emoji} {entry.reactions[emoji] ? <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--brand)' }}>{entry.reactions[emoji]}</span> : null}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
