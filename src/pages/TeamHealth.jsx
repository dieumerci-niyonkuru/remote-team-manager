import { useState, useMemo } from 'react';
import {
  Heart, Plus, Trash2, TrendingUp, TrendingDown, Minus,
  Users, Calendar, BarChart3, Smile, Frown, Meh, Zap,
  MessageSquare, ThumbsUp, AlertTriangle, Target
} from 'lucide-react';

const LS_KEY = 'rtm-team-health';
const SEED_HEALTH = { checks: [
  { id: 1, date: new Date(Date.now()-7*86400000).toISOString().slice(0,10), ratings: { teamwork: 4, communication: 3, morale: 4, pace: 3, learning: 5 }, participants: 5 },
  { id: 2, date: new Date(Date.now()-14*86400000).toISOString().slice(0,10), ratings: { teamwork: 4, communication: 4, morale: 3, pace: 4, learning: 4 }, participants: 5 },
  { id: 3, date: new Date(Date.now()-21*86400000).toISOString().slice(0,10), ratings: { teamwork: 3, communication: 3, morale: 4, pace: 3, learning: 3 }, participants: 4 },
], notes: [
  { id: 1, text: 'Team feels positive about new sprint cadence', date: new Date(Date.now()-7*86400000).toISOString().slice(0,10) },
  { id: 2, text: 'Need more async communication tools', date: new Date(Date.now()-14*86400000).toISOString().slice(0,10) },
]};
const load = () => { try { const d = JSON.parse(localStorage.getItem(LS_KEY)); return d && d.checks?.length ? d : SEED_HEALTH; } catch { return SEED_HEALTH; } };
const save = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

const DIMENSIONS = [
  { key: 'morale', label: 'Team Morale', emoji: '😊', color: '#f59e0b', desc: 'Overall happiness and motivation' },
  { key: 'collaboration', label: 'Collaboration', emoji: '🤝', color: '#3b82f6', desc: 'How well the team works together' },
  { key: 'velocity', label: 'Delivery Speed', emoji: '🚀', color: '#8b5cf6', desc: 'Shipping pace and predictability' },
  { key: 'quality', label: 'Code Quality', emoji: '💎', color: '#2196F3', desc: 'Bug rate, tech debt, test coverage' },
  { key: 'communication', label: 'Communication', emoji: '💬', color: '#10b981', desc: 'Info flow and transparency' },
  { key: 'worklife', label: 'Work-Life Balance', emoji: '⚖️', color: '#ec4899', desc: 'Sustainable pace and burnout risk' },
  { key: 'learning', label: 'Learning & Growth', emoji: '📚', color: '#14b8a6', desc: 'Skill development opportunities' },
  { key: 'alignment', label: 'Goal Alignment', emoji: '🎯', color: '#ef4444', desc: 'Team clarity on priorities' },
];

const RATINGS = [
  { value: 1, label: 'Critical', color: '#dc2626', icon: <Frown size={14} /> },
  { value: 2, label: 'Poor', color: '#ef4444', icon: <Frown size={14} /> },
  { value: 3, label: 'Needs Work', color: '#f59e0b', icon: <Meh size={14} /> },
  { value: 4, label: 'Good', color: '#10b981', icon: <Smile size={14} /> },
  { value: 5, label: 'Excellent', color: '#059669', icon: <Smile size={14} /> },
];

export default function TeamHealth() {
  const [data, setData] = useState(load);
  const [showNew, setShowNew] = useState(false);
  const [ratings, setRatings] = useState(Object.fromEntries(DIMENSIONS.map(d => [d.key, 3])));
  const [noteText, setNoteText] = useState('');
  const [noteType, setNoteType] = useState('win');
  const [tab, setTab] = useState('dashboard');

  const persist = (next) => { setData(next); save(next); };

  const submitCheck = () => {
    const check = { id: Date.now(), date: Date.now(), ratings: { ...ratings } };
    persist({ ...data, checks: [check, ...data.checks] });
    setRatings(Object.fromEntries(DIMENSIONS.map(d => [d.key, 3])));
    setShowNew(false);
  };

  const addNote = () => {
    if (!noteText.trim()) return;
    const note = { id: Date.now(), text: noteText.trim(), type: noteType, date: Date.now() };
    persist({ ...data, notes: [note, ...data.notes] });
    setNoteText('');
  };

  const deleteNote = (id) => persist({ ...data, notes: data.notes.filter(n => n.id !== id) });
  const deleteCheck = (id) => persist({ ...data, checks: data.checks.filter(c => c.id !== id) });

  const latestCheck = data.checks[0];
  const prevCheck = data.checks[1];

  const getDimTrend = (key) => {
    if (!latestCheck || !prevCheck) return 0;
    return (latestCheck.ratings[key] || 3) - (prevCheck.ratings[key] || 3);
  };

  const overallScore = latestCheck
    ? (DIMENSIONS.reduce((a, d) => a + (latestCheck.ratings[d.key] || 3), 0) / DIMENSIONS.length).toFixed(1)
    : '—';

  const getHealthColor = (score) => {
    if (score >= 4) return '#10b981';
    if (score >= 3) return '#f59e0b';
    return '#ef4444';
  };

  const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
  const pillStyle = (c) => ({ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: `${c}14`, color: c });

  const noteTypes = [
    { key: 'win', label: 'Win', emoji: '🎉', color: '#10b981' },
    { key: 'concern', label: 'Concern', emoji: '⚠️', color: '#f59e0b' },
    { key: 'action', label: 'Action Item', emoji: '📋', color: '#3b82f6' },
    { key: 'shoutout', label: 'Shoutout', emoji: '🌟', color: '#8b5cf6' },
  ];

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Heart size={22} style={{ color: '#ef4444' }} /> Team Health
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>
            {data.checks.length} health checks &middot; Overall: {overallScore}/5
          </p>
        </div>
        <button onClick={() => setShowNew(!showNew)}
          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', borderRadius: 10, border: 'none', background: showNew ? 'var(--bg3)' : 'var(--brand)', color: showNew ? 'var(--text3)' : '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
          {showNew ? 'Cancel' : <><Plus size={14} /> Health Check</>}
        </button>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 6 }}>
        {['dashboard', 'history', 'notes'].map(t => (
          <button key={t} onClick={() => setTab(t)}
            style={{ padding: '6px 14px', borderRadius: 8, border: 'none', background: tab === t ? 'var(--brand)' : 'var(--bg2)', color: tab === t ? '#fff' : 'var(--text3)', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', textTransform: 'capitalize' }}>
            {t}
          </button>
        ))}
      </div>

      {/* New Health Check */}
      {showNew && (
        <div style={cardBase}>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }}>Rate Each Dimension (1-5)</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {DIMENSIONS.map(dim => (
              <div key={dim.key}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontSize: 14 }}>{dim.emoji}</span>
                    <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)' }}>{dim.label}</span>
                  </div>
                  <span style={{ fontSize: 10, color: 'var(--text3)' }}>{dim.desc}</span>
                </div>
                <div style={{ display: 'flex', gap: 4 }}>
                  {RATINGS.map(r => (
                    <button key={r.value} onClick={() => setRatings({ ...ratings, [dim.key]: r.value })}
                      style={{ flex: 1, padding: '6px', borderRadius: 6, border: ratings[dim.key] === r.value ? `2px solid ${r.color}` : '1px solid var(--border)', background: ratings[dim.key] === r.value ? `${r.color}14` : 'var(--bg3)', color: ratings[dim.key] === r.value ? r.color : 'var(--text3)', fontSize: 10, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
                      <span>{r.value}</span>
                      <span style={{ fontSize: 8 }}>{r.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <button onClick={submitCheck}
            style={{ width: '100%', marginTop: 12, padding: '10px', borderRadius: 10, border: 'none', background: 'var(--brand)', color: '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
            Submit Health Check
          </button>
        </div>
      )}

      {/* Dashboard */}
      {tab === 'dashboard' && (
        <>
          {!latestCheck ? (
            <div style={{ ...cardBase, textAlign: 'center', padding: 40 }}>
              <Heart size={32} style={{ color: 'var(--text3)', margin: '0 auto 8px' }} />
              <p style={{ color: 'var(--text3)', fontSize: 13, margin: 0 }}>No health checks yet — run your first one</p>
            </div>
          ) : (
            <>
              {/* Overall Score */}
              <div style={{ ...cardBase, textAlign: 'center' }}>
                <div style={{ fontSize: 48, fontWeight: 800, color: getHealthColor(parseFloat(overallScore)) }}>{overallScore}</div>
                <div style={{ fontSize: 12, color: 'var(--text3)', fontWeight: 600 }}>Overall Health Score</div>
                <div style={{ fontSize: 10, color: 'var(--text3)', marginTop: 4 }}>
                  Last check: {new Date(latestCheck.date).toLocaleDateString()}
                </div>
              </div>

              {/* Dimension Cards */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 8 }}>
                {DIMENSIONS.map(dim => {
                  const score = latestCheck.ratings[dim.key] || 3;
                  const rating = RATINGS.find(r => r.value === score) || RATINGS[2];
                  const trend = getDimTrend(dim.key);
                  return (
                    <div key={dim.key} style={{ ...cardBase, borderLeft: `4px solid ${dim.color}` }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span style={{ fontSize: 18 }}>{dim.emoji}</span>
                          <div>
                            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)' }}>{dim.label}</div>
                            <span style={pillStyle(rating.color)}>{rating.label}</span>
                          </div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div style={{ fontSize: 24, fontWeight: 800, color: rating.color }}>{score}</div>
                          {trend !== 0 && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 2, justifyContent: 'flex-end' }}>
                              {trend > 0 ? <TrendingUp size={10} style={{ color: '#10b981' }} /> : <TrendingDown size={10} style={{ color: '#ef4444' }} />}
                              <span style={{ fontSize: 9, color: trend > 0 ? '#10b981' : '#ef4444', fontWeight: 700 }}>
                                {trend > 0 ? '+' : ''}{trend}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                      <div style={{ marginTop: 8, height: 4, background: 'var(--bg3)', borderRadius: 4 }}>
                        <div style={{ height: '100%', width: `${(score / 5) * 100}%`, background: rating.color, borderRadius: 4 }} />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Alerts */}
              {DIMENSIONS.filter(d => (latestCheck.ratings[d.key] || 3) <= 2).length > 0 && (
                <div style={{ ...cardBase, borderLeft: '4px solid #ef4444' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                    <AlertTriangle size={14} style={{ color: '#ef4444' }} />
                    <span style={{ fontSize: 12, fontWeight: 700, color: '#ef4444' }}>Attention Needed</span>
                  </div>
                  {DIMENSIONS.filter(d => (latestCheck.ratings[d.key] || 3) <= 2).map(d => (
                    <div key={d.key} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 0' }}>
                      <span>{d.emoji}</span>
                      <span style={{ fontSize: 12, color: 'var(--text)' }}>{d.label}</span>
                      <span style={{ fontSize: 11, color: '#ef4444', fontWeight: 700 }}>{latestCheck.ratings[d.key]}/5</span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </>
      )}

      {/* History */}
      {tab === 'history' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {data.checks.length === 0 && (
            <div style={{ ...cardBase, textAlign: 'center', padding: 30 }}>
              <p style={{ color: 'var(--text3)', fontSize: 12, margin: 0 }}>No history yet</p>
            </div>
          )}
          {data.checks.map(check => {
            const avg = (DIMENSIONS.reduce((a, d) => a + (check.ratings[d.key] || 3), 0) / DIMENSIONS.length).toFixed(1);
            return (
              <div key={check.id} style={cardBase}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <div>
                    <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>
                      {new Date(check.date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
                    </span>
                    <span style={{ ...pillStyle(getHealthColor(parseFloat(avg))), marginLeft: 8 }}>{avg}/5</span>
                  </div>
                  <button onClick={() => deleteCheck(check.id)}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}
                    onMouseEnter={e => e.currentTarget.style.color = '#ef4444'}
                    onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                    <Trash2 size={12} />
                  </button>
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {DIMENSIONS.map(d => {
                    const v = check.ratings[d.key] || 3;
                    const r = RATINGS.find(x => x.value === v) || RATINGS[2];
                    return (
                      <div key={d.key} style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '3px 8px', borderRadius: 6, background: `${r.color}14` }}>
                        <span style={{ fontSize: 10 }}>{d.emoji}</span>
                        <span style={{ fontSize: 10, fontWeight: 700, color: r.color }}>{v}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Notes */}
      {tab === 'notes' && (
        <>
          <div style={cardBase}>
            <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
              {noteTypes.map(nt => (
                <button key={nt.key} onClick={() => setNoteType(nt.key)}
                  style={{ padding: '4px 10px', borderRadius: 6, border: noteType === nt.key ? `1px solid ${nt.color}` : '1px solid var(--border)', background: noteType === nt.key ? `${nt.color}14` : 'var(--bg3)', color: noteType === nt.key ? nt.color : 'var(--text3)', fontSize: 10, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
                  {nt.emoji} {nt.label}
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <input value={noteText} onChange={e => setNoteText(e.target.value)} placeholder="Add a team note..."
                onKeyDown={e => e.key === 'Enter' && addNote()}
                style={{ flex: 1, background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
              <button onClick={addNote} disabled={!noteText.trim()}
                style={{ padding: '8px 16px', borderRadius: 8, border: 'none', background: noteText.trim() ? 'var(--brand)' : 'var(--bg3)', color: noteText.trim() ? '#fff' : 'var(--text3)', cursor: noteText.trim() ? 'pointer' : 'default', fontSize: 12, fontWeight: 700, fontFamily: 'inherit' }}>
                Add
              </button>
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {data.notes.length === 0 && (
              <div style={{ ...cardBase, textAlign: 'center', padding: 30 }}>
                <p style={{ color: 'var(--text3)', fontSize: 12, margin: 0 }}>No team notes yet</p>
              </div>
            )}
            {data.notes.map(note => {
              const nt = noteTypes.find(t => t.key === note.type) || noteTypes[0];
              return (
                <div key={note.id} style={{ ...cardBase, padding: '8px 12px', display: 'flex', alignItems: 'center', gap: 8, borderLeft: `3px solid ${nt.color}` }}>
                  <span style={{ fontSize: 14 }}>{nt.emoji}</span>
                  <div style={{ flex: 1 }}>
                    <span style={{ fontSize: 12, color: 'var(--text)' }}>{note.text}</span>
                    <div style={{ fontSize: 9, color: 'var(--text3)', marginTop: 2 }}>{new Date(note.date).toLocaleDateString()}</div>
                  </div>
                  <button onClick={() => deleteNote(note.id)}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}
                    onMouseEnter={e => e.currentTarget.style.color = '#ef4444'}
                    onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                    <Trash2 size={12} />
                  </button>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
