import { useState, useMemo } from 'react';
import { Handshake, Plus, Trash2, Check, ThumbsUp, Edit3, X, ChevronDown, ChevronUp,
  CalendarDays, Laptop, MessageSquare,
  Clock,
} from 'lucide-react';

const LS_KEY = 'rtm-agreements';
const getData = () => { try { return JSON.parse(localStorage.getItem(LS_KEY) || '[]'); } catch { return []; } };
const saveData = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

const CATEGORIES = [
  { key: 'communication', label: 'Communication', Icon: MessageSquare, color: '#2196F3' },
  { key: 'meetings', label: 'Meetings', Icon: CalendarDays, color: '#0D47A1' },
  { key: 'code', label: 'Code & Review', Icon: Laptop, color: '#1565C0' },
  { key: 'availability', label: 'Availability', Icon: Clock, color: '#1976D2' },
  { key: 'culture', label: 'Culture', Icon: Handshake, color: '#C62828' },
];

const TEMPLATES = [
  { cat: 'communication', text: 'Respond to messages within 4 hours during working hours' },
  { cat: 'communication', text: 'Use threads for discussions, keep channels clean' },
  { cat: 'meetings', text: 'All meetings must have an agenda shared beforehand' },
  { cat: 'meetings', text: 'No meeting Fridays — dedicated to deep work' },
  { cat: 'code', text: 'All PRs need at least one approval before merge' },
  { cat: 'code', text: 'Write tests for new features, no exceptions' },
  { cat: 'availability', text: 'Block focus time on calendar, it will be respected' },
  { cat: 'availability', text: 'Update status when AFK for more than 30 minutes' },
  { cat: 'culture', text: 'Assume positive intent in all communications' },
  { cat: 'culture', text: 'Celebrate wins publicly, give feedback privately' },
];

export default function TeamAgreements() {
  const [agreements, setAgreements] = useState(getData);
  const [showAdd, setShowAdd] = useState(false);
  const [newText, setNewText] = useState('');
  const [newCat, setNewCat] = useState('communication');
  const [expanded, setExpanded] = useState(true);
  const [editId, setEditId] = useState(null);
  const [editText, setEditText] = useState('');

  const save = (next) => { setAgreements(next); saveData(next); };

  const addAgreement = (text, cat) => {
    if (!text.trim()) return;
    const item = { id: Date.now(), text: text.trim(), category: cat || newCat, agreed: 0, created: Date.now() };
    save([item, ...agreements]);
    setNewText('');
    setShowAdd(false);
  };

  const deleteAgreement = (id) => save(agreements.filter(a => a.id !== id));

  const agreeWith = (id) => {
    save(agreements.map(a => a.id === id ? { ...a, agreed: (a.agreed || 0) + 1 } : a));
  };

  const startEdit = (a) => { setEditId(a.id); setEditText(a.text); };
  const saveEdit = () => {
    if (!editText.trim()) return;
    save(agreements.map(a => a.id === editId ? { ...a, text: editText.trim() } : a));
    setEditId(null);
    setEditText('');
  };

  const grouped = useMemo(() => {
    const map = {};
    CATEGORIES.forEach(c => { map[c.key] = []; });
    agreements.forEach(a => {
      if (map[a.category]) map[a.category].push(a);
      else map.communication.push(a);
    });
    return map;
  }, [agreements]);

  const usedTemplates = new Set(agreements.map(a => a.text));
  const availableTemplates = TEMPLATES.filter(t => !usedTemplates.has(t.text));

  return (
    <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: expanded ? 14 : 0 }}>
        <button onClick={() => setExpanded(!expanded)}
          style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: 'var(--text)' }}>
          <Handshake size={16} style={{ color: '#1565C0' }} />
          <span style={{ fontSize: 14, fontWeight: 700 }}>Team Agreements</span>
          <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 6, background: 'var(--bg3)', color: 'var(--text3)' }}>{agreements.length}</span>
          {expanded ? <ChevronUp size={12} style={{ color: 'var(--text3)' }} /> : <ChevronDown size={12} style={{ color: 'var(--text3)' }} />}
        </button>
        {expanded && (
          <button onClick={() => setShowAdd(!showAdd)}
            style={{ background: showAdd ? 'var(--bg3)' : '#1565C0', border: 'none', cursor: 'pointer', fontSize: 10, fontWeight: 700, color: showAdd ? 'var(--text3)' : '#fff', padding: '5px 12px', borderRadius: 6, fontFamily: 'inherit' }}>
            {showAdd ? 'Cancel' : '+ Add'}
          </button>
        )}
      </div>

      {!expanded ? null : (
        <>
          {showAdd && (
            <div style={{ padding: '12px', background: 'var(--bg3)', borderRadius: 10, marginBottom: 12, border: '1px solid var(--border)' }}>
              {availableTemplates.length > 0 && (
                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 10, maxHeight: 60, overflowY: 'auto' }}>
                  {availableTemplates.slice(0, 6).map((t, i) => (
                    <button key={i} onClick={() => addAgreement(t.text, t.cat)}
                      style={{ padding: '3px 8px', borderRadius: 6, border: '1px solid var(--border)', background: 'var(--bg)', cursor: 'pointer', fontSize: 10, color: 'var(--text2)', textAlign: 'left' }}>
                      {CATEGORIES.find(c => c.key === t.cat)?.emoji} {t.text.length > 40 ? t.text.slice(0, 40) + '...' : t.text}
                    </button>
                  ))}
                </div>
              )}
              <select value={newCat} onChange={e => setNewCat(e.target.value)}
                style={{ width: '100%', background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 8px', color: 'var(--text)', fontSize: 11, marginBottom: 6, fontFamily: 'inherit', boxSizing: 'border-box', outline: 'none' }}>
                {CATEGORIES.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
              </select>
              <div style={{ display: 'flex', gap: 6 }}>
                <input value={newText} onChange={e => setNewText(e.target.value)} placeholder="Team agreement..."
                  onKeyDown={e => { if (e.key === 'Enter') addAgreement(newText); }}
                  style={{ flex: 1, background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
                <button onClick={() => addAgreement(newText)} disabled={!newText.trim()}
                  style={{ padding: '7px 14px', borderRadius: 8, border: 'none', background: newText.trim() ? '#1565C0' : 'var(--bg)', color: newText.trim() ? '#fff' : 'var(--text3)', cursor: newText.trim() ? 'pointer' : 'default', fontSize: 11, fontWeight: 700, fontFamily: 'inherit' }}>
                  Add
                </button>
              </div>
            </div>
          )}

          {agreements.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 20 }}>
              <Handshake size={20} style={{ color: 'var(--text3)', margin: '0 auto 8px', display: 'block', opacity: 0.5 }} />
              <p style={{ fontSize: 12, color: 'var(--text3)', margin: 0 }}>No agreements yet. Set ground rules for the team.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 300, overflowY: 'auto' }}>
              {CATEGORIES.filter(c => grouped[c.key].length > 0).map(cat => (
                <div key={cat.key}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 6 }}>
                    <cat.Icon size={13} aria-hidden="true" style={{ flexShrink: 0 }} />
                    <span style={{ fontSize: 11, fontWeight: 700, color: cat.color }}>{cat.label}</span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                    {grouped[cat.key].map(a => (
                      <div key={a.id} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, padding: '6px 8px', background: `${cat.color}06`, border: `1px solid ${cat.color}15`, borderRadius: 8 }}>
                        <Check size={12} style={{ color: cat.color, marginTop: 1, flexShrink: 0 }} />
                        {editId === a.id ? (
                          <div style={{ flex: 1, display: 'flex', gap: 4 }}>
                            <input value={editText} onChange={e => setEditText(e.target.value)} autoFocus
                              onKeyDown={e => { if (e.key === 'Enter') saveEdit(); if (e.key === 'Escape') setEditId(null); }}
                              style={{ flex: 1, background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 6, padding: '4px 6px', color: 'var(--text)', fontSize: 11, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
                            <button onClick={saveEdit} style={{ background: cat.color, border: 'none', borderRadius: 6, padding: '4px 8px', cursor: 'pointer', color: '#fff', fontSize: 10, fontWeight: 700 }}>Save</button>
                          </div>
                        ) : (
                          <>
                            <p style={{ flex: 1, fontSize: 11, color: 'var(--text2)', margin: 0, lineHeight: 1.4 }}>{a.text}</p>
                            <div style={{ display: 'flex', gap: 4, alignItems: 'center', flexShrink: 0 }}>
                              <button onClick={() => agreeWith(a.id)}
                                style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 2, fontSize: 9, color: a.agreed > 0 ? cat.color : 'var(--text3)', padding: 0, fontFamily: 'inherit' }}>
                                <ThumbsUp size={9} /> {a.agreed || 0}
                              </button>
                              <button onClick={() => startEdit(a)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}>
                                <Edit3 size={9} />
                              </button>
                              <button onClick={() => deleteAgreement(a.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}
                                onMouseEnter={e => e.currentTarget.style.color = '#C62828'}
                                onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                                <Trash2 size={9} />
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
