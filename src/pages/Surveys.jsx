import { useState, useMemo } from 'react';
import {
  ClipboardList, Plus, Trash2, ChevronDown, ChevronUp, Users, BarChart3,
  Star, Send, CheckCircle2, Clock, Eye, MessageCircle, TrendingUp
} from 'lucide-react';

const LS_KEY = 'rtm-surveys';
const SEED_SURVEYS = [
  { id: 1, title: 'Q4 Employee Satisfaction', type: 'pulse', status: 'active', responses: 12, total: 15, questions: [{ text: 'How satisfied are you with remote work tools?', type: 'rating' }, { text: 'What would improve your work experience?', type: 'text' }], created: Date.now()-7*86400000 },
  { id: 2, title: 'Sprint Retrospective Feedback', type: 'feedback', status: 'active', responses: 5, total: 8, questions: [{ text: 'Rate the sprint process (1-5)', type: 'rating' }, { text: 'What went well?', type: 'text' }, { text: 'What needs improvement?', type: 'text' }], created: Date.now()-3*86400000 },
  { id: 3, title: 'New Office Location Preferences', type: 'engagement', status: 'closed', responses: 15, total: 15, questions: [{ text: 'Preferred location', type: 'choice' }], created: Date.now()-30*86400000 },
];
const load = () => { try { const d = JSON.parse(localStorage.getItem(LS_KEY)); return d?.length ? d : SEED_SURVEYS; } catch { return SEED_SURVEYS; } };
const save = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

const TYPES = [
  { key: 'pulse', label: 'Pulse Check', color: '#3b82f6', icon: '💓' },
  { key: 'feedback', label: 'Feedback', color: '#10b981', icon: '💬' },
  { key: 'engagement', label: 'Engagement', color: '#8b5cf6', icon: '🔥' },
  { key: 'satisfaction', label: 'Satisfaction', color: '#f59e0b', icon: '⭐' },
  { key: 'onboarding', label: 'Onboarding', color: '#2196F3', icon: '🚀' },
  { key: 'exit', label: 'Exit Interview', color: '#ef4444', icon: '👋' },
];

const TEMPLATES = [
  { name: 'Weekly Pulse', type: 'pulse', questions: [
    { text: 'How are you feeling about work this week?', type: 'rating' },
    { text: 'Do you have everything you need to do your best work?', type: 'rating' },
    { text: "What's one thing we could improve?", type: 'text' },
  ]},
  { name: 'Team Satisfaction', type: 'satisfaction', questions: [
    { text: 'How satisfied are you with team communication?', type: 'rating' },
    { text: 'How well do you feel your contributions are recognized?', type: 'rating' },
    { text: 'Rate your work-life balance (1-5)', type: 'rating' },
    { text: 'What would make this team better?', type: 'text' },
  ]},
  { name: 'Manager Feedback', type: 'feedback', questions: [
    { text: 'How well does your manager communicate expectations?', type: 'rating' },
    { text: 'Do you feel supported in your career growth?', type: 'rating' },
    { text: 'How often do you receive useful feedback?', type: 'choice', choices: ['Weekly', 'Bi-weekly', 'Monthly', 'Rarely'] },
    { text: 'Additional comments for your manager', type: 'text' },
  ]},
  { name: 'Engagement Survey', type: 'engagement', questions: [
    { text: 'I feel motivated to go above and beyond', type: 'rating' },
    { text: 'I would recommend this company to a friend', type: 'rating' },
    { text: 'I see myself working here in 2 years', type: 'rating' },
    { text: 'I feel my work has meaning and purpose', type: 'rating' },
    { text: 'What energizes you most about your work?', type: 'text' },
  ]},
  { name: 'New Hire Check-in', type: 'onboarding', questions: [
    { text: 'How clear were your first-week expectations?', type: 'rating' },
    { text: 'Did you feel welcomed by the team?', type: 'rating' },
    { text: 'How helpful was the onboarding documentation?', type: 'rating' },
    { text: 'What was confusing or missing from onboarding?', type: 'text' },
  ]},
];

const Q_TYPES = [
  { key: 'rating', label: 'Rating (1-5)' },
  { key: 'text', label: 'Open Text' },
  { key: 'choice', label: 'Multiple Choice' },
  { key: 'nps', label: 'NPS (0-10)' },
];

export default function Surveys() {
  const [surveys, setSurveys] = useState(load);
  const [tab, setTab] = useState('active');
  const [showNew, setShowNew] = useState(false);
  const [title, setTitle] = useState('');
  const [type, setType] = useState('pulse');
  const [anonymous, setAnonymous] = useState(true);
  const [questions, setQuestions] = useState([]);
  const [newQ, setNewQ] = useState('');
  const [newQType, setNewQType] = useState('rating');
  const [newChoices, setNewChoices] = useState('');
  const [expandedId, setExpandedId] = useState(null);
  const [respondingId, setRespondingId] = useState(null);
  const [responses, setResponses] = useState({});

  const persist = (next) => { setSurveys(next); save(next); };

  const fromTemplate = (tpl) => {
    setTitle(tpl.name);
    setType(tpl.type);
    setQuestions(tpl.questions.map((q, i) => ({ ...q, id: Date.now() + i })));
    setShowNew(true);
  };

  const addQuestion = () => {
    if (!newQ.trim()) return;
    const q = { id: Date.now(), text: newQ.trim(), type: newQType };
    if (newQType === 'choice' && newChoices.trim()) q.choices = newChoices.split(',').map(c => c.trim()).filter(Boolean);
    setQuestions([...questions, q]);
    setNewQ(''); setNewChoices('');
  };

  const removeQuestion = (id) => setQuestions(questions.filter(q => q.id !== id));

  const createSurvey = () => {
    if (!title.trim() || questions.length === 0) return;
    const survey = {
      id: Date.now(), title: title.trim(), type, anonymous, questions,
      status: 'active', created: Date.now(), responses: [],
    };
    persist([survey, ...surveys]);
    setTitle(''); setQuestions([]); setShowNew(false);
  };

  const closeSurvey = (id) => persist(surveys.map(s => s.id === id ? { ...s, status: 'closed', closedAt: Date.now() } : s));
  const reopenSurvey = (id) => persist(surveys.map(s => s.id === id ? { ...s, status: 'active', closedAt: undefined } : s));
  const deleteSurvey = (id) => persist(surveys.filter(s => s.id !== id));

  const submitResponse = (surveyId) => {
    const resp = responses[surveyId];
    if (!resp) return;
    persist(surveys.map(s => {
      if (s.id !== surveyId) return s;
      return { ...s, responses: [...s.responses, { id: Date.now(), answers: resp, at: Date.now() }] };
    }));
    setResponses(r => { const n = { ...r }; delete n[surveyId]; return n; });
    setRespondingId(null);
  };

  const setAnswer = (surveyId, qId, value) => {
    setResponses(r => ({ ...r, [surveyId]: { ...(r[surveyId] || {}), [qId]: value } }));
  };

  const active = useMemo(() => surveys.filter(s => s.status === 'active'), [surveys]);
  const closed = useMemo(() => surveys.filter(s => s.status === 'closed'), [surveys]);
  const list = tab === 'active' ? active : closed;

  const totalResponses = surveys.reduce((a, s) => a + s.responses.length, 0);
  const avgRating = useMemo(() => {
    let sum = 0, count = 0;
    surveys.forEach(s => s.responses.forEach(r => {
      Object.values(r.answers).forEach(v => { const n = Number(v); if (n >= 1 && n <= 5) { sum += n; count++; } });
    }));
    return count > 0 ? (sum / count).toFixed(1) : '—';
  }, [surveys]);

  const getQuestionStats = (survey, qId) => {
    const q = survey.questions.find(x => x.id === qId);
    if (!q) return null;
    const vals = survey.responses.map(r => r.answers[qId]).filter(Boolean);
    if (q.type === 'rating' || q.type === 'nps') {
      const nums = vals.map(Number).filter(n => !isNaN(n));
      const avg = nums.length > 0 ? (nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(1) : '—';
      const dist = {};
      const max = q.type === 'nps' ? 10 : 5;
      for (let i = q.type === 'nps' ? 0 : 1; i <= max; i++) dist[i] = nums.filter(n => n === i).length;
      return { type: q.type, avg, count: nums.length, dist, max };
    }
    if (q.type === 'choice') {
      const dist = {};
      vals.forEach(v => { dist[v] = (dist[v] || 0) + 1; });
      return { type: 'choice', dist, count: vals.length, choices: q.choices || [] };
    }
    return { type: 'text', answers: vals };
  };

  const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
  const pillStyle = (c) => ({ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: `${c}14`, color: c });

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <ClipboardList size={22} style={{ color: 'var(--brand)' }} /> Surveys & Feedback
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>
            {surveys.length} surveys &middot; {totalResponses} responses &middot; Gather anonymous team insights
          </p>
        </div>
        <button onClick={() => setShowNew(!showNew)}
          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', borderRadius: 10, border: 'none', background: showNew ? 'var(--bg3)' : 'var(--brand)', color: showNew ? 'var(--text3)' : '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
          {showNew ? 'Cancel' : <><Plus size={14} /> Create Survey</>}
        </button>
      </div>

      {/* Stats bar */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 8 }}>
        {[
          { label: 'Active', value: active.length, icon: <Clock size={14} />, color: '#3b82f6' },
          { label: 'Total Responses', value: totalResponses, icon: <Users size={14} />, color: '#10b981' },
          { label: 'Avg Rating', value: avgRating, icon: <Star size={14} />, color: '#f59e0b' },
          { label: 'Completed', value: closed.length, icon: <CheckCircle2 size={14} />, color: '#8b5cf6' },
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

      {/* Templates */}
      {showNew && (
        <div>
          <h3 style={{ fontSize: 12, fontWeight: 700, color: 'var(--text3)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Quick Start from Template</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 8 }}>
            {TEMPLATES.map(tpl => {
              const st = TYPES.find(t => t.key === tpl.type);
              return (
                <button key={tpl.name} onClick={() => fromTemplate(tpl)}
                  style={{ ...cardBase, cursor: 'pointer', textAlign: 'left', borderColor: 'var(--border)', transition: 'border-color 0.2s' }}
                  onMouseEnter={e => e.currentTarget.style.borderColor = st?.color || 'var(--brand)'}
                  onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--border)'}>
                  <span style={{ fontSize: 18 }}>{st?.icon}</span>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)', marginTop: 4 }}>{tpl.name}</div>
                  <div style={{ fontSize: 10, color: 'var(--text3)' }}>{tpl.questions.length} questions</div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Create Form */}
      {showNew && (
        <div style={cardBase}>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }}>New Survey</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto auto', gap: 8, marginBottom: 10 }}>
            <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Survey title..."
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 14, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            <select value={type} onChange={e => setType(e.target.value)}
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
              {TYPES.map(t => <option key={t.key} value={t.key}>{t.icon} {t.label}</option>)}
            </select>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text3)', cursor: 'pointer' }}>
              <input type="checkbox" checked={anonymous} onChange={e => setAnonymous(e.target.checked)} /> Anonymous
            </label>
          </div>

          {/* Questions */}
          <div style={{ marginBottom: 10 }}>
            <h4 style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', margin: '0 0 6px', textTransform: 'uppercase' }}>Questions ({questions.length})</h4>
            {questions.map((q, i) => (
              <div key={q.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px', background: 'var(--bg3)', borderRadius: 6, marginBottom: 4 }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', minWidth: 18 }}>{i + 1}.</span>
                <span style={{ flex: 1, fontSize: 12, color: 'var(--text)' }}>{q.text}</span>
                <span style={pillStyle(TYPES.find(t => t.key === type)?.color || '#6b7280')}>{q.type}</span>
                <button onClick={() => removeQuestion(q.id)} style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer', padding: 0, display: 'flex' }}><Trash2 size={12} /></button>
              </div>
            ))}

            <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
              <input value={newQ} onChange={e => setNewQ(e.target.value)} placeholder="Add a question..."
                onKeyDown={e => e.key === 'Enter' && addQuestion()}
                style={{ flex: 1, background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 6, padding: '6px 8px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
              <select value={newQType} onChange={e => setNewQType(e.target.value)}
                style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 6, padding: '6px 8px', color: 'var(--text)', fontSize: 11, fontFamily: 'inherit', outline: 'none' }}>
                {Q_TYPES.map(qt => <option key={qt.key} value={qt.key}>{qt.label}</option>)}
              </select>
              <button onClick={addQuestion} style={{ background: 'var(--brand)', border: 'none', borderRadius: 6, padding: '6px 10px', color: '#fff', cursor: 'pointer', fontSize: 11, fontWeight: 700, fontFamily: 'inherit' }}>Add</button>
            </div>
            {newQType === 'choice' && (
              <input value={newChoices} onChange={e => setNewChoices(e.target.value)} placeholder="Choices (comma separated)..."
                style={{ width: '100%', marginTop: 4, background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 6, padding: '6px 8px', color: 'var(--text)', fontSize: 11, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            )}
          </div>

          <button onClick={createSurvey} disabled={!title.trim() || questions.length === 0}
            style={{ width: '100%', padding: '10px', borderRadius: 10, border: 'none', background: title.trim() && questions.length > 0 ? 'var(--brand)' : 'var(--bg3)', color: title.trim() && questions.length > 0 ? '#fff' : 'var(--text3)', cursor: title.trim() && questions.length > 0 ? 'pointer' : 'default', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
            Launch Survey
          </button>
        </div>
      )}

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 4 }}>
        {[{ id: 'active', label: `Active (${active.length})` }, { id: 'closed', label: `Closed (${closed.length})` }].map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            style={{ padding: '6px 14px', borderRadius: 8, border: tab === t.id ? '1px solid var(--brand)' : '1px solid var(--border)', background: tab === t.id ? 'rgba(25,118,210,0.08)' : 'transparent', color: tab === t.id ? 'var(--brand)' : 'var(--text3)', fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
            {t.label}
          </button>
        ))}
      </div>

      {/* Survey List */}
      {list.length === 0 && (
        <div style={{ ...cardBase, textAlign: 'center', padding: 40 }}>
          <ClipboardList size={32} style={{ color: 'var(--text3)', margin: '0 auto 8px' }} />
          <p style={{ color: 'var(--text3)', fontSize: 13, margin: 0 }}>No {tab} surveys</p>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {list.map(survey => {
          const st = TYPES.find(t => t.key === survey.type) || TYPES[0];
          const isExpanded = expandedId === survey.id;
          const isResponding = respondingId === survey.id;
          return (
            <div key={survey.id} style={{ ...cardBase, borderLeft: `3px solid ${st.color}` }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}
                onClick={() => setExpandedId(isExpanded ? null : survey.id)}>
                <span style={{ fontSize: 18 }}>{st.icon}</span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{survey.title}</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 2 }}>
                    <span style={pillStyle(st.color)}>{st.label}</span>
                    {survey.anonymous && <span style={pillStyle('#6b7280')}>Anonymous</span>}
                    <span style={{ fontSize: 10, color: 'var(--text3)' }}>{survey.questions.length} questions</span>
                    <span style={{ fontSize: 10, color: 'var(--text3)' }}>&middot; {survey.responses.length} responses</span>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  {survey.status === 'active' && (
                    <button onClick={e => { e.stopPropagation(); setRespondingId(isResponding ? null : survey.id); }}
                      style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '5px 10px', borderRadius: 6, border: 'none', background: 'var(--brand)', color: '#fff', cursor: 'pointer', fontSize: 10, fontWeight: 700, fontFamily: 'inherit' }}>
                      <Send size={10} /> Respond
                    </button>
                  )}
                  {survey.status === 'active' ? (
                    <button onClick={e => { e.stopPropagation(); closeSurvey(survey.id); }}
                      style={{ padding: '5px 10px', borderRadius: 6, border: '1px solid var(--border)', background: 'var(--bg3)', color: 'var(--text3)', cursor: 'pointer', fontSize: 10, fontWeight: 600, fontFamily: 'inherit' }}>
                      Close
                    </button>
                  ) : (
                    <button onClick={e => { e.stopPropagation(); reopenSurvey(survey.id); }}
                      style={{ padding: '5px 10px', borderRadius: 6, border: '1px solid var(--border)', background: 'var(--bg3)', color: 'var(--text3)', cursor: 'pointer', fontSize: 10, fontWeight: 600, fontFamily: 'inherit' }}>
                      Reopen
                    </button>
                  )}
                  <button onClick={e => { e.stopPropagation(); deleteSurvey(survey.id); }}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}
                    onMouseEnter={e => e.currentTarget.style.color = '#ef4444'}
                    onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                    <Trash2 size={13} />
                  </button>
                  {isExpanded ? <ChevronUp size={14} style={{ color: 'var(--text3)' }} /> : <ChevronDown size={14} style={{ color: 'var(--text3)' }} />}
                </div>
              </div>

              {/* Response Form */}
              {isResponding && survey.status === 'active' && (
                <div style={{ marginTop: 12, padding: 12, background: 'var(--bg3)', borderRadius: 8, border: '1px solid var(--border)' }}>
                  <h4 style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)', margin: '0 0 10px' }}>Your Response {survey.anonymous && '(Anonymous)'}</h4>
                  {survey.questions.map((q, i) => (
                    <div key={q.id} style={{ marginBottom: 10 }}>
                      <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)', display: 'block', marginBottom: 4 }}>
                        {i + 1}. {q.text}
                      </label>
                      {q.type === 'rating' && (
                        <div style={{ display: 'flex', gap: 6 }}>
                          {[1, 2, 3, 4, 5].map(n => (
                            <button key={n} onClick={() => setAnswer(survey.id, q.id, n)}
                              style={{ width: 32, height: 32, borderRadius: 6, border: responses[survey.id]?.[q.id] === n ? '2px solid var(--brand)' : '1px solid var(--border)', background: responses[survey.id]?.[q.id] === n ? 'rgba(25,118,210,0.1)' : 'var(--bg2)', color: responses[survey.id]?.[q.id] === n ? 'var(--brand)' : 'var(--text3)', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
                              {n}
                            </button>
                          ))}
                        </div>
                      )}
                      {q.type === 'nps' && (
                        <div style={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>
                          {Array.from({ length: 11 }, (_, i) => i).map(n => (
                            <button key={n} onClick={() => setAnswer(survey.id, q.id, n)}
                              style={{ width: 28, height: 28, borderRadius: 4, border: responses[survey.id]?.[q.id] === n ? '2px solid var(--brand)' : '1px solid var(--border)', background: responses[survey.id]?.[q.id] === n ? 'rgba(25,118,210,0.1)' : 'var(--bg2)', color: responses[survey.id]?.[q.id] === n ? 'var(--brand)' : 'var(--text3)', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
                              {n}
                            </button>
                          ))}
                          <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', marginTop: 2 }}>
                            <span style={{ fontSize: 9, color: 'var(--text3)' }}>Not likely</span>
                            <span style={{ fontSize: 9, color: 'var(--text3)' }}>Very likely</span>
                          </div>
                        </div>
                      )}
                      {q.type === 'text' && (
                        <textarea value={responses[survey.id]?.[q.id] || ''} onChange={e => setAnswer(survey.id, q.id, e.target.value)}
                          rows={2} placeholder="Your answer..."
                          style={{ width: '100%', background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 6, padding: '6px 8px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', resize: 'none', boxSizing: 'border-box' }} />
                      )}
                      {q.type === 'choice' && q.choices && (
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          {q.choices.map(c => (
                            <button key={c} onClick={() => setAnswer(survey.id, q.id, c)}
                              style={{ padding: '5px 12px', borderRadius: 6, border: responses[survey.id]?.[q.id] === c ? '1px solid var(--brand)' : '1px solid var(--border)', background: responses[survey.id]?.[q.id] === c ? 'rgba(25,118,210,0.08)' : 'var(--bg2)', color: responses[survey.id]?.[q.id] === c ? 'var(--brand)' : 'var(--text3)', fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
                              {c}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                  <button onClick={() => submitResponse(survey.id)}
                    style={{ width: '100%', padding: '8px', borderRadius: 8, border: 'none', background: 'var(--brand)', color: '#fff', cursor: 'pointer', fontSize: 12, fontWeight: 700, fontFamily: 'inherit' }}>
                    Submit Response
                  </button>
                </div>
              )}

              {/* Results */}
              {isExpanded && survey.responses.length > 0 && (
                <div style={{ marginTop: 12 }}>
                  <h4 style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)', margin: '0 0 10px', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <BarChart3 size={13} style={{ color: 'var(--brand)' }} /> Results ({survey.responses.length} responses)
                  </h4>
                  {survey.questions.map(q => {
                    const stats = getQuestionStats(survey, q.id);
                    if (!stats) return null;
                    return (
                      <div key={q.id} style={{ marginBottom: 12, padding: 10, background: 'var(--bg3)', borderRadius: 8 }}>
                        <p style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)', margin: '0 0 6px' }}>{q.text}</p>
                        {(stats.type === 'rating' || stats.type === 'nps') && (
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                              <span style={{ fontSize: 20, fontWeight: 800, color: 'var(--brand)' }}>{stats.avg}</span>
                              <span style={{ fontSize: 10, color: 'var(--text3)' }}>avg from {stats.count} responses</span>
                            </div>
                            <div style={{ display: 'flex', gap: 2, alignItems: 'flex-end', height: 32 }}>
                              {Object.entries(stats.dist).map(([k, v]) => {
                                const max = Math.max(...Object.values(stats.dist), 1);
                                return (
                                  <div key={k} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
                                    <div style={{ width: '100%', height: Math.max((v / max) * 28, 2), background: 'var(--brand)', borderRadius: 2, opacity: 0.7 + (v / max) * 0.3 }} />
                                    <span style={{ fontSize: 8, color: 'var(--text3)' }}>{k}</span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                        {stats.type === 'choice' && (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                            {Object.entries(stats.dist).sort((a, b) => b[1] - a[1]).map(([k, v]) => (
                              <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <span style={{ fontSize: 11, color: 'var(--text)', minWidth: 80 }}>{k}</span>
                                <div style={{ flex: 1, height: 6, background: 'var(--bg2)', borderRadius: 3, overflow: 'hidden' }}>
                                  <div style={{ height: '100%', width: `${stats.count > 0 ? (v / stats.count) * 100 : 0}%`, background: st.color, borderRadius: 3 }} />
                                </div>
                                <span style={{ fontSize: 10, color: 'var(--text3)', minWidth: 24, textAlign: 'right' }}>{stats.count > 0 ? Math.round((v / stats.count) * 100) : 0}%</span>
                              </div>
                            ))}
                          </div>
                        )}
                        {stats.type === 'text' && (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                            {stats.answers.slice(0, 5).map((a, i) => (
                              <div key={i} style={{ fontSize: 11, color: 'var(--text3)', padding: '4px 6px', background: 'var(--bg2)', borderRadius: 4, lineHeight: 1.4 }}>
                                "{a}"
                              </div>
                            ))}
                            {stats.answers.length > 5 && <span style={{ fontSize: 10, color: 'var(--text3)' }}>+{stats.answers.length - 5} more</span>}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
              {isExpanded && survey.responses.length === 0 && (
                <p style={{ fontSize: 11, color: 'var(--text3)', textAlign: 'center', margin: '12px 0 0' }}>No responses yet</p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
