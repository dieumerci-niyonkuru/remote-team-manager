import { useState, useMemo } from 'react';
import { Library, Plus, Trash2, ExternalLink, Search, Tag, Star, StarOff, Copy, CheckCheck } from 'lucide-react';

const LS_KEY = 'rtm-resources';
const getData = () => { try { return JSON.parse(localStorage.getItem(LS_KEY) || '[]'); } catch { return []; } };
const saveData = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

const TAGS = [
  { key: 'docs', label: 'Docs', color: '#3b82f6' },
  { key: 'design', label: 'Design', color: '#8b5cf6' },
  { key: 'tools', label: 'Tools', color: '#10b981' },
  { key: 'reference', label: 'Reference', color: '#f59e0b' },
  { key: 'onboarding', label: 'Onboarding', color: '#ef4444' },
  { key: 'other', label: 'Other', color: '#6b7280' },
];

export default function ResourceLibrary() {
  const [resources, setResources] = useState(getData);
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [tag, setTag] = useState('docs');
  const [search, setSearch] = useState('');
  const [filterTag, setFilterTag] = useState('all');
  const [copied, setCopied] = useState(null);

  const save = (next) => { setResources(next); saveData(next); };

  const addResource = () => {
    if (!name.trim() || !url.trim()) return;
    save([{ id: Date.now(), name: name.trim(), url: url.trim(), tag, starred: false, created: Date.now() }, ...resources]);
    setName(''); setUrl(''); setTag('docs'); setShowAdd(false);
  };

  const toggleStar = (id) => save(resources.map(r => r.id === id ? { ...r, starred: !r.starred } : r));
  const deleteResource = (id) => save(resources.filter(r => r.id !== id));

  const copyUrl = (id, u) => {
    navigator.clipboard.writeText(u).catch(() => {});
    setCopied(id);
    setTimeout(() => setCopied(null), 1500);
  };

  const filtered = useMemo(() => {
    let list = [...resources].sort((a, b) => (b.starred ? 1 : 0) - (a.starred ? 1 : 0) || b.created - a.created);
    if (filterTag !== 'all') list = list.filter(r => r.tag === filterTag);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(r => r.name.toLowerCase().includes(q) || r.url.toLowerCase().includes(q));
    }
    return list;
  }, [resources, search, filterTag]);

  return (
    <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Library size={16} style={{ color: '#8b5cf6' }} />
          <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>Resources</span>
          <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 6, background: 'var(--bg3)', color: 'var(--text3)' }}>{resources.length}</span>
        </div>
        <button onClick={() => setShowAdd(!showAdd)}
          style={{ background: showAdd ? 'var(--bg3)' : '#8b5cf6', border: 'none', cursor: 'pointer', fontSize: 10, fontWeight: 700, color: showAdd ? 'var(--text3)' : '#fff', padding: '5px 12px', borderRadius: 6, fontFamily: 'inherit' }}>
          {showAdd ? 'Cancel' : '+ Add'}
        </button>
      </div>

      {showAdd && (
        <div style={{ padding: '12px', background: 'var(--bg3)', borderRadius: 10, marginBottom: 12, border: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', gap: 4, marginBottom: 8, flexWrap: 'wrap' }}>
            {TAGS.map(t => (
              <button key={t.key} onClick={() => setTag(t.key)}
                style={{ padding: '3px 8px', borderRadius: 6, border: tag === t.key ? `1px solid ${t.color}` : '1px solid var(--border)', background: tag === t.key ? `${t.color}10` : 'var(--bg)', cursor: 'pointer', fontSize: 10, color: tag === t.key ? t.color : 'var(--text3)', fontWeight: 600, fontFamily: 'inherit' }}>
                {t.label}
              </button>
            ))}
          </div>
          <input value={name} onChange={e => setName(e.target.value)} placeholder="Resource name..."
            style={{ width: '100%', background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box', marginBottom: 6 }} />
          <div style={{ display: 'flex', gap: 6 }}>
            <input value={url} onChange={e => setUrl(e.target.value)} placeholder="https://..."
              onKeyDown={e => { if (e.key === 'Enter') addResource(); }}
              style={{ flex: 1, background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            <button onClick={addResource} disabled={!name.trim() || !url.trim()}
              style={{ padding: '7px 14px', borderRadius: 8, border: 'none', background: name.trim() && url.trim() ? '#8b5cf6' : 'var(--bg)', color: name.trim() && url.trim() ? '#fff' : 'var(--text3)', cursor: name.trim() && url.trim() ? 'pointer' : 'default', fontSize: 11, fontWeight: 700, fontFamily: 'inherit' }}>
              Add
            </button>
          </div>
        </div>
      )}

      {/* Filter + Search */}
      {resources.length > 0 && (
        <div style={{ display: 'flex', gap: 6, marginBottom: 10, flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: 120 }}>
            <Search size={11} style={{ position: 'absolute', left: 8, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search..."
              style={{ width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '5px 8px 5px 24px', color: 'var(--text)', fontSize: 11, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
          </div>
          <select value={filterTag} onChange={e => setFilterTag(e.target.value)}
            style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '5px 8px', color: 'var(--text)', fontSize: 11, fontFamily: 'inherit', outline: 'none' }}>
            <option value="all">All</option>
            {TAGS.map(t => <option key={t.key} value={t.key}>{t.label}</option>)}
          </select>
        </div>
      )}

      {filtered.length === 0 && resources.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 20 }}>
          <Library size={20} style={{ color: 'var(--text3)', margin: '0 auto 8px', display: 'block', opacity: 0.5 }} />
          <p style={{ fontSize: 12, color: 'var(--text3)', margin: 0 }}>Save team links and resources here</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 260, overflowY: 'auto' }}>
          {filtered.map(r => {
            const t = TAGS.find(x => x.key === r.tag) || TAGS[5];
            return (
              <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px', background: r.starred ? 'rgba(245,158,11,0.04)' : 'transparent', borderRadius: 8, border: '1px solid var(--border)' }}>
                <button onClick={() => toggleStar(r.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: r.starred ? '#f59e0b' : 'var(--text3)', padding: 0, display: 'flex', flexShrink: 0 }}>
                  {r.starred ? <Star size={12} fill="#f59e0b" /> : <Star size={12} />}
                </button>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.name}</span>
                    <span style={{ fontSize: 9, fontWeight: 600, padding: '1px 5px', borderRadius: 4, background: `${t.color}10`, color: t.color }}>{t.label}</span>
                  </div>
                  <p style={{ fontSize: 10, color: 'var(--text3)', margin: '1px 0 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.url}</p>
                </div>
                <button onClick={() => copyUrl(r.id, r.url)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: copied === r.id ? '#10b981' : 'var(--text3)', padding: 0, display: 'flex', flexShrink: 0 }}>
                  {copied === r.id ? <CheckCheck size={11} /> : <Copy size={11} />}
                </button>
                <a href={r.url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--text3)', display: 'flex', flexShrink: 0 }}>
                  <ExternalLink size={11} />
                </a>
                <button onClick={() => deleteResource(r.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex', flexShrink: 0 }}
                  onMouseEnter={e => e.currentTarget.style.color = '#ef4444'}
                  onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                  <Trash2 size={11} />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
