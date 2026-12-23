import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bookmark, Plus, Trash2, Search, ExternalLink, Star, Folder,
  FolderPlus, Edit3, Check, X, Copy, ArrowUpRight,
  Briefcase, BookOpen, Wrench, Sparkles,
} from 'lucide-react';

// Folders save an icon name. Older folders saved an emoji: they show a folder.
const FOLDER_ICONS = { work: Briefcase, learning: BookOpen, tools: Wrench, ideas: Sparkles, folder: Folder };
function FolderIcon({ icon, color, size = 14 }) {
  const Icon = FOLDER_ICONS[icon] || Folder;
  return <Icon size={size} aria-hidden="true" style={{ color: color || 'currentColor', flexShrink: 0 }} />;
}

const LS_KEY = 'rtm-bookmarks';
const SEED_BOOKMARKS = { items: [
  { id: 1, title: 'Project Dashboard', url: '/dashboard', folder: 'Work', color: '#2196F3', created: Date.now()-7*86400000 },
  { id: 2, title: 'Sprint Board', url: '/sprint-planning', folder: 'Work', color: '#1565C0', created: Date.now()-5*86400000 },
  { id: 3, title: 'API Documentation', url: '/wiki', folder: 'Reference', color: '#0D47A1', created: Date.now()-14*86400000 },
  { id: 4, title: 'Team Directory', url: '/team', folder: 'People', color: '#1976D2', created: Date.now()-10*86400000 },
  { id: 5, title: 'Analytics', url: '/analytics', folder: 'Work', color: '#C62828', created: Date.now()-3*86400000 },
], folders: [{ name: 'Work', color: '#2196F3' }, { name: 'Reference', color: '#0D47A1' }, { name: 'People', color: '#1976D2' }] };
const load = () => { try { const d = JSON.parse(localStorage.getItem(LS_KEY)); return d && d.items?.length ? d : SEED_BOOKMARKS; } catch { return SEED_BOOKMARKS; } };
const save = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

const COLORS = ['#1976D2', '#1565C0', '#0D47A1', '#2196F3', '#42A5F5', '#90CAF9', '#64748B'];

const DEFAULT_FOLDERS = [
  { id: 1, name: 'Work', color: '#2196F3', icon: 'work' },
  { id: 2, name: 'Learning', color: '#1565C0', icon: 'learning' },
  { id: 3, name: 'Tools', color: '#1976D2', icon: 'tools' },
  { id: 4, name: 'Inspiration', color: '#0D47A1', icon: 'ideas' },
];

export default function Bookmarks() {
  const navigate = useNavigate();
  const [data, setData] = useState(() => {
    const d = load();
    if (d.folders.length === 0) d.folders = DEFAULT_FOLDERS;
    return d;
  });
  const [showNew, setShowNew] = useState(false);
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [folder, setFolder] = useState(0);
  const [searchQ, setSearchQ] = useState('');
  const [filterFolder, setFilterFolder] = useState('all');
  const [showNewFolder, setShowNewFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderColor, setNewFolderColor] = useState('#2196F3');
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState('');

  const persist = (next) => { setData(next); save(next); };

  const addBookmark = () => {
    if (!title.trim()) return;
    const item = { id: Date.now(), title: title.trim(), url: url.trim(), notes: notes.trim(), folder, starred: false, created: Date.now(), visits: 0 };
    persist({ ...data, items: [item, ...data.items] });
    setTitle(''); setUrl(''); setNotes(''); setShowNew(false);
  };

  const deleteBookmark = (id) => persist({ ...data, items: data.items.filter(i => i.id !== id) });
  const toggleStar = (id) => persist({ ...data, items: data.items.map(i => i.id === id ? { ...i, starred: !i.starred } : i) });
  const visitBookmark = (item) => {
    persist({ ...data, items: data.items.map(i => i.id === item.id ? { ...i, visits: (i.visits || 0) + 1 } : i) });
    if (item.url) {
      if (item.url.startsWith('/')) navigate(item.url);
      else window.open(item.url, '_blank', 'noopener');
    }
  };

  const addFolder = () => {
    if (!newFolderName.trim()) return;
    persist({ ...data, folders: [...data.folders, { id: Date.now(), name: newFolderName.trim(), color: newFolderColor, icon: 'folder' }] });
    setNewFolderName(''); setShowNewFolder(false);
  };

  const deleteFolder = (id) => {
    persist({ ...data, folders: data.folders.filter(f => f.id !== id), items: data.items.map(i => i.folder === id ? { ...i, folder: 0 } : i) });
  };

  const renameBookmark = (id) => {
    if (!editTitle.trim()) return;
    persist({ ...data, items: data.items.map(i => i.id === id ? { ...i, title: editTitle.trim() } : i) });
    setEditingId(null);
  };

  const copyUrl = (url) => { navigator.clipboard?.writeText(url); };

  const filtered = useMemo(() => {
    let list = data.items;
    if (filterFolder !== 'all') list = list.filter(i => i.folder === filterFolder);
    if (searchQ.trim()) {
      const q = searchQ.toLowerCase();
      list = list.filter(i => i.title.toLowerCase().includes(q) || (i.url || '').toLowerCase().includes(q) || (i.notes || '').toLowerCase().includes(q));
    }
    return list;
  }, [data.items, filterFolder, searchQ]);

  const starred = useMemo(() => data.items.filter(i => i.starred), [data.items]);
  const recentlyVisited = useMemo(() => [...data.items].filter(i => i.visits > 0).sort((a, b) => b.visits - a.visits).slice(0, 5), [data.items]);

  const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
  const pillStyle = (c) => ({ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: `${c}14`, color: c });

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Bookmark size={22} style={{ color: 'var(--brand)' }} /> Bookmarks
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>
            {data.items.length} bookmarks &middot; {data.folders.length} folders &middot; Save links, pages, and resources
          </p>
        </div>
        <button onClick={() => setShowNew(!showNew)}
          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', borderRadius: 10, border: 'none', background: showNew ? 'var(--bg3)' : 'var(--brand)', color: showNew ? 'var(--text3)' : '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
          {showNew ? 'Cancel' : <><Plus size={14} /> Add Bookmark</>}
        </button>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(100px, 1fr))', gap: 8 }}>
        {data.folders.map(f => {
          const count = data.items.filter(i => i.folder === f.id).length;
          return (
            <div key={f.id} style={{ ...cardBase, padding: '8px 12px', cursor: 'pointer', borderTop: `3px solid ${f.color}`, opacity: filterFolder === f.id ? 1 : 0.7 }}
              onClick={() => setFilterFolder(filterFolder === f.id ? 'all' : f.id)}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <FolderIcon icon={f.icon} color={f.color} />
                <button onClick={e => { e.stopPropagation(); deleteFolder(f.id); }}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex', opacity: 0.5 }}>
                  <Trash2 size={9} />
                </button>
              </div>
              <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--text)' }}>{count}</div>
              <div style={{ fontSize: 9, color: 'var(--text3)', fontWeight: 600 }}>{f.name}</div>
            </div>
          );
        })}
        <div style={{ ...cardBase, padding: '8px 12px', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', borderTop: '3px solid var(--border)' }}
          onClick={() => setShowNewFolder(!showNewFolder)}>
          <FolderPlus size={16} style={{ color: 'var(--text3)' }} />
          <div style={{ fontSize: 9, color: 'var(--text3)', fontWeight: 600, marginTop: 4 }}>New Folder</div>
        </div>
      </div>

      {showNewFolder && (
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <input value={newFolderName} onChange={e => setNewFolderName(e.target.value)} placeholder="Folder name..."
            onKeyDown={e => e.key === 'Enter' && addFolder()}
            style={{ flex: 1, background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
          <div style={{ display: 'flex', gap: 3 }}>
            {COLORS.map(c => (
              <button key={c} onClick={() => setNewFolderColor(c)}
                style={{ width: 20, height: 20, borderRadius: '50%', background: c, border: newFolderColor === c ? '2px solid var(--text)' : '2px solid transparent', cursor: 'pointer' }} />
            ))}
          </div>
          <button onClick={addFolder} style={{ background: 'var(--brand)', border: 'none', borderRadius: 8, padding: '8px 14px', color: '#fff', cursor: 'pointer', fontSize: 12, fontWeight: 700, fontFamily: 'inherit' }}>Add</button>
        </div>
      )}

      {/* Search */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '0 12px' }}>
        <Search size={14} style={{ color: 'var(--text3)' }} />
        <input value={searchQ} onChange={e => setSearchQ(e.target.value)} placeholder="Search bookmarks..."
          style={{ flex: 1, background: 'transparent', border: 'none', padding: '10px 0', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit' }} />
        {filterFolder !== 'all' && (
          <button onClick={() => setFilterFolder('all')} style={{ background: 'var(--bg3)', border: 'none', borderRadius: 4, padding: '2px 6px', cursor: 'pointer', fontSize: 9, color: 'var(--text3)', fontFamily: 'inherit' }}>Clear filter</button>
        )}
      </div>

      {/* New Form */}
      {showNew && (
        <div style={cardBase}>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }}>New Bookmark</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 10 }}>
            <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Title..."
              style={{ gridColumn: '1 / -1', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 14, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            <input value={url} onChange={e => setUrl(e.target.value)} placeholder="URL (optional)..."
              style={{ gridColumn: '1 / -1', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            <select value={folder} onChange={e => setFolder(Number(e.target.value))}
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
              <option value={0}>No folder</option>
              {data.folders.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
            <input value={notes} onChange={e => setNotes(e.target.value)} placeholder="Notes..."
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
          </div>
          <button onClick={addBookmark} disabled={!title.trim()}
            style={{ width: '100%', padding: '10px', borderRadius: 10, border: 'none', background: title.trim() ? 'var(--brand)' : 'var(--bg3)', color: title.trim() ? '#fff' : 'var(--text3)', cursor: title.trim() ? 'pointer' : 'default', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
            Save Bookmark
          </button>
        </div>
      )}

      {/* Starred */}
      {starred.length > 0 && filterFolder === 'all' && !searchQ && (
        <div>
          <h3 style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', margin: '0 0 8px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Starred</h3>
          <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4 }}>
            {starred.map(item => {
              const f = data.folders.find(x => x.id === item.folder);
              return (
                <div key={item.id} onClick={() => visitBookmark(item)}
                  style={{ ...cardBase, padding: '10px 14px', minWidth: 160, flexShrink: 0, cursor: 'pointer', borderLeft: `3px solid ${f?.color || 'var(--brand)'}` }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.title}</div>
                  {item.url && <div style={{ fontSize: 9, color: 'var(--text3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginTop: 2 }}>{item.url}</div>}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Most visited */}
      {recentlyVisited.length > 0 && filterFolder === 'all' && !searchQ && (
        <div>
          <h3 style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', margin: '0 0 8px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Most Visited</h3>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {recentlyVisited.map(item => (
              <button key={item.id} onClick={() => visitBookmark(item)}
                style={{ padding: '5px 12px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--bg2)', cursor: 'pointer', fontSize: 11, fontWeight: 600, color: 'var(--text3)', fontFamily: 'inherit', display: 'flex', alignItems: 'center', gap: 4 }}>
                <ArrowUpRight size={10} /> {item.title} <span style={{ fontSize: 9, color: 'var(--text3)', opacity: 0.5 }}>({item.visits})</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* List */}
      {filtered.length === 0 && (
        <div style={{ ...cardBase, textAlign: 'center', padding: 40 }}>
          <Bookmark size={32} style={{ color: 'var(--text3)', margin: '0 auto 8px' }} />
          <p style={{ color: 'var(--text3)', fontSize: 13, margin: 0 }}>No bookmarks found</p>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 8 }}>
        {filtered.map(item => {
          const f = data.folders.find(x => x.id === item.folder);
          const isEditing = editingId === item.id;
          return (
            <div key={item.id} style={{ ...cardBase, padding: '12px 14px', borderLeft: `3px solid ${f?.color || 'var(--border)'}` }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                {isEditing ? (
                  <input value={editTitle} onChange={e => setEditTitle(e.target.value)} autoFocus
                    onKeyDown={e => { if (e.key === 'Enter') renameBookmark(item.id); if (e.key === 'Escape') setEditingId(null); }}
                    style={{ flex: 1, background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 4, padding: '3px 6px', color: 'var(--text)', fontSize: 13, fontWeight: 700, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
                ) : (
                  <span onClick={() => visitBookmark(item)} style={{ flex: 1, fontSize: 13, fontWeight: 700, color: 'var(--text)', cursor: item.url ? 'pointer' : 'default', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.title}</span>
                )}
                <button onClick={() => toggleStar(item.id)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: item.starred ? '#1976D2' : 'var(--text3)', padding: 0, display: 'flex' }}>
                  <Star size={12} fill={item.starred ? '#1976D2' : 'none'} />
                </button>
              </div>
              {item.url && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 4 }}>
                  <ExternalLink size={9} style={{ color: 'var(--text3)', flexShrink: 0 }} />
                  <span style={{ fontSize: 10, color: 'var(--text3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.url}</span>
                  <button onClick={e => { e.stopPropagation(); copyUrl(item.url); }}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}>
                    <Copy size={9} />
                  </button>
                </div>
              )}
              {item.notes && <p style={{ fontSize: 10, color: 'var(--text3)', margin: '4px 0 0', lineHeight: 1.4 }}>{item.notes}</p>}
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 6 }}>
                {f && <span style={pillStyle(f.color)}><FolderIcon icon={f.icon} size={11} /> {f.name}</span>}
                <span style={{ flex: 1 }} />
                <button onClick={() => { setEditingId(item.id); setEditTitle(item.title); }}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}>
                  <Edit3 size={10} />
                </button>
                <button onClick={() => deleteBookmark(item.id)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}
                  onMouseEnter={e => e.currentTarget.style.color = '#C62828'}
                  onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                  <Trash2 size={10} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
