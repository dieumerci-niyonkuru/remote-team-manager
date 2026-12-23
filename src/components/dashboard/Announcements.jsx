import { useState, useMemo } from 'react';
import { Megaphone, Plus, Trash2, Pin, PinOff, ThumbsUp, Eye, ChevronDown, ChevronUp, X, AlertCircle, Info, Sparkles, Bell,
  PartyPopper,
  Circle,
} from 'lucide-react';

const LS_KEY = 'rtm-announcements';
const getData = () => { try { return JSON.parse(localStorage.getItem(LS_KEY) || '[]'); } catch { return []; } };
const saveData = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

const TYPES = [
  { key: 'update', label: 'Update', Icon: Megaphone, color: '#2196F3' },
  { key: 'important', label: 'Important', Icon: Circle, color: '#C62828' },
  { key: 'celebration', label: 'Celebration', Icon: PartyPopper, color: '#1976D2' },
  { key: 'fyi', label: 'FYI', emoji: 'ℹ️', color: '#0D47A1' },
];

export default function Announcements() {
  const [items, setItems] = useState(getData);
  const [showNew, setShowNew] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [type, setType] = useState('update');
  const [expanded, setExpanded] = useState(null);

  const save = (next) => { setItems(next); saveData(next); };

  const addAnnouncement = () => {
    if (!title.trim()) return;
    const item = { id: Date.now(), title: title.trim(), body: body.trim(), type, pinned: false, reactions: 0, seen: 0, created: Date.now() };
    save([item, ...items]);
    setTitle(''); setBody(''); setType('update'); setShowNew(false);
  };

  const togglePin = (id) => save(items.map(a => a.id === id ? { ...a, pinned: !a.pinned } : a));
  const react = (id) => save(items.map(a => a.id === id ? { ...a, reactions: (a.reactions || 0) + 1 } : a));
  const markSeen = (id) => save(items.map(a => a.id === id ? { ...a, seen: (a.seen || 0) + 1 } : a));
  const deleteItem = (id) => save(items.filter(a => a.id !== id));

  const sorted = useMemo(() =>
    [...items].sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.created - a.created),
    [items]
  );

  const timeAgo = (ts) => {
    const mins = Math.round((Date.now() - ts) / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
  };

  return (
    <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Megaphone size={16} style={{ color: '#2196F3' }} />
          <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>Announcements</span>
          {items.length > 0 && (
            <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 6, background: 'rgba(33,150,243,0.1)', color: '#2196F3' }}>{items.length}</span>
          )}
        </div>
        <button onClick={() => setShowNew(!showNew)}
          style={{ background: showNew ? 'var(--bg3)' : '#2196F3', border: 'none', cursor: 'pointer', fontSize: 10, fontWeight: 700, color: showNew ? 'var(--text3)' : '#fff', padding: '5px 12px', borderRadius: 6, fontFamily: 'inherit' }}>
          {showNew ? 'Cancel' : '+ Post'}
        </button>
      </div>

      {showNew && (
        <div style={{ padding: '12px', background: 'var(--bg3)', borderRadius: 10, marginBottom: 12, border: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', gap: 4, marginBottom: 8 }}>
            {TYPES.map(t => (
              <button key={t.key} onClick={() => setType(t.key)}
                style={{ padding: '4px 10px', borderRadius: 6, border: type === t.key ? `1px solid ${t.color}` : '1px solid var(--border)', background: type === t.key ? `${t.color}10` : 'var(--bg)', cursor: 'pointer', fontSize: 10, color: type === t.key ? t.color : 'var(--text3)', fontWeight: 600, fontFamily: 'inherit' }}>
                <t.Icon size={12} aria-hidden="true" fill={t.Icon === Circle ? t.color : 'none'} style={{ color: t.color, verticalAlign: '-2px', flexShrink: 0 }} /> {t.label}
              </button>
            ))}
          </div>
          <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Announcement title..."
            style={{ width: '100%', background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box', marginBottom: 6 }} />
          <textarea value={body} onChange={e => setBody(e.target.value)} placeholder="Details (optional)..."
            rows={2}
            style={{ width: '100%', background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box', resize: 'none', marginBottom: 6 }} />
          <button onClick={addAnnouncement} disabled={!title.trim()}
            style={{ width: '100%', padding: '8px', borderRadius: 8, border: 'none', background: title.trim() ? '#2196F3' : 'var(--bg)', color: title.trim() ? '#fff' : 'var(--text3)', cursor: title.trim() ? 'pointer' : 'default', fontSize: 12, fontWeight: 700, fontFamily: 'inherit' }}>
            Post Announcement
          </button>
        </div>
      )}

      {items.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 20 }}>
          <Megaphone size={20} style={{ color: 'var(--text3)', margin: '0 auto 8px', display: 'block', opacity: 0.5 }} />
          <p style={{ fontSize: 12, color: 'var(--text3)', margin: 0 }}>No announcements yet</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 300, overflowY: 'auto' }}>
          {sorted.map(a => {
            const t = TYPES.find(x => x.key === a.type) || TYPES[0];
            const isExpanded = expanded === a.id;
            return (
              <div key={a.id}
                style={{ padding: '8px 10px', background: a.pinned ? `${t.color}06` : 'var(--bg3)', border: `1px solid ${a.pinned ? `${t.color}20` : 'var(--border)'}`, borderRadius: 8, borderLeft: `3px solid ${t.color}` }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <t.Icon size={14} aria-hidden="true" fill={t.Icon === Circle ? t.color : 'none'} style={{ color: t.color, flexShrink: 0 }} />
                  <span style={{ flex: 1, fontSize: 12, fontWeight: 700, color: 'var(--text)' }}>{a.title}</span>
                  {a.pinned && <Pin size={10} style={{ color: '#1976D2' }} />}
                  <span style={{ fontSize: 9, color: 'var(--text3)' }}>{timeAgo(a.created)}</span>
                  {a.body && (
                    <button onClick={() => { setExpanded(isExpanded ? null : a.id); if (!isExpanded) markSeen(a.id); }}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}>
                      {isExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                    </button>
                  )}
                </div>
                {isExpanded && a.body && (
                  <p style={{ fontSize: 11, color: 'var(--text2)', margin: '6px 0 0', lineHeight: 1.5, paddingLeft: 20 }}>{a.body}</p>
                )}
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6, paddingLeft: 20 }}>
                  <button onClick={() => react(a.id)}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 3, fontSize: 9, color: a.reactions > 0 ? t.color : 'var(--text3)', padding: 0 }}>
                    <ThumbsUp size={9} /> {a.reactions || 0}
                  </button>
                  <span style={{ fontSize: 9, color: 'var(--text3)', display: 'flex', alignItems: 'center', gap: 2 }}><Eye size={8} /> {a.seen || 0}</span>
                  <span style={{ flex: 1 }} />
                  <button onClick={() => togglePin(a.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: a.pinned ? '#1976D2' : 'var(--text3)', padding: 0, display: 'flex' }}>
                    {a.pinned ? <PinOff size={10} /> : <Pin size={10} />}
                  </button>
                  <button onClick={() => deleteItem(a.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}
                    onMouseEnter={e => e.currentTarget.style.color = '#C62828'}
                    onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                    <Trash2 size={10} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
