import { useState, useMemo } from 'react';
import {
  UserCheck, Plus, Search, Trash2, ChevronDown, ChevronRight, Star, Mail,
  Phone, MapPin, Calendar, Briefcase, GripVertical, MessageSquare, Clock
} from 'lucide-react';

const LS_KEY = 'rtm-interviews';
const STAGES = ['Applied', 'Screening', 'Phone Interview', 'Technical', 'Onsite', 'Offer', 'Hired', 'Rejected'];
const STAGE_COLORS = { Applied: '#6b7280', Screening: '#8b5cf6', 'Phone Interview': '#3b82f6', Technical: '#f59e0b', Onsite: '#06b6d4', Offer: '#10b981', Hired: '#22c55e', Rejected: '#ef4444' };
const SOURCES = ['LinkedIn', 'Referral', 'Job Board', 'Company Website', 'Recruiter', 'Career Fair', 'Other'];
const DEPARTMENTS = ['Engineering', 'Design', 'Product', 'Marketing', 'Sales', 'Support', 'HR', 'Finance', 'Operations'];
const RATINGS = [1, 2, 3, 4, 5];

const load = () => {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) || 'null') || {
      candidates: [
        { id: 1, name: 'Alex Rivera', email: 'alex.r@email.com', phone: '+1-555-0101', location: 'San Francisco, CA', role: 'Senior Frontend Engineer', department: 'Engineering', stage: 'Technical', source: 'LinkedIn', appliedDate: '2026-11-15', rating: 4, notes: 'Strong React/TypeScript skills. 6 years exp.', interviews: [
          { id: 1, type: 'Phone Screen', date: '2026-11-18', interviewer: 'Sarah Chen', feedback: 'Great communication skills, solid technical foundation.', rating: 4, status: 'Completed' },
          { id: 2, type: 'Technical Round', date: '2026-12-02', interviewer: 'David Kim', feedback: '', rating: 0, status: 'Scheduled' },
        ], starred: true, resume: 'resume_alex_r.pdf', salary: '$150k-$170k' },
        { id: 2, name: 'Priya Patel', email: 'priya.p@email.com', phone: '+1-555-0202', location: 'Remote (India)', role: 'Product Designer', department: 'Design', stage: 'Onsite', source: 'Referral', appliedDate: '2026-11-10', rating: 5, notes: 'Outstanding portfolio. Referred by Maya Johnson.', interviews: [
          { id: 1, type: 'Phone Screen', date: '2026-11-12', interviewer: 'Lisa Wang', feedback: 'Impressive design thinking approach.', rating: 5, status: 'Completed' },
          { id: 2, type: 'Portfolio Review', date: '2026-11-20', interviewer: 'James Lee', feedback: 'Exceptional case studies. Figma mastery.', rating: 5, status: 'Completed' },
          { id: 3, type: 'Culture Fit', date: '2026-12-01', interviewer: 'HR Team', feedback: '', rating: 0, status: 'Scheduled' },
        ], starred: true, resume: 'resume_priya_p.pdf', salary: '$120k-$140k' },
        { id: 3, name: 'Marcus Thompson', email: 'marcus.t@email.com', phone: '+1-555-0303', location: 'Austin, TX', role: 'DevOps Engineer', department: 'Engineering', stage: 'Screening', source: 'Job Board', appliedDate: '2026-11-25', rating: 3, notes: 'AWS certified. Kubernetes experience.', interviews: [], starred: false, resume: 'resume_marcus_t.pdf', salary: '$130k-$150k' },
        { id: 4, name: 'Emma Wilson', email: 'emma.w@email.com', phone: '+1-555-0404', location: 'New York, NY', role: 'Marketing Manager', department: 'Marketing', stage: 'Offer', source: 'Recruiter', appliedDate: '2026-11-05', rating: 4, notes: 'B2B SaaS marketing background. Hubspot certified.', interviews: [
          { id: 1, type: 'Phone Screen', date: '2026-11-08', interviewer: 'Tom Brown', feedback: 'Strategic thinker with strong data skills.', rating: 4, status: 'Completed' },
          { id: 2, type: 'Case Study', date: '2026-11-15', interviewer: 'Marketing Team', feedback: 'Excellent campaign strategy presentation.', rating: 4, status: 'Completed' },
          { id: 3, type: 'Final Interview', date: '2026-11-22', interviewer: 'VP Marketing', feedback: 'Strong fit. Ready for offer.', rating: 5, status: 'Completed' },
        ], starred: false, resume: 'resume_emma_w.pdf', salary: '$110k-$130k' },
        { id: 5, name: 'Yuki Tanaka', email: 'yuki.t@email.com', phone: '+81-90-1234', location: 'Remote (Tokyo)', role: 'Backend Engineer', department: 'Engineering', stage: 'Applied', source: 'Company Website', appliedDate: '2026-11-28', rating: 0, notes: 'Go and Python expertise. Open source contributor.', interviews: [], starred: false, resume: 'resume_yuki_t.pdf', salary: '$140k-$160k' },
      ],
      nextId: 6,
      nextIntId: 4,
    };
  } catch { return { candidates: [], nextId: 1, nextIntId: 1 }; }
};
const save = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

export default function InterviewPipeline() {
  const [data, setData] = useState(load);
  const [view, setView] = useState('pipeline');
  const [showAdd, setShowAdd] = useState(false);
  const [search, setSearch] = useState('');
  const [filterDept, setFilterDept] = useState('all');
  const [filterStage, setFilterStage] = useState('all');
  const [expanded, setExpanded] = useState(null);
  const [addingInterview, setAddingInterview] = useState(null);
  const [form, setForm] = useState({ name:'', email:'', phone:'', location:'', role:'', department:'Engineering', source:'LinkedIn', salary:'', notes:'' });
  const [intForm, setIntForm] = useState({ type:'Phone Screen', date:'', interviewer:'', feedback:'', rating: 0 });

  const persist = (next) => { setData(next); save(next); };

  const stats = useMemo(() => {
    const total = data.candidates.length;
    const byStage = {};
    STAGES.forEach(s => { byStage[s] = data.candidates.filter(c => c.stage === s).length; });
    const avgRating = total ? (data.candidates.reduce((s, c) => s + c.rating, 0) / total).toFixed(1) : '0.0';
    const activeCount = data.candidates.filter(c => !['Hired','Rejected'].includes(c.stage)).length;
    return { total, byStage, avgRating, activeCount };
  }, [data.candidates]);

  const filtered = useMemo(() => {
    let r = data.candidates;
    if (filterDept !== 'all') r = r.filter(c => c.department === filterDept);
    if (filterStage !== 'all') r = r.filter(c => c.stage === filterStage);
    if (search) {
      const s = search.toLowerCase();
      r = r.filter(c => c.name.toLowerCase().includes(s) || c.role.toLowerCase().includes(s) || c.email.toLowerCase().includes(s));
    }
    return r;
  }, [data.candidates, search, filterDept, filterStage]);

  const addCandidate = () => {
    if (!form.name.trim() || !form.role.trim()) return;
    const candidate = { ...form, id: data.nextId, stage: 'Applied', appliedDate: new Date().toISOString().slice(0, 10), rating: 0, interviews: [], starred: false, resume: '' };
    persist({ ...data, candidates: [...data.candidates, candidate], nextId: data.nextId + 1 });
    setForm({ name:'', email:'', phone:'', location:'', role:'', department:'Engineering', source:'LinkedIn', salary:'', notes:'' });
    setShowAdd(false);
  };

  const deleteCandidate = (id) => { persist({ ...data, candidates: data.candidates.filter(c => c.id !== id) }); if (expanded === id) setExpanded(null); };
  const moveStage = (id, stage) => { persist({ ...data, candidates: data.candidates.map(c => c.id === id ? { ...c, stage } : c) }); };
  const toggleStar = (id) => { persist({ ...data, candidates: data.candidates.map(c => c.id === id ? { ...c, starred: !c.starred } : c) }); };
  const setRating = (id, rating) => { persist({ ...data, candidates: data.candidates.map(c => c.id === id ? { ...c, rating } : c) }); };

  const addInterview = (candId) => {
    if (!intForm.date || !intForm.interviewer.trim()) return;
    const interview = { ...intForm, id: data.nextIntId, status: 'Scheduled' };
    persist({ ...data, candidates: data.candidates.map(c => c.id === candId ? { ...c, interviews: [...c.interviews, interview] } : c), nextIntId: data.nextIntId + 1 });
    setIntForm({ type:'Phone Screen', date:'', interviewer:'', feedback:'', rating: 0 });
    setAddingInterview(null);
  };

  const completeInterview = (candId, intId, feedback, rating) => {
    persist({ ...data, candidates: data.candidates.map(c => c.id === candId ? { ...c, interviews: c.interviews.map(i => i.id === intId ? { ...i, feedback, rating, status: 'Completed' } : i) } : c) });
  };

  const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
  const pillStyle = (c) => ({ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: `${c}14`, color: c });
  const inputStyle = { background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box', width: '100%' };
  const btnPrimary = { background: 'var(--brand)', color: '#fff', border: 'none', borderRadius: 8, padding: '8px 16px', fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' };

  const renderStars = (rating, onClick) => (
    <div style={{ display: 'flex', gap: 2 }}>
      {RATINGS.map(r => (
        <Star key={r} size={14} fill={r <= rating ? '#f59e0b' : 'none'} color={r <= rating ? '#f59e0b' : 'var(--text3)'} style={{ cursor: onClick ? 'pointer' : 'default' }} onClick={() => onClick?.(r)} />
      ))}
    </div>
  );

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <UserCheck size={22} color="var(--brand)" /> Interview Pipeline
          </h1>
          <p style={{ fontSize: 12, color: 'var(--text2)', marginTop: 2 }}>Track candidates through your hiring process</p>
        </div>
        <button onClick={() => setShowAdd(!showAdd)} style={btnPrimary}><Plus size={14} style={{ marginRight: 4 }} /> Add Candidate</button>
      </div>

      {/* Stats Bar */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 }}>
        {[
          { label: 'Total Candidates', value: stats.total, color: '#6b7280' },
          { label: 'Active Pipeline', value: stats.activeCount, color: '#3b82f6' },
          { label: 'Avg Rating', value: `${stats.avgRating} ★`, color: '#f59e0b' },
          { label: 'Offers Extended', value: stats.byStage['Offer'] || 0, color: '#10b981' },
          { label: 'Hired', value: stats.byStage['Hired'] || 0, color: '#22c55e' },
        ].map(s => (
          <div key={s.label} style={{ ...cardBase, padding: '12px 14px', textAlign: 'center' }}>
            <div style={{ fontSize: 20, fontWeight: 800, color: s.color }}>{s.value}</div>
            <div style={{ fontSize: 10, color: 'var(--text2)', marginTop: 2 }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Tabs + Filters */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
        {['pipeline', 'list', 'analytics'].map(t => (
          <button key={t} onClick={() => setView(t)} style={{ padding: '6px 14px', borderRadius: 8, border: 'none', fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', background: view === t ? 'var(--brand)' : 'var(--bg2)', color: view === t ? '#fff' : 'var(--text2)' }}>
            {t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
        <div style={{ flex: 1 }} />
        <div style={{ position: 'relative' }}>
          <Search size={14} style={{ position: 'absolute', left: 8, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search candidates..." style={{ ...inputStyle, paddingLeft: 28, width: 200 }} />
        </div>
        <select value={filterDept} onChange={e => setFilterDept(e.target.value)} style={{ ...inputStyle, width: 'auto' }}>
          <option value="all">All Departments</option>
          {DEPARTMENTS.map(d => <option key={d} value={d}>{d}</option>)}
        </select>
      </div>

      {/* Add Form */}
      {showAdd && (
        <div style={{ ...cardBase, border: '2px solid var(--brand)' }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', marginBottom: 12 }}>New Candidate</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 8 }}>
            <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Full name *" style={inputStyle} />
            <input value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="Email" style={inputStyle} />
            <input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="Phone" style={inputStyle} />
            <input value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} placeholder="Location" style={inputStyle} />
            <input value={form.role} onChange={e => setForm({ ...form, role: e.target.value })} placeholder="Role applying for *" style={inputStyle} />
            <select value={form.department} onChange={e => setForm({ ...form, department: e.target.value })} style={inputStyle}>
              {DEPARTMENTS.map(d => <option key={d} value={d}>{d}</option>)}
            </select>
            <select value={form.source} onChange={e => setForm({ ...form, source: e.target.value })} style={inputStyle}>
              {SOURCES.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
            <input value={form.salary} onChange={e => setForm({ ...form, salary: e.target.value })} placeholder="Salary expectation" style={inputStyle} />
          </div>
          <textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} placeholder="Notes..." rows={2} style={{ ...inputStyle, marginTop: 8, resize: 'vertical' }} />
          <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
            <button onClick={addCandidate} style={btnPrimary}>Add Candidate</button>
            <button onClick={() => setShowAdd(false)} style={{ ...btnPrimary, background: 'var(--bg3)', color: 'var(--text2)' }}>Cancel</button>
          </div>
        </div>
      )}

      {/* Pipeline View (Kanban) */}
      {view === 'pipeline' && (
        <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 8 }}>
          {STAGES.map(stage => {
            const stageCandidates = filtered.filter(c => c.stage === stage);
            return (
              <div key={stage} style={{ minWidth: 240, flex: '0 0 240px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8, padding: '0 4px' }}>
                  <div style={{ width: 8, height: 8, borderRadius: '50%', background: STAGE_COLORS[stage] }} />
                  <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)' }}>{stage}</span>
                  <span style={{ fontSize: 10, color: 'var(--text3)', marginLeft: 'auto' }}>{stageCandidates.length}</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {stageCandidates.map(c => (
                    <div key={c.id} style={{ ...cardBase, padding: 12, cursor: 'pointer', borderLeft: `3px solid ${STAGE_COLORS[stage]}` }} onClick={() => setExpanded(expanded === c.id ? null : c.id)}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Star size={12} fill={c.starred ? '#f59e0b' : 'none'} color={c.starred ? '#f59e0b' : 'var(--text3)'} style={{ cursor: 'pointer', flexShrink: 0 }} onClick={e => { e.stopPropagation(); toggleStar(c.id); }} />
                        <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.name}</span>
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text2)', marginTop: 4 }}>{c.role}</div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 6 }}>
                        {renderStars(c.rating)}
                        <span style={{ fontSize: 9, color: 'var(--text3)', marginLeft: 'auto' }}>{c.source}</span>
                      </div>
                      {c.interviews.length > 0 && (
                        <div style={{ fontSize: 10, color: 'var(--text3)', marginTop: 4, display: 'flex', alignItems: 'center', gap: 4 }}>
                          <MessageSquare size={10} /> {c.interviews.length} interview{c.interviews.length !== 1 ? 's' : ''}
                        </div>
                      )}
                    </div>
                  ))}
                  {stageCandidates.length === 0 && (
                    <div style={{ padding: 16, textAlign: 'center', fontSize: 11, color: 'var(--text3)', border: '1px dashed var(--border)', borderRadius: 8 }}>
                      No candidates
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* List View */}
      {view === 'list' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {filtered.map(c => (
            <div key={c.id} style={cardBase}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }} onClick={() => setExpanded(expanded === c.id ? null : c.id)}>
                {expanded === c.id ? <ChevronDown size={16} color="var(--text2)" /> : <ChevronRight size={16} color="var(--text2)" />}
                <Star size={14} fill={c.starred ? '#f59e0b' : 'none'} color={c.starred ? '#f59e0b' : 'var(--text3)'} style={{ cursor: 'pointer' }} onClick={e => { e.stopPropagation(); toggleStar(c.id); }} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{c.name}</div>
                  <div style={{ fontSize: 11, color: 'var(--text2)' }}>{c.role} · {c.department}</div>
                </div>
                {renderStars(c.rating, (r) => { setRating(c.id, r); })}
                <span style={pillStyle(STAGE_COLORS[c.stage])}>{c.stage}</span>
                <select value={c.stage} onChange={e => moveStage(c.id, e.target.value)} onClick={e => e.stopPropagation()} style={{ ...inputStyle, width: 'auto', fontSize: 11, padding: '4px 6px' }}>
                  {STAGES.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
                <Trash2 size={14} color="#ef4444" style={{ cursor: 'pointer', flexShrink: 0 }} onClick={e => { e.stopPropagation(); deleteCandidate(c.id); }} />
              </div>

              {expanded === c.id && (
                <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8, fontSize: 12 }}>
                    {c.email && <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'var(--text2)' }}><Mail size={12} /> {c.email}</div>}
                    {c.phone && <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'var(--text2)' }}><Phone size={12} /> {c.phone}</div>}
                    {c.location && <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'var(--text2)' }}><MapPin size={12} /> {c.location}</div>}
                    {c.salary && <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'var(--text2)' }}><Briefcase size={12} /> {c.salary}</div>}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'var(--text2)' }}><Calendar size={12} /> Applied: {c.appliedDate}</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'var(--text2)' }}><span style={pillStyle(STAGE_COLORS[c.stage])}>{c.source}</span></div>
                  </div>
                  {c.notes && <p style={{ fontSize: 12, color: 'var(--text2)', margin: '8px 0', lineHeight: 1.5, fontStyle: 'italic' }}>"{c.notes}"</p>}

                  {/* Interviews */}
                  <div style={{ marginTop: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                      <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)' }}>Interviews ({c.interviews.length})</span>
                      <button onClick={() => setAddingInterview(addingInterview === c.id ? null : c.id)} style={{ fontSize: 11, color: 'var(--brand)', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit', fontWeight: 600 }}>
                        + Schedule Interview
                      </button>
                    </div>
                    {addingInterview === c.id && (
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8, padding: 10, background: 'var(--bg3)', borderRadius: 8 }}>
                        <input value={intForm.type} onChange={e => setIntForm({ ...intForm, type: e.target.value })} placeholder="Interview type" style={{ ...inputStyle, flex: '1 1 140px' }} />
                        <input type="date" value={intForm.date} onChange={e => setIntForm({ ...intForm, date: e.target.value })} style={{ ...inputStyle, flex: '1 1 130px' }} />
                        <input value={intForm.interviewer} onChange={e => setIntForm({ ...intForm, interviewer: e.target.value })} placeholder="Interviewer" style={{ ...inputStyle, flex: '1 1 140px' }} />
                        <button onClick={() => addInterview(c.id)} style={{ ...btnPrimary, fontSize: 11, padding: '6px 12px' }}>Schedule</button>
                      </div>
                    )}
                    {c.interviews.map(int => (
                      <div key={int.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0', borderBottom: '1px solid var(--border)', fontSize: 12 }}>
                        <Clock size={12} color="var(--text3)" />
                        <span style={{ fontWeight: 600, color: 'var(--text)' }}>{int.type}</span>
                        <span style={{ color: 'var(--text2)' }}>{int.date}</span>
                        <span style={{ color: 'var(--text3)' }}>by {int.interviewer}</span>
                        <span style={pillStyle(int.status === 'Completed' ? '#10b981' : '#f59e0b')}>{int.status}</span>
                        {int.status === 'Completed' && renderStars(int.rating)}
                        {int.status === 'Scheduled' && (
                          <button onClick={() => completeInterview(c.id, int.id, 'Completed successfully.', 4)} style={{ fontSize: 10, color: '#10b981', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit', fontWeight: 600 }}>✓ Complete</button>
                        )}
                        <span style={{ flex: 1 }} />
                        {int.feedback && <span style={{ color: 'var(--text3)', fontStyle: 'italic', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>"{int.feedback}"</span>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
          {filtered.length === 0 && (
            <div style={{ ...cardBase, textAlign: 'center', padding: 32, color: 'var(--text3)', fontSize: 13 }}>
              No candidates found
            </div>
          )}
        </div>
      )}

      {/* Analytics View */}
      {view === 'analytics' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 10 }}>
          {/* Pipeline Funnel */}
          <div style={cardBase}>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', marginBottom: 12 }}>Pipeline Funnel</div>
            {STAGES.map(stage => {
              const count = stats.byStage[stage] || 0;
              const pct = stats.total > 0 ? Math.round((count / stats.total) * 100) : 0;
              return (
                <div key={stage} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                  <span style={{ fontSize: 11, color: 'var(--text2)', width: 110, flexShrink: 0 }}>{stage}</span>
                  <div style={{ flex: 1, height: 16, background: 'var(--bg3)', borderRadius: 8, overflow: 'hidden' }}>
                    <div style={{ width: `${pct}%`, height: '100%', background: STAGE_COLORS[stage], borderRadius: 8, transition: 'width 0.3s' }} />
                  </div>
                  <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text)', width: 24, textAlign: 'right' }}>{count}</span>
                </div>
              );
            })}
          </div>

          {/* Source Breakdown */}
          <div style={cardBase}>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', marginBottom: 12 }}>Source Breakdown</div>
            {SOURCES.map(source => {
              const count = data.candidates.filter(c => c.source === source).length;
              if (count === 0) return null;
              const pct = Math.round((count / stats.total) * 100);
              return (
                <div key={source} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                  <span style={{ fontSize: 11, color: 'var(--text2)', width: 110, flexShrink: 0 }}>{source}</span>
                  <div style={{ flex: 1, height: 12, background: 'var(--bg3)', borderRadius: 6, overflow: 'hidden' }}>
                    <div style={{ width: `${pct}%`, height: '100%', background: 'var(--brand)', borderRadius: 6 }} />
                  </div>
                  <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text)', width: 24, textAlign: 'right' }}>{count}</span>
                </div>
              );
            })}
          </div>

          {/* Department Distribution */}
          <div style={cardBase}>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', marginBottom: 12 }}>By Department</div>
            {DEPARTMENTS.map(dept => {
              const count = data.candidates.filter(c => c.department === dept).length;
              if (count === 0) return null;
              return (
                <div key={dept} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '4px 0', borderBottom: '1px solid var(--border)' }}>
                  <span style={{ fontSize: 12, color: 'var(--text)' }}>{dept}</span>
                  <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--brand)' }}>{count}</span>
                </div>
              );
            })}
          </div>

          {/* Upcoming Interviews */}
          <div style={cardBase}>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', marginBottom: 12 }}>Upcoming Interviews</div>
            {data.candidates.flatMap(c => c.interviews.filter(i => i.status === 'Scheduled').map(i => ({ ...i, candidateName: c.name, candidateRole: c.role }))).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 8).map(int => (
              <div key={`${int.candidateName}-${int.id}`} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0', borderBottom: '1px solid var(--border)', fontSize: 12 }}>
                <Calendar size={12} color="var(--brand)" />
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, color: 'var(--text)' }}>{int.candidateName}</div>
                  <div style={{ fontSize: 10, color: 'var(--text3)' }}>{int.type} · {int.interviewer}</div>
                </div>
                <span style={{ fontSize: 10, color: 'var(--text2)' }}>{int.date}</span>
              </div>
            ))}
            {data.candidates.flatMap(c => c.interviews.filter(i => i.status === 'Scheduled')).length === 0 && (
              <div style={{ fontSize: 12, color: 'var(--text3)', textAlign: 'center', padding: 16 }}>No upcoming interviews</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
