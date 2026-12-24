import { useState, useEffect, useMemo } from 'react';
import {
  FileText, Plus, Trash2, Users, Clock, Calendar, Search,
  ChevronDown, ChevronUp, Star, StarOff, Edit3, Check, X, Tag,
  Sunrise, ClipboardList, RotateCcw, Lightbulb, MessagesSquare, Building2, NotebookPen,
} from 'lucide-react';
import { useStore } from '../store';
import { meetingNotes, unwrapData } from '../services/api';
import toast from 'react-hot-toast';
import LoadingSpinner from '../components/common/LoadingSpinner';

function fromApi(n) {
  return {
    id: n.id,
    title: n.title,
    type: n.type,
    date: n.date,
    content: n.content || '',
    attendees: Array.isArray(n.attendees) ? n.attendees : [],
    actionItems: Array.isArray(n.action_items) ? n.action_items : [],
    starred: !!n.starred,
    created: n.created_at ? new Date(n.created_at).getTime() : Date.now(),
  };
}

const TYPES = [
  // Brand blues only; the icon and the name tell the kinds apart.
  { key: 'standup', label: 'Standup', color: '#1976D2', Icon: Sunrise },
  { key: 'planning', label: 'Planning', color: '#1565C0', Icon: ClipboardList },
  { key: 'retro', label: 'Retrospective', color: '#0D47A1', Icon: RotateCcw },
  { key: 'brainstorm', label: 'Brainstorm', color: '#2196F3', Icon: Lightbulb },
  { key: '1on1', label: '1:1', color: '#1E88E5', Icon: MessagesSquare },
  { key: 'allhands', label: 'All Hands', color: '#42A5F5', Icon: Building2 },
  { key: 'other', label: 'Other', color: '#607D8B', Icon: NotebookPen },
];

const TEMPLATES = {
  standup: '## Yesterday\n- \n\n## Today\n- \n\n## Blockers\n- None',
  planning: '## Sprint Goal\n\n\n## Items to Discuss\n1. \n\n## Capacity\n- \n\n## Decisions\n- ',
  retro: '## What Went Well\n- \n\n## What Could Improve\n- \n\n## Action Items\n- [ ] ',
  brainstorm: '## Topic\n\n\n## Ideas\n1. \n\n## Pros/Cons\n| Idea | Pros | Cons |\n|------|------|------|\n| | | |\n\n## Next Steps\n- ',
  '1on1': '## Check-in\nHow are you feeling?\n\n## Updates\n- \n\n## Feedback\n- \n\n## Career Growth\n- \n\n## Action Items\n- [ ] ',
  allhands: '## Announcements\n- \n\n## Team Updates\n- \n\n## Wins & Celebrations\n- \n\n## Q&A\n- ',
  other: '',
};

export default function MeetingNotes() {
  const { activeWorkspace } = useStore();
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showNew, setShowNew] = useState(false);
  const [title, setTitle] = useState('');
  const [type, setType] = useState('standup');
  const [attendees, setAttendees] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [expandedId, setExpandedId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [editContent, setEditContent] = useState('');
  const [searchQ, setSearchQ] = useState('');
  const [filterType, setFilterType] = useState('all');

  useEffect(() => { if (activeWorkspace) load(); }, [activeWorkspace?.id]);

  const load = async () => {
    setLoading(true);
    try {
      const res = await meetingNotes.list(activeWorkspace.id);
      const list = unwrapData(res);
      setNotes(Array.isArray(list) ? list.map(fromApi) : []);
    } catch {
      setNotes([]);
    } finally {
      setLoading(false);
    }
  };

  const addNote = async () => {
    if (!title.trim() || !activeWorkspace) return;
    try {
      const res = await meetingNotes.create(activeWorkspace.id, {
        title: title.trim(),
        type,
        date,
        attendees: attendees.split(',').map(a => a.trim()).filter(Boolean),
        content: TEMPLATES[type] || '',
      });
      const created = fromApi(unwrapData(res));
      setNotes(prev => [created, ...prev]);
      setTitle(''); setAttendees(''); setShowNew(false);
      toast.success('Meeting created');
    } catch (err) {
      toast.error(err.friendlyMessage || 'Could not create meeting');
    }
  };

  const deleteNote = async (id) => {
    try {
      await meetingNotes.delete(id);
      setNotes(prev => prev.filter(n => n.id !== id));
      if (expandedId === id) setExpandedId(null);
      toast.success('Meeting deleted');
    } catch (err) {
      toast.error(err.friendlyMessage || 'Could not delete meeting');
    }
  };

  const toggleStar = async (id) => {
    const note = notes.find(n => n.id === id);
    if (!note) return;
    const next = !note.starred;
    setNotes(prev => prev.map(n => n.id === id ? { ...n, starred: next } : n));
    try {
      await meetingNotes.update(id, { starred: next });
    } catch (err) {
      setNotes(prev => prev.map(n => n.id === id ? { ...n, starred: !next } : n));
      toast.error(err.friendlyMessage || 'Could not update meeting');
    }
  };

  const startEdit = (note) => { setEditingId(note.id); setEditContent(note.content); };
  const saveEdit = async (id) => {
    try {
      await meetingNotes.update(id, { content: editContent });
      setNotes(prev => prev.map(n => n.id === id ? { ...n, content: editContent } : n));
      setEditingId(null);
    } catch (err) {
      toast.error(err.friendlyMessage || 'Could not save notes');
    }
  };

  const addActionItem = async (noteId, text) => {
    if (!text.trim()) return;
    const note = notes.find(n => n.id === noteId);
    if (!note) return;
    const prevItems = note.actionItems;
    const nextItems = [...prevItems, { id: Date.now(), text: text.trim(), done: false }];
    setNotes(prev => prev.map(n => n.id === noteId ? { ...n, actionItems: nextItems } : n));
    try {
      await meetingNotes.update(noteId, { action_items: nextItems });
    } catch (err) {
      setNotes(prev => prev.map(n => n.id === noteId ? { ...n, actionItems: prevItems } : n));
      toast.error(err.friendlyMessage || 'Could not add action item');
    }
  };

  const toggleAction = async (noteId, actionId) => {
    const note = notes.find(n => n.id === noteId);
    if (!note) return;
    const prevItems = note.actionItems;
    const nextItems = prevItems.map(a => a.id === actionId ? { ...a, done: !a.done } : a);
    setNotes(prev => prev.map(n => n.id === noteId ? { ...n, actionItems: nextItems } : n));
    try {
      await meetingNotes.update(noteId, { action_items: nextItems });
    } catch (err) {
      setNotes(prev => prev.map(n => n.id === noteId ? { ...n, actionItems: prevItems } : n));
      toast.error(err.friendlyMessage || 'Could not update action item');
    }
  };

  const filtered = useMemo(() => {
    let list = notes;
    if (filterType !== 'all') list = list.filter(n => n.type === filterType);
    if (searchQ.trim()) {
      const q = searchQ.toLowerCase();
      list = list.filter(n => n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q) || n.attendees.some(a => a.toLowerCase().includes(q)));
    }
    return list;
  }, [notes, filterType, searchQ]);

  const starred = useMemo(() => notes.filter(n => n.starred), [notes]);
  const totalActions = useMemo(() => notes.reduce((s, n) => s + n.actionItems.length, 0), [notes]);
  const doneActions = useMemo(() => notes.reduce((s, n) => s + n.actionItems.filter(a => a.done).length, 0), [notes]);

  const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
  const pillStyle = (c) => ({ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: `${c}14`, color: c });

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <FileText size={22} style={{ color: 'var(--brand)' }} /> Meeting Notes
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>
            {notes.length} meetings &middot; {totalActions} action items ({doneActions} done)
          </p>
        </div>
        <button onClick={() => setShowNew(!showNew)}
          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', borderRadius: 10, border: 'none', background: showNew ? 'var(--bg3)' : 'var(--brand)', color: showNew ? 'var(--text3)' : '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
          {showNew ? 'Cancel' : <><Plus size={14} /> New Meeting</>}
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20"><LoadingSpinner size={28} /></div>
      ) : (
      <>
      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
        {TYPES.map(t => {
          const count = notes.filter(n => n.type === t.key).length;
          return (
            <button key={t.key} type="button" aria-pressed={filterType === t.key}
              style={{
                ...cardBase, padding: '12px 14px', cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit',
                display: 'flex', alignItems: 'center', gap: 10,
                borderColor: filterType === t.key ? 'var(--brand)' : 'var(--border)',
                background: filterType === t.key ? 'rgba(25,118,210,0.07)' : 'var(--bg2)',
                opacity: count > 0 || filterType === t.key ? 1 : 0.7, transition: 'border-color 0.15s, background 0.15s',
              }}
              onClick={() => setFilterType(filterType === t.key ? 'all' : t.key)}>
              <span style={{ width: 34, height: 34, borderRadius: 10, background: `${t.color}16`, color: t.color, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <t.Icon size={17} />
              </span>
              <span style={{ minWidth: 0 }}>
                <span style={{ display: 'block', fontSize: 17, fontWeight: 800, color: 'var(--text)', lineHeight: 1.1 }}>{count}</span>
                <span style={{ display: 'block', fontSize: 11, color: 'var(--text3)', fontWeight: 600, whiteSpace: 'nowrap' }}>{t.label}</span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Search */}
      <div style={{ display: 'flex', gap: 8 }}>
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 8, background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '0 12px' }}>
          <Search size={14} style={{ color: 'var(--text3)' }} />
          <input value={searchQ} onChange={e => setSearchQ(e.target.value)} placeholder="Search meetings, notes, attendees..."
            style={{ flex: 1, background: 'transparent', border: 'none', padding: '10px 0', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit' }} />
        </div>
      </div>

      {/* New Form */}
      {showNew && (
        <div style={cardBase}>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }}>New Meeting</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 10 }}>
            <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Meeting title..."
              style={{ gridColumn: '1 / -1', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 14, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            <select value={type} onChange={e => setType(e.target.value)}
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
              {TYPES.map(t => <option key={t.key} value={t.key}>{t.label}</option>)}
            </select>
            <input value={date} onChange={e => setDate(e.target.value)} type="date"
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            <input value={attendees} onChange={e => setAttendees(e.target.value)} placeholder="Attendees (comma separated)..."
              style={{ gridColumn: '1 / -1', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
          </div>
          <button onClick={addNote} disabled={!title.trim()}
            style={{ width: '100%', padding: '10px', borderRadius: 10, border: 'none', background: title.trim() ? 'var(--brand)' : 'var(--bg3)', color: title.trim() ? '#fff' : 'var(--text3)', cursor: title.trim() ? 'pointer' : 'default', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
            Create Meeting
          </button>
        </div>
      )}

      {/* Starred */}
      {starred.length > 0 && filterType === 'all' && !searchQ && (
        <div>
          <h3 style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', margin: '0 0 8px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Starred</h3>
          <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4 }}>
            {starred.map(n => {
              const t = TYPES.find(x => x.key === n.type) || TYPES[6];
              return (
                <div key={n.id} onClick={() => setExpandedId(expandedId === n.id ? null : n.id)}
                  style={{ ...cardBase, padding: '10px 14px', minWidth: 180, flexShrink: 0, cursor: 'pointer', borderLeft: `3px solid ${t.color}` }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)' }}>{n.title}</div>
                  <div style={{ fontSize: 10, color: 'var(--text3)', marginTop: 2, display: 'flex', alignItems: 'center', gap: 4 }}><t.Icon size={11} style={{ color: t.color }} /> {t.label} · {n.date}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Notes List */}
      {filtered.length === 0 && (
        <div style={{ ...cardBase, textAlign: 'center', padding: 40 }}>
          <FileText size={32} style={{ color: 'var(--text3)', margin: '0 auto 8px' }} />
          <p style={{ color: 'var(--text3)', fontSize: 13, margin: 0 }}>No meetings found</p>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {filtered.map(note => {
          const t = TYPES.find(x => x.key === note.type) || TYPES[6];
          const isExpanded = expandedId === note.id;
          const isEditing = editingId === note.id;
          return (
            <div key={note.id} style={{ ...cardBase, borderLeft: `3px solid ${t.color}` }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}
                onClick={() => setExpandedId(isExpanded ? null : note.id)}>
                <span style={{ width: 34, height: 34, borderRadius: 10, background: `${t.color}16`, color: t.color, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><t.Icon size={17} /></span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{note.title}</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2, flexWrap: 'wrap' }}>
                    <span style={pillStyle(t.color)}>{t.label}</span>
                    <span style={{ fontSize: 10, color: 'var(--text3)', display: 'flex', alignItems: 'center', gap: 3 }}><Calendar size={9} /> {note.date}</span>
                    {note.attendees.length > 0 && (
                      <span style={{ fontSize: 10, color: 'var(--text3)', display: 'flex', alignItems: 'center', gap: 3 }}><Users size={9} /> {note.attendees.length}</span>
                    )}
                    {note.actionItems.length > 0 && (
                      <span style={{ fontSize: 10, color: 'var(--text3)' }}>{note.actionItems.filter(a => a.done).length}/{note.actionItems.length} actions</span>
                    )}
                  </div>
                </div>
                <button onClick={e => { e.stopPropagation(); toggleStar(note.id); }}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: note.starred ? 'var(--brand)' : 'var(--text3)', padding: 0, display: 'flex' }}>
                  {note.starred ? <Star size={14} fill="currentColor" /> : <StarOff size={14} />}
                </button>
                <button onClick={e => { e.stopPropagation(); deleteNote(note.id); }}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}
                  onMouseEnter={e => e.currentTarget.style.color = 'var(--brand)'}
                  onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                  <Trash2 size={13} />
                </button>
                {isExpanded ? <ChevronUp size={14} style={{ color: 'var(--text3)' }} /> : <ChevronDown size={14} style={{ color: 'var(--text3)' }} />}
              </div>

              {isExpanded && (
                <div style={{ marginTop: 12, borderTop: '1px solid var(--border)', paddingTop: 12 }}>
                  {note.attendees.length > 0 && (
                    <div style={{ display: 'flex', gap: 4, marginBottom: 8, flexWrap: 'wrap' }}>
                      {note.attendees.map(a => (
                        <span key={a} style={{ fontSize: 10, fontWeight: 600, padding: '2px 8px', borderRadius: 20, background: 'var(--bg3)', color: 'var(--text3)' }}>{a}</span>
                      ))}
                    </div>
                  )}

                  {isEditing ? (
                    <div>
                      <textarea value={editContent} onChange={e => setEditContent(e.target.value)}
                        rows={12} style={{ width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '10px', color: 'var(--text)', fontSize: 12, fontFamily: 'monospace', outline: 'none', resize: 'vertical', boxSizing: 'border-box', lineHeight: 1.6 }} />
                      <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                        <button onClick={() => saveEdit(note.id)}
                          style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '5px 12px', borderRadius: 6, border: 'none', background: 'var(--brand)', color: '#fff', cursor: 'pointer', fontSize: 11, fontWeight: 700, fontFamily: 'inherit' }}>
                          <Check size={12} /> Save
                        </button>
                        <button onClick={() => setEditingId(null)}
                          style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '5px 12px', borderRadius: 6, border: '1px solid var(--border)', background: 'var(--bg3)', color: 'var(--text3)', cursor: 'pointer', fontSize: 11, fontWeight: 600, fontFamily: 'inherit' }}>
                          <X size={12} /> Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div onClick={() => startEdit(note)}
                      style={{ cursor: 'text', padding: 10, background: 'var(--bg3)', borderRadius: 8, fontSize: 12, color: 'var(--text2)', lineHeight: 1.7, whiteSpace: 'pre-wrap', minHeight: 60, fontFamily: 'monospace' }}>
                      {note.content || 'Click to add notes...'}
                    </div>
                  )}

                  {/* Action Items */}
                  <div style={{ marginTop: 12 }}>
                    <h4 style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', margin: '0 0 6px', textTransform: 'uppercase' }}>Action Items</h4>
                    {note.actionItems.map(a => (
                      <div key={a.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 0' }}>
                        <input type="checkbox" checked={a.done} onChange={() => toggleAction(note.id, a.id)} style={{ cursor: 'pointer' }} />
                        <span style={{ fontSize: 12, color: a.done ? 'var(--text3)' : 'var(--text)', textDecoration: a.done ? 'line-through' : 'none' }}>{a.text}</span>
                      </div>
                    ))}
                    <input placeholder="Add action item..."
                      onKeyDown={e => { if (e.key === 'Enter' && e.target.value.trim()) { addActionItem(note.id, e.target.value); e.target.value = ''; } }}
                      style={{ width: '100%', marginTop: 4, background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 6, padding: '6px 8px', color: 'var(--text)', fontSize: 11, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
      </>
      )}
    </div>
  );
}
