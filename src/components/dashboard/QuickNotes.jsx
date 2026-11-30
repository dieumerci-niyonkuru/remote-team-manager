import { useState, useMemo } from 'react';
import { StickyNote, Plus, Trash2, Pin, PinOff, Search, Palette } from 'lucide-react';

const LS_KEY = 'rtm-quick-notes';
const getNotes = () => { try { return JSON.parse(localStorage.getItem(LS_KEY) || '[]'); } catch { return []; } };
const saveNotes = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

const COLORS = [
  { label: 'Default', bg: 'var(--bg3)', border: 'var(--border)' },
  { label: 'Blue', bg: 'rgba(59,130,246,0.08)', border: 'rgba(59,130,246,0.2)' },
  { label: 'Green', bg: 'rgba(16,185,129,0.08)', border: 'rgba(16,185,129,0.2)' },
  { label: 'Yellow', bg: 'rgba(245,158,11,0.08)', border: 'rgba(245,158,11,0.2)' },
  { label: 'Red', bg: 'rgba(239,68,68,0.08)', border: 'rgba(239,68,68,0.2)' },
  { label: 'Purple', bg: 'rgba(139,92,246,0.08)', border: 'rgba(139,92,246,0.2)' },
];

export default function QuickNotes() {
  const [notes, setNotes] = useState(getNotes);
  const [editing, setEditing] = useState(null);
  const [search, setSearch] = useState('');
  const [showColorPicker, setShowColorPicker] = useState(null);

  const filtered = useMemo(() => {
    let list = [...notes].sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.updated - a.updated);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(n => n.text.toLowerCase().includes(q));
    }
    return list;
  }, [notes, search]);

  const addNote = () => {
    const note = { id: Date.now(), text: '', color: 0, pinned: false, created: Date.now(), updated: Date.now() };
    const updated = [note, ...notes];
    setNotes(updated);
    saveNotes(updated);
    setEditing(note.id);
  };

  const updateNote = (id, text) => {
    const updated = notes.map(n => n.id === id ? { ...n, text, updated: Date.now() } : n);
    setNotes(updated);
    saveNotes(updated);
  };

  const deleteNote = (id) => {
    const updated = notes.filter(n => n.id !== id);
    setNotes(updated);
    saveNotes(updated);
    if (editing === id) setEditing(null);
  };

  const togglePin = (id) => {
    const updated = notes.map(n => n.id === id ? { ...n, pinned: !n.pinned } : n);
    setNotes(updated);
    saveNotes(updated);
  };

  const setColor = (id, colorIdx) => {
    const updated = notes.map(n => n.id === id ? { ...n, color: colorIdx } : n);
    setNotes(updated);
    saveNotes(updated);
    setShowColorPicker(null);
  };

  return (
    <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <StickyNote size={16} style={{ color: '#f59e0b' }} />
          <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>Quick Notes</span>
          <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', background: 'var(--bg3)', padding: '2px 7px', borderRadius: 6 }}>{notes.length}</span>
        </div>
        <button onClick={addNote}
          style={{ background: '#f59e0b', border: 'none', cursor: 'pointer', fontSize: 10, fontWeight: 700, color: '#fff', padding: '5px 12px', borderRadius: 6, fontFamily: 'inherit', display: 'flex', alignItems: 'center', gap: 4 }}>
          <Plus size={11} /> New
        </button>
      </div>

      {notes.length > 3 && (
        <div style={{ position: 'relative', marginBottom: 10 }}>
          <Search size={11} style={{ position: 'absolute', left: 8, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search notes..."
            style={{ width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 8px 6px 26px', color: 'var(--text)', fontSize: 11, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
        </div>
      )}

      <div style={{ maxHeight: 320, overflowY: 'auto', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: 8 }}>
        {filtered.length === 0 && notes.length === 0 && (
          <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: 20 }}>
            <StickyNote size={20} style={{ color: 'var(--text3)', margin: '0 auto 8px', display: 'block', opacity: 0.5 }} />
            <p style={{ fontSize: 12, color: 'var(--text3)', margin: 0 }}>No notes yet. Click "New" to create one.</p>
          </div>
        )}
        {filtered.map(note => {
          const c = COLORS[note.color] || COLORS[0];
          return (
            <div key={note.id} style={{ background: c.bg, border: `1px solid ${c.border}`, borderRadius: 10, padding: '10px 10px 8px', position: 'relative', minHeight: 80 }}>
              {note.pinned && <Pin size={9} style={{ position: 'absolute', top: 6, right: 6, color: '#f59e0b' }} />}
              {editing === note.id ? (
                <textarea autoFocus value={note.text} onChange={e => updateNote(note.id, e.target.value)}
                  onBlur={() => setEditing(null)}
                  placeholder="Type your note..."
                  style={{ width: '100%', height: 60, background: 'transparent', border: 'none', color: 'var(--text)', fontSize: 11, outline: 'none', fontFamily: 'inherit', resize: 'none', lineHeight: 1.5, boxSizing: 'border-box', padding: 0 }} />
              ) : (
                <p onClick={() => setEditing(note.id)} style={{ fontSize: 11, color: note.text ? 'var(--text2)' : 'var(--text3)', margin: '0 0 8px', lineHeight: 1.5, cursor: 'pointer', minHeight: 40, wordBreak: 'break-word', whiteSpace: 'pre-wrap' }}>
                  {note.text || 'Empty note — click to edit'}
                </p>
              )}
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, borderTop: `1px solid ${c.border}`, paddingTop: 6 }}>
                <button onClick={() => togglePin(note.id)} title={note.pinned ? 'Unpin' : 'Pin'}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: note.pinned ? '#f59e0b' : 'var(--text3)', padding: 2, display: 'flex' }}>
                  {note.pinned ? <PinOff size={10} /> : <Pin size={10} />}
                </button>
                <button onClick={() => setShowColorPicker(showColorPicker === note.id ? null : note.id)} title="Color"
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 2, display: 'flex', position: 'relative' }}>
                  <Palette size={10} />
                </button>
                {showColorPicker === note.id && (
                  <div style={{ position: 'absolute', bottom: '100%', left: 20, background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 8, padding: 4, display: 'flex', gap: 3, zIndex: 10, boxShadow: '0 4px 12px rgba(0,0,0,0.3)', marginBottom: 4 }}>
                    {COLORS.map((col, i) => (
                      <button key={i} onClick={() => setColor(note.id, i)}
                        style={{ width: 18, height: 18, borderRadius: 5, background: col.bg, border: `1px solid ${col.border}`, cursor: 'pointer', outline: note.color === i ? '2px solid var(--brand)' : 'none', outlineOffset: 1 }} />
                    ))}
                  </div>
                )}
                <span style={{ flex: 1 }} />
                <button onClick={() => deleteNote(note.id)} title="Delete"
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 2, display: 'flex' }}
                  onMouseEnter={e => e.currentTarget.style.color = '#ef4444'}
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
