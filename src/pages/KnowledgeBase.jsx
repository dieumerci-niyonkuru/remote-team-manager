import { useState, useMemo } from 'react';
import {
  Brain, Plus, Trash2, Search, Tag, Star, StarOff, Edit3, Check, X,
  ChevronDown, ChevronUp, BookOpen, Lightbulb, MessageSquare, Code,
  FileText, Archive, Clock, Eye,
  Blocks, ClipboardList, Laptop, Library, Settings, Wrench,
  CircleHelp, Vote,
} from 'lucide-react';

const LS_KEY = 'rtm-knowledge';
const SEED_KB = [
  { id: 1, title: 'REST API Pagination Pattern', content: 'Use cursor-based pagination for large datasets. Include `next_cursor` in response.\n\n```\nGET /api/items?cursor=abc&limit=20\n```\n\nReturn: `{ data: [...], next_cursor: "def" }`', category: 'architecture', tags: ['api', 'backend'], starred: true, views: 24, created: Date.now()-7*86400000 },
  { id: 2, title: 'Why we chose WebSockets over SSE', content: 'Decision: Use WebSockets for real-time features.\n\nReason: We need bidirectional communication for chat and presence. SSE is server-to-client only.\n\nTrade-off: More complex connection management, but enables typing indicators and live cursors.', category: 'decision', tags: ['architecture', 'real-time'], starred: false, views: 18, created: Date.now()-14*86400000 },
  { id: 3, title: 'Debugging Production Memory Leaks', content: '1. Take heap snapshot with `--inspect`\n2. Compare snapshots over time\n3. Look for growing retained sizes\n4. Common causes: unclosed event listeners, circular references in closures', category: 'troubleshooting', tags: ['debugging', 'node'], starred: false, views: 12, created: Date.now()-21*86400000 },
  { id: 4, title: 'Onboarding Checklist for New Devs', content: '- [ ] Clone repo and run setup script\n- [ ] Get access to staging environment\n- [ ] Read architecture overview in Wiki\n- [ ] Pair with buddy on first PR\n- [ ] Join #engineering channel', category: 'process', tags: ['onboarding', 'team'], starred: true, views: 31, created: Date.now()-30*86400000 },
];
const getData = () => { try { const d = JSON.parse(localStorage.getItem(LS_KEY)); return d?.length ? d : SEED_KB; } catch { return SEED_KB; } };
const saveData = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

const CATEGORIES = [
  { key: 'decision', label: 'Decision', Icon: Vote, color: '#2196F3' },
  { key: 'architecture', label: 'Architecture', Icon: Blocks, color: '#0D47A1' },
  { key: 'process', label: 'Process', Icon: Settings, color: '#1565C0' },
  { key: 'learning', label: 'Learning', Icon: Library, color: '#1976D2' },
  { key: 'troubleshooting', label: 'Troubleshooting', Icon: Wrench, color: '#C62828' },
  { key: 'snippet', label: 'Code Snippet', Icon: Laptop, color: '#2196F3' },
  { key: 'faq', label: 'FAQ', Icon: CircleHelp, color: '#2196F3' },
  { key: 'other', label: 'Other', Icon: ClipboardList, color: '#6b7280' },
];

export default function KnowledgeBase() {
  const [items, setItems] = useState(getData);
  const [showNew, setShowNew] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState('decision');
  const [tags, setTags] = useState('');
  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState('all');
  const [expanded, setExpanded] = useState(null);
  const [editId, setEditId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [sortBy, setSortBy] = useState('recent');

  const save = (next) => { setItems(next); saveData(next); };

  const addEntry = () => {
    if (!title.trim() || !content.trim()) return;
    const entry = {
      id: Date.now(), title: title.trim(), content: content.trim(), category,
      tags: tags.split(',').map(t => t.trim()).filter(Boolean),
      starred: false, views: 0, created: Date.now(), updated: Date.now(),
    };
    save([entry, ...items]);
    setTitle(''); setContent(''); setTags(''); setCategory('decision'); setShowNew(false);
  };

  const toggleStar = (id) => save(items.map(i => i.id === id ? { ...i, starred: !i.starred } : i));
  const deleteEntry = (id) => { save(items.filter(i => i.id !== id)); if (expanded === id) setExpanded(null); };

  const viewEntry = (id) => {
    if (expanded === id) { setExpanded(null); return; }
    setExpanded(id);
    save(items.map(i => i.id === id ? { ...i, views: (i.views || 0) + 1 } : i));
  };

  const startEdit = (item) => { setEditId(item.id); setEditTitle(item.title); setEditContent(item.content); };
  const saveEdit = () => {
    if (!editTitle.trim()) return;
    save(items.map(i => i.id === editId ? { ...i, title: editTitle.trim(), content: editContent.trim(), updated: Date.now() } : i));
    setEditId(null);
  };

  const filtered = useMemo(() => {
    let list = [...items];
    if (filterCat !== 'all') list = list.filter(i => i.category === filterCat);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(i => i.title.toLowerCase().includes(q) || i.content.toLowerCase().includes(q) || i.tags?.some(t => t.toLowerCase().includes(q)));
    }
    list.sort((a, b) => {
      if (a.starred !== b.starred) return b.starred ? 1 : -1;
      if (sortBy === 'recent') return b.updated - a.updated;
      if (sortBy === 'views') return (b.views || 0) - (a.views || 0);
      if (sortBy === 'alpha') return a.title.localeCompare(b.title);
      return 0;
    });
    return list;
  }, [items, search, filterCat, sortBy]);

  const catCounts = useMemo(() => {
    const map = {};
    items.forEach(i => { map[i.category] = (map[i.category] || 0) + 1; });
    return map;
  }, [items]);

  const timeAgo = (ts) => {
    const mins = Math.round((Date.now() - ts) / 60000);
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    return `${Math.floor(hours / 24)}d ago`;
  };

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Brain size={22} style={{ color: 'var(--brand)' }} /> Knowledge Base
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>
            {items.length} entries &middot; Your team's collective memory &middot; Searchable decisions & learnings
          </p>
        </div>
        <button onClick={() => setShowNew(!showNew)}
          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', borderRadius: 10, border: 'none', background: showNew ? 'var(--bg3)' : 'var(--brand)', color: showNew ? 'var(--text3)' : '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
          {showNew ? 'Cancel' : <><Plus size={14} /> Add Entry</>}
        </button>
      </div>

      {/* Stats Row */}
      <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4 }}>
        {CATEGORIES.filter(c => catCounts[c.key]).map(c => (
          <button key={c.key} onClick={() => setFilterCat(filterCat === c.key ? 'all' : c.key)}
            style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '5px 10px', borderRadius: 8, border: filterCat === c.key ? `1px solid ${c.color}` : '1px solid var(--border)', background: filterCat === c.key ? `${c.color}08` : 'var(--bg2)', cursor: 'pointer', fontSize: 11, fontWeight: 600, color: filterCat === c.key ? c.color : 'var(--text3)', whiteSpace: 'nowrap', fontFamily: 'inherit' }}>
            <span><c.Icon size={12} aria-hidden="true" style={{ verticalAlign: '-2px', flexShrink: 0 }} /></span> {c.label} <span style={{ fontWeight: 800 }}>{catCounts[c.key]}</span>
          </button>
        ))}
        {filterCat !== 'all' && (
          <button onClick={() => setFilterCat('all')}
            style={{ padding: '5px 10px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--bg2)', cursor: 'pointer', fontSize: 10, color: 'var(--text3)', fontFamily: 'inherit' }}>
            Clear filter
          </button>
        )}
      </div>

      {/* Search + Sort */}
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: 1 }}>
          <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search knowledge base..."
            style={{ width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '9px 10px 9px 32px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }}
            onFocus={e => { e.target.style.borderColor = 'var(--brand)'; e.target.style.boxShadow = '0 0 0 3px rgba(25,118,210,0.1)'; }}
            onBlur={e => { e.target.style.borderColor = 'var(--border)'; e.target.style.boxShadow = 'none'; }} />
        </div>
        <select value={sortBy} onChange={e => setSortBy(e.target.value)}
          style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 12px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
          <option value="recent">Most Recent</option>
          <option value="views">Most Viewed</option>
          <option value="alpha">Alphabetical</option>
        </select>
      </div>

      {/* New Entry Form */}
      {showNew && (
        <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' }}>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }}>New Knowledge Entry</h3>
          <div style={{ display: 'flex', gap: 4, marginBottom: 10, flexWrap: 'wrap' }}>
            {CATEGORIES.map(c => (
              <button key={c.key} onClick={() => setCategory(c.key)}
                style={{ padding: '4px 10px', borderRadius: 6, border: category === c.key ? `1px solid ${c.color}` : '1px solid var(--border)', background: category === c.key ? `${c.color}10` : 'var(--bg3)', cursor: 'pointer', fontSize: 10, color: category === c.key ? c.color : 'var(--text3)', fontWeight: 600, fontFamily: 'inherit' }}>
                <c.Icon size={12} aria-hidden="true" style={{ verticalAlign: '-2px', flexShrink: 0 }} /> {c.label}
              </button>
            ))}
          </div>
          <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Title..."
            style={{ width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 14, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box', marginBottom: 8 }} />
          <textarea value={content} onChange={e => setContent(e.target.value)} placeholder="Content, context, rationale..."
            rows={5}
            style={{ width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box', resize: 'vertical', marginBottom: 8, lineHeight: 1.6 }} />
          <input value={tags} onChange={e => setTags(e.target.value)} placeholder="Tags (comma separated)..."
            style={{ width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box', marginBottom: 10 }} />
          <button onClick={addEntry} disabled={!title.trim() || !content.trim()}
            style={{ width: '100%', padding: '10px', borderRadius: 10, border: 'none', background: title.trim() && content.trim() ? 'var(--brand)' : 'var(--bg3)', color: title.trim() && content.trim() ? '#fff' : 'var(--text3)', cursor: title.trim() && content.trim() ? 'pointer' : 'default', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
            Save Entry
          </button>
        </div>
      )}

      {/* Entries */}
      {filtered.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 40 }}>
          <Brain size={32} style={{ color: 'var(--text3)', margin: '0 auto 12px', display: 'block', opacity: 0.5 }} />
          <p style={{ fontSize: 14, color: 'var(--text3)', margin: '0 0 4px' }}>
            {items.length === 0 ? 'No entries yet' : 'No matching entries'}
          </p>
          <p style={{ fontSize: 12, color: 'var(--text3)', margin: 0 }}>
            {items.length === 0 ? 'Start documenting decisions, learnings, and processes' : 'Try different search terms'}
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {filtered.map(item => {
            const cat = CATEGORIES.find(c => c.key === item.category) || CATEGORIES[7];
            const isExpanded = expanded === item.id;
            return (
              <div key={item.id} style={{ background: 'var(--bg2)', border: `1px solid ${item.starred ? 'rgba(25,118,210,0.3)' : 'var(--border)'}`, borderRadius: 12, overflow: 'hidden', borderLeft: `3px solid ${cat.color}` }}>
                <div style={{ padding: '12px 16px', cursor: 'pointer', display: 'flex', alignItems: 'flex-start', gap: 10 }}
                  onClick={() => viewEntry(item.id)}>
                  <span style={{ fontSize: 18, flexShrink: 0, marginTop: 2 }}><cat.Icon size={12} aria-hidden="true" style={{ verticalAlign: '-2px', flexShrink: 0 }} /></span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <h3 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.title}</h3>
                      <span style={{ fontSize: 9, fontWeight: 600, padding: '1px 6px', borderRadius: 4, background: `${cat.color}10`, color: cat.color }}>{cat.label}</span>
                    </div>
                    {!isExpanded && (
                      <p style={{ fontSize: 12, color: 'var(--text3)', margin: '3px 0 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {item.content.substring(0, 120)}{item.content.length > 120 ? '...' : ''}
                      </p>
                    )}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4, fontSize: 10, color: 'var(--text3)' }}>
                      <span><Clock size={9} /> {timeAgo(item.updated)}</span>
                      <span><Eye size={9} /> {item.views || 0} views</span>
                      {item.tags?.length > 0 && item.tags.slice(0, 3).map((t, i) => (
                        <span key={i} style={{ padding: '0 4px', borderRadius: 3, background: 'var(--bg3)', fontSize: 9 }}>#{t}</span>
                      ))}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                    <button onClick={e => { e.stopPropagation(); toggleStar(item.id); }}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: item.starred ? '#1976D2' : 'var(--text3)', padding: 2, display: 'flex' }}>
                      {item.starred ? <Star size={14} fill="#1976D2" /> : <Star size={14} />}
                    </button>
                    {isExpanded ? <ChevronUp size={14} style={{ color: 'var(--text3)' }} /> : <ChevronDown size={14} style={{ color: 'var(--text3)' }} />}
                  </div>
                </div>

                {isExpanded && (
                  <div style={{ padding: '0 16px 16px', borderTop: '1px solid var(--border)' }}>
                    {editId === item.id ? (
                      <div style={{ paddingTop: 12 }}>
                        <input value={editTitle} onChange={e => setEditTitle(e.target.value)}
                          style={{ width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 14, fontWeight: 700, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box', marginBottom: 8 }} />
                        <textarea value={editContent} onChange={e => setEditContent(e.target.value)} rows={5}
                          style={{ width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box', resize: 'vertical', lineHeight: 1.6, marginBottom: 8 }} />
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button onClick={saveEdit}
                            style={{ padding: '7px 16px', borderRadius: 8, border: 'none', background: 'var(--brand)', color: '#fff', cursor: 'pointer', fontSize: 12, fontWeight: 700, fontFamily: 'inherit' }}>
                            Save
                          </button>
                          <button onClick={() => setEditId(null)}
                            style={{ padding: '7px 16px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--bg3)', color: 'var(--text3)', cursor: 'pointer', fontSize: 12, fontFamily: 'inherit' }}>
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div style={{ padding: '12px 0', fontSize: 13, color: 'var(--text2)', lineHeight: 1.7, whiteSpace: 'pre-wrap' }}>
                          {item.content}
                        </div>
                        {item.tags?.length > 0 && (
                          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 10 }}>
                            {item.tags.map((t, i) => (
                              <span key={i} style={{ padding: '2px 8px', borderRadius: 6, background: 'var(--bg3)', border: '1px solid var(--border)', fontSize: 10, color: 'var(--text3)' }}>#{t}</span>
                            ))}
                          </div>
                        )}
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button onClick={() => startEdit(item)}
                            style={{ padding: '5px 12px', borderRadius: 6, border: '1px solid var(--border)', background: 'var(--bg3)', cursor: 'pointer', fontSize: 10, fontWeight: 600, color: 'var(--text3)', fontFamily: 'inherit', display: 'flex', alignItems: 'center', gap: 4 }}>
                            <Edit3 size={10} /> Edit
                          </button>
                          <button onClick={() => deleteEntry(item.id)}
                            style={{ padding: '5px 12px', borderRadius: 6, border: '1px solid var(--border)', background: 'var(--bg3)', cursor: 'pointer', fontSize: 10, fontWeight: 600, color: 'var(--text3)', fontFamily: 'inherit', display: 'flex', alignItems: 'center', gap: 4 }}
                            onMouseEnter={e => e.currentTarget.style.color = '#C62828'}
                            onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                            <Trash2 size={10} /> Delete
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
