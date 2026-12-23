import { useState, useMemo } from 'react';
import {
  MessageCircleHeart, Plus, Trash2, Search, ChevronDown, ChevronUp,
  Users, Star, Eye, TrendingUp, Award, Shield,
  ThumbsUp, Heart, Zap, Target, CheckCircle2,
  Crown, Handshake, Laptop, Lightbulb, MessageSquare, Rocket,
} from 'lucide-react';

const LS_KEY = 'rtm-feedback360';
const SEED_FEEDBACK = { cycles: [
  { id: 1, name: 'Q4 2024 Review Cycle', status: 'active', startDate: new Date(Date.now()-14*86400000).toISOString().slice(0,10), endDate: new Date(Date.now()+14*86400000).toISOString().slice(0,10), participants: ['Sarah Chen', 'James Wilson', 'Maria Garcia', 'Alex Kim'], created: Date.now()-14*86400000 },
  { id: 2, name: 'Q3 2024 Review Cycle', status: 'completed', startDate: new Date(Date.now()-120*86400000).toISOString().slice(0,10), endDate: new Date(Date.now()-90*86400000).toISOString().slice(0,10), participants: ['Sarah Chen', 'James Wilson', 'Maria Garcia'], created: Date.now()-120*86400000 },
], reviews: [
  { id: 1, cycleId: 1, reviewer: 'Sarah Chen', reviewee: 'James Wilson', ratings: { communication: 4, technical: 5, teamwork: 4, leadership: 3, growth: 4 }, feedback: 'James consistently delivers high-quality designs and communicates well with engineering.', created: Date.now()-3*86400000 },
  { id: 2, cycleId: 1, reviewer: 'James Wilson', reviewee: 'Sarah Chen', ratings: { communication: 5, technical: 5, teamwork: 5, leadership: 5, growth: 4 }, feedback: 'Sarah is an outstanding tech lead who unblocks the team and writes excellent code.', created: Date.now()-2*86400000 },
]};
const load = () => { try { const d = JSON.parse(localStorage.getItem(LS_KEY)); return d && d.cycles?.length ? d : SEED_FEEDBACK; } catch { return SEED_FEEDBACK; } };
const save = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

const DIMENSIONS = [
  { key: 'communication', label: 'Communication', Icon: MessageSquare, color: '#2196F3' },
  { key: 'teamwork', label: 'Teamwork', Icon: Handshake, color: '#0D47A1' },
  { key: 'leadership', label: 'Leadership', Icon: Crown, color: '#1976D2' },
  { key: 'technical', label: 'Technical Skills', Icon: Laptop, color: '#2196F3' },
  { key: 'initiative', label: 'Initiative', Icon: Rocket, color: '#1565C0' },
  { key: 'reliability', label: 'Reliability', Icon: Target, color: '#C62828' },
  { key: 'growth', label: 'Growth Mindset', Icon: TrendingUp, color: '#2196F3' },
  { key: 'creativity', label: 'Creativity', Icon: Lightbulb, color: '#2196F3' },
];

const CYCLE_STATUS = [
  { key: 'active', label: 'Active', color: '#1565C0' },
  { key: 'closed', label: 'Closed', color: '#6b7280' },
];

export default function Feedback360() {
  const [data, setData] = useState(load);
  const [showNewCycle, setShowNewCycle] = useState(false);
  const [cycleName, setCycleName] = useState('');
  const [activeCycle, setActiveCycle] = useState(null);
  const [showNewReview, setShowNewReview] = useState(false);
  const [reviewer, setReviewer] = useState('');
  const [reviewee, setReviewee] = useState('');
  const [relationship, setRelationship] = useState('peer');
  const [ratings, setRatings] = useState(Object.fromEntries(DIMENSIONS.map(d => [d.key, 3])));
  const [strengths, setStrengths] = useState('');
  const [improvements, setImprovements] = useState('');
  const [comment, setComment] = useState('');
  const [anonymous, setAnonymous] = useState(false);
  const [expandedPerson, setExpandedPerson] = useState(null);
  const [searchQ, setSearchQ] = useState('');

  const persist = (next) => { setData(next); save(next); };

  const createCycle = () => {
    if (!cycleName.trim()) return;
    const cycle = { id: Date.now(), name: cycleName.trim(), status: 'active', created: Date.now() };
    persist({ ...data, cycles: [cycle, ...data.cycles] });
    setCycleName(''); setShowNewCycle(false); setActiveCycle(cycle.id);
  };

  const toggleCycleStatus = (id) => {
    persist({ ...data, cycles: data.cycles.map(c => c.id === id ? { ...c, status: c.status === 'active' ? 'closed' : 'active' } : c) });
  };

  const deleteCycle = (id) => {
    persist({ cycles: data.cycles.filter(c => c.id !== id), reviews: data.reviews.filter(r => r.cycleId !== id) });
    if (activeCycle === id) setActiveCycle(null);
  };

  const submitReview = () => {
    if (!reviewer.trim() || !reviewee.trim() || !activeCycle) return;
    const review = {
      id: Date.now(), cycleId: activeCycle, reviewer: anonymous ? 'Anonymous' : reviewer.trim(),
      reviewee: reviewee.trim(), relationship, ratings: { ...ratings },
      strengths: strengths.trim(), improvements: improvements.trim(),
      comment: comment.trim(), anonymous, created: Date.now(),
    };
    persist({ ...data, reviews: [review, ...data.reviews] });
    setReviewer(''); setReviewee(''); setStrengths(''); setImprovements(''); setComment('');
    setRatings(Object.fromEntries(DIMENSIONS.map(d => [d.key, 3]))); setShowNewReview(false);
  };

  const deleteReview = (id) => persist({ ...data, reviews: data.reviews.filter(r => r.id !== id) });

  const currentCycle = data.cycles.find(c => c.id === activeCycle);
  const cycleReviews = data.reviews.filter(r => r.cycleId === activeCycle);

  const peopleSummary = useMemo(() => {
    const map = {};
    cycleReviews.forEach(r => {
      if (!map[r.reviewee]) map[r.reviewee] = { reviews: [], avgScores: {} };
      map[r.reviewee].reviews.push(r);
    });
    Object.entries(map).forEach(([person, d]) => {
      DIMENSIONS.forEach(dim => {
        const vals = d.reviews.map(r => r.ratings[dim.key] || 3);
        d.avgScores[dim.key] = vals.length > 0 ? (vals.reduce((a, v) => a + v, 0) / vals.length).toFixed(1) : '0';
      });
      d.overall = (DIMENSIONS.reduce((a, dim) => a + parseFloat(d.avgScores[dim.key] || 0), 0) / DIMENSIONS.length).toFixed(1);
    });
    let entries = Object.entries(map);
    if (searchQ.trim()) {
      const q = searchQ.toLowerCase();
      entries = entries.filter(([person]) => person.toLowerCase().includes(q));
    }
    return entries.sort((a, b) => parseFloat(b[1].overall) - parseFloat(a[1].overall));
  }, [cycleReviews, searchQ]);

  const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
  const pillStyle = (c) => ({ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: `${c}14`, color: c });
  const getColor = (v) => v >= 4 ? '#1565C0' : v >= 3 ? '#1976D2' : '#C62828';

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <MessageCircleHeart size={22} style={{ color: '#2196F3' }} /> 360° Feedback
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>
            {data.cycles.length} cycles &middot; {data.reviews.length} reviews &middot; Peer-driven growth
          </p>
        </div>
        <button onClick={() => setShowNewCycle(!showNewCycle)}
          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', borderRadius: 10, border: 'none', background: showNewCycle ? 'var(--bg3)' : 'var(--brand)', color: showNewCycle ? 'var(--text3)' : '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
          {showNewCycle ? 'Cancel' : <><Plus size={14} /> New Cycle</>}
        </button>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 8 }}>
        {[
          { label: 'Active Cycles', value: data.cycles.filter(c => c.status === 'active').length, icon: <Zap size={14} />, color: '#1565C0' },
          { label: 'Total Reviews', value: data.reviews.length, icon: <MessageCircleHeart size={14} />, color: '#2196F3' },
          { label: 'People Reviewed', value: new Set(data.reviews.map(r => r.reviewee)).size, icon: <Users size={14} />, color: '#2196F3' },
          { label: 'Anonymous', value: data.reviews.filter(r => r.anonymous).length, icon: <Shield size={14} />, color: '#0D47A1' },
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

      {/* New Cycle */}
      {showNewCycle && (
        <div style={cardBase}>
          <div style={{ display: 'flex', gap: 8 }}>
            <input value={cycleName} onChange={e => setCycleName(e.target.value)} placeholder="Review cycle name (e.g. Q4 2026)..."
              onKeyDown={e => e.key === 'Enter' && createCycle()}
              style={{ flex: 1, background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            <button onClick={createCycle} disabled={!cycleName.trim()}
              style={{ padding: '8px 16px', borderRadius: 8, border: 'none', background: cycleName.trim() ? 'var(--brand)' : 'var(--bg3)', color: cycleName.trim() ? '#fff' : 'var(--text3)', fontSize: 13, fontWeight: 700, cursor: cycleName.trim() ? 'pointer' : 'default', fontFamily: 'inherit' }}>
              Create
            </button>
          </div>
        </div>
      )}

      {/* Cycle Selector */}
      <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4 }}>
        {data.cycles.map(c => {
          const st = CYCLE_STATUS.find(s => s.key === c.status) || CYCLE_STATUS[0];
          const count = data.reviews.filter(r => r.cycleId === c.id).length;
          return (
            <button key={c.id} onClick={() => setActiveCycle(c.id)}
              style={{ ...cardBase, padding: '10px 14px', cursor: 'pointer', border: activeCycle === c.id ? '2px solid var(--brand)' : '1px solid var(--border)', minWidth: 140, flexShrink: 0, textAlign: 'left' }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)', marginBottom: 4 }}>{c.name}</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={pillStyle(st.color)}>{st.label}</span>
                <span style={{ fontSize: 9, color: 'var(--text3)' }}>{count} reviews</span>
              </div>
              <div style={{ display: 'flex', gap: 4, marginTop: 6 }}>
                <button onClick={e => { e.stopPropagation(); toggleCycleStatus(c.id); }}
                  style={{ padding: '2px 6px', borderRadius: 4, border: 'none', background: 'var(--bg3)', color: 'var(--text3)', fontSize: 8, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
                  {c.status === 'active' ? 'Close' : 'Reopen'}
                </button>
                <button onClick={e => { e.stopPropagation(); deleteCycle(c.id); }}
                  style={{ padding: '2px 6px', borderRadius: 4, border: 'none', background: '#C6282814', color: '#C62828', fontSize: 8, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
                  Delete
                </button>
              </div>
            </button>
          );
        })}
      </div>

      {/* Cycle Content */}
      {currentCycle && (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: 180, display: 'flex', alignItems: 'center', gap: 8, background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '0 12px' }}>
              <Search size={14} style={{ color: 'var(--text3)' }} />
              <input value={searchQ} onChange={e => setSearchQ(e.target.value)} placeholder="Search people..."
                style={{ flex: 1, background: 'transparent', border: 'none', padding: '8px 0', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit' }} />
            </div>
            {currentCycle.status === 'active' && (
              <button onClick={() => setShowNewReview(!showNewReview)}
                style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '6px 12px', borderRadius: 8, border: 'none', background: showNewReview ? 'var(--bg3)' : 'var(--brand)', color: showNewReview ? 'var(--text3)' : '#fff', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
                {showNewReview ? 'Cancel' : <><Plus size={12} /> Review</>}
              </button>
            )}
          </div>

          {/* New Review */}
          {showNewReview && (
            <div style={cardBase}>
              <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }}>Submit Review</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                  <input value={reviewer} onChange={e => setReviewer(e.target.value)} placeholder="Your name..."
                    style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
                  <input value={reviewee} onChange={e => setReviewee(e.target.value)} placeholder="Person to review..."
                    style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
                  <select value={relationship} onChange={e => setRelationship(e.target.value)}
                    style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
                    <option value="peer">Peer</option>
                    <option value="manager">Manager</option>
                    <option value="report">Direct Report</option>
                    <option value="self">Self</option>
                  </select>
                </div>
                <div>
                  <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase' }}>Rate Each Dimension (1-5)</span>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 6, marginTop: 6 }}>
                    {DIMENSIONS.map(d => (
                      <div key={d.key} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <d.Icon size={13} aria-hidden="true" style={{ flexShrink: 0 }} />
                        <span style={{ fontSize: 10, color: 'var(--text3)', minWidth: 60 }}>{d.label}</span>
                        <div style={{ display: 'flex', gap: 2 }}>
                          {[1, 2, 3, 4, 5].map(v => (
                            <button key={v} onClick={() => setRatings({ ...ratings, [d.key]: v })}
                              style={{ width: 20, height: 20, borderRadius: 4, border: 'none', background: ratings[d.key] >= v ? d.color : 'var(--bg3)', color: ratings[d.key] >= v ? '#fff' : 'var(--text3)', fontSize: 9, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
                              {v}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <textarea value={strengths} onChange={e => setStrengths(e.target.value)} placeholder="Key strengths..." rows={2}
                    style={{ background: '#1565C008', border: '1px solid #1565C030', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', resize: 'none', boxSizing: 'border-box' }} />
                  <textarea value={improvements} onChange={e => setImprovements(e.target.value)} placeholder="Areas to improve..." rows={2}
                    style={{ background: '#1976D208', border: '1px solid #1976D230', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', resize: 'none', boxSizing: 'border-box' }} />
                </div>
                <textarea value={comment} onChange={e => setComment(e.target.value)} placeholder="Additional comments..." rows={2}
                  style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', resize: 'none', boxSizing: 'border-box' }} />
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                  <input type="checkbox" checked={anonymous} onChange={e => setAnonymous(e.target.checked)} />
                  <span style={{ fontSize: 12, color: 'var(--text2)' }}>Submit anonymously</span>
                </label>
              </div>
              <button onClick={submitReview} disabled={!reviewer.trim() || !reviewee.trim()}
                style={{ width: '100%', marginTop: 12, padding: '10px', borderRadius: 10, border: 'none', background: reviewer.trim() && reviewee.trim() ? 'var(--brand)' : 'var(--bg3)', color: reviewer.trim() && reviewee.trim() ? '#fff' : 'var(--text3)', cursor: reviewer.trim() && reviewee.trim() ? 'pointer' : 'default', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
                Submit Review
              </button>
            </div>
          )}

          {/* People Summary */}
          {peopleSummary.length === 0 && (
            <div style={{ ...cardBase, textAlign: 'center', padding: 30 }}>
              <MessageCircleHeart size={28} style={{ color: 'var(--text3)', margin: '0 auto 8px' }} />
              <p style={{ color: 'var(--text3)', fontSize: 12, margin: 0 }}>No reviews in this cycle yet</p>
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {peopleSummary.map(([person, d]) => {
              const isExpanded = expandedPerson === person;
              return (
                <div key={person} style={cardBase}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}
                    onClick={() => setExpandedPerson(isExpanded ? null : person)}>
                    <div style={{ width: 36, height: 36, borderRadius: '50%', background: `${getColor(d.overall)}14`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <span style={{ fontSize: 14, fontWeight: 800, color: getColor(d.overall) }}>{d.overall}</span>
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{person}</div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
                        <span style={{ fontSize: 9, color: 'var(--text3)' }}>{d.reviews.length} reviews</span>
                        <div style={{ display: 'flex', gap: 3 }}>
                          {DIMENSIONS.map(dim => (
                            <div key={dim.key} title={`${dim.label}: ${d.avgScores[dim.key]}`}
                              style={{ width: 16, height: 16, borderRadius: 3, background: `${getColor(d.avgScores[dim.key])}20`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                              <span style={{ fontSize: 7, fontWeight: 800, color: getColor(d.avgScores[dim.key]) }}>{Math.round(d.avgScores[dim.key])}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                    {isExpanded ? <ChevronUp size={14} style={{ color: 'var(--text3)' }} /> : <ChevronDown size={14} style={{ color: 'var(--text3)' }} />}
                  </div>

                  {isExpanded && (
                    <div style={{ marginTop: 12, borderTop: '1px solid var(--border)', paddingTop: 12 }}>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 8, marginBottom: 12 }}>
                        {DIMENSIONS.map(dim => (
                          <div key={dim.key} style={{ textAlign: 'center' }}>
                            <dim.Icon size={15} aria-hidden="true" style={{ flexShrink: 0 }} />
                            <div style={{ fontSize: 10, color: 'var(--text3)' }}>{dim.label}</div>
                            <div style={{ fontSize: 18, fontWeight: 800, color: getColor(d.avgScores[dim.key]) }}>{d.avgScores[dim.key]}</div>
                            <div style={{ height: 3, background: 'var(--bg3)', borderRadius: 3, marginTop: 4 }}>
                              <div style={{ height: '100%', width: `${(d.avgScores[dim.key] / 5) * 100}%`, background: getColor(d.avgScores[dim.key]), borderRadius: 3 }} />
                            </div>
                          </div>
                        ))}
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {d.reviews.map(r => (
                          <div key={r.id} style={{ padding: '8px 12px', borderRadius: 8, background: 'var(--bg3)', display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                            <div style={{ flex: 1 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                                <span style={{ fontSize: 11, fontWeight: 700, color: r.anonymous ? '#0D47A1' : 'var(--text)' }}>{r.reviewer}</span>
                                <span style={pillStyle('#2196F3')}>{r.relationship}</span>
                              </div>
                              {r.strengths && <p style={{ fontSize: 11, color: '#1565C0', margin: '0 0 2px' }}>✓ {r.strengths}</p>}
                              {r.improvements && <p style={{ fontSize: 11, color: '#1976D2', margin: '0 0 2px' }}>△ {r.improvements}</p>}
                              {r.comment && <p style={{ fontSize: 11, color: 'var(--text3)', margin: 0 }}>{r.comment}</p>}
                            </div>
                            <button onClick={() => deleteReview(r.id)}
                              style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex', flexShrink: 0 }}
                              onMouseEnter={e => e.currentTarget.style.color = '#C62828'}
                              onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                              <Trash2 size={10} />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      {!currentCycle && data.cycles.length === 0 && (
        <div style={{ ...cardBase, textAlign: 'center', padding: 40 }}>
          <MessageCircleHeart size={32} style={{ color: 'var(--text3)', margin: '0 auto 8px' }} />
          <p style={{ color: 'var(--text3)', fontSize: 13, margin: 0 }}>Create your first review cycle to start</p>
        </div>
      )}
    </div>
  );
}
