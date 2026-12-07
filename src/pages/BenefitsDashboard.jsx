import { useState, useMemo } from 'react';
import {
  Heart, Plus, Search, Trash2, ChevronDown, ChevronRight, Shield,
  DollarSign, Users, Calendar, CheckCircle2, Clock, AlertCircle, Star
} from 'lucide-react';

const LS_KEY = 'rtm-benefits';
const BENEFIT_TYPES = ['Health Insurance', 'Dental', 'Vision', 'Life Insurance', 'Disability', '401(k)', 'HSA', 'FSA', 'PTO', 'Wellness', 'Education', 'Commuter', 'Other'];
const PLAN_TIERS = ['Individual', 'Individual + Spouse', 'Family', 'Individual + Children'];
const ENROLLMENT_STATUS = ['Active', 'Pending', 'Waived', 'Terminated'];
const STATUS_COLORS = { Active: '#10b981', Pending: '#f59e0b', Waived: '#6b7280', Terminated: '#ef4444' };

const load = () => {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) || 'null') || {
      plans: [
        { id: 1, name: 'Premium Health Plan', type: 'Health Insurance', provider: 'BlueCross BlueShield', tier: 'Family', monthlyCost: 850, employerPays: 680, employeePays: 170, deductible: 1500, outOfPocketMax: 5000, description: 'Comprehensive PPO plan with nationwide coverage. Low copays for in-network providers.', features: ['$25 PCP copay', '$50 specialist copay', 'Prescription coverage', 'Mental health', 'Preventive care 100%'], enrolledCount: 42, openEnrollment: '2027-01-01', starred: true },
        { id: 2, name: 'Standard Dental', type: 'Dental', provider: 'Delta Dental', tier: 'Individual', monthlyCost: 45, employerPays: 45, employeePays: 0, deductible: 50, outOfPocketMax: 1500, description: 'Covers preventive, basic, and major dental services.', features: ['Preventive 100%', 'Basic 80%', 'Major 50%', 'Ortho 50%'], enrolledCount: 65, openEnrollment: '2027-01-01', starred: false },
        { id: 3, name: 'Vision Care Plus', type: 'Vision', provider: 'VSP', tier: 'Individual + Spouse', monthlyCost: 25, employerPays: 25, employeePays: 0, deductible: 0, outOfPocketMax: 300, description: 'Annual eye exams and allowance for frames/lenses or contacts.', features: ['Annual exam $10 copay', '$200 frame allowance', 'Contact lens benefit', 'Lasik discount'], enrolledCount: 48, openEnrollment: '2027-01-01', starred: false },
        { id: 4, name: '401(k) Retirement Plan', type: '401(k)', provider: 'Fidelity', tier: 'Individual', monthlyCost: 0, employerPays: 0, employeePays: 0, deductible: 0, outOfPocketMax: 0, description: 'Company matches 100% of first 4% and 50% of next 2%. Immediate vesting.', features: ['6% max match', 'Immediate vesting', 'Roth option', 'Self-directed brokerage', 'Financial advisor access'], enrolledCount: 58, openEnrollment: 'Always open', starred: true },
        { id: 5, name: 'Life & AD&D Insurance', type: 'Life Insurance', provider: 'MetLife', tier: 'Individual', monthlyCost: 15, employerPays: 15, employeePays: 0, deductible: 0, outOfPocketMax: 0, description: 'Company-paid basic life insurance equal to 2x annual salary, up to $500K.', features: ['2x salary coverage', 'AD&D included', 'Voluntary supplemental', 'Spouse/child coverage available'], enrolledCount: 70, openEnrollment: 'Always open', starred: false },
        { id: 6, name: 'Wellness Stipend', type: 'Wellness', provider: 'Internal', tier: 'Individual', monthlyCost: 100, employerPays: 100, employeePays: 0, deductible: 0, outOfPocketMax: 0, description: '$100/month wellness reimbursement for gym, fitness apps, mental health, etc.', features: ['Gym membership', 'Fitness apps', 'Mental health apps', 'Ergonomic equipment', 'Meditation classes'], enrolledCount: 55, openEnrollment: 'Always open', starred: false },
        { id: 7, name: 'Education Assistance', type: 'Education', provider: 'Internal', tier: 'Individual', monthlyCost: 0, employerPays: 0, employeePays: 0, deductible: 0, outOfPocketMax: 0, description: 'Up to $5,250/year for tuition, courses, certifications, and conferences.', features: ['$5,250 annual limit', 'Tuition reimbursement', 'Certifications', 'Conferences', 'Online courses'], enrolledCount: 32, openEnrollment: 'Always open', starred: false },
      ],
      enrollments: [
        { id: 1, planId: 1, employeeName: 'Sarah Chen', tier: 'Family', status: 'Active', enrollDate: '2026-01-01', dependents: 3, monthlyDeduction: 170 },
        { id: 2, planId: 2, employeeName: 'Sarah Chen', tier: 'Family', status: 'Active', enrollDate: '2026-01-01', dependents: 3, monthlyDeduction: 25 },
        { id: 3, planId: 4, employeeName: 'Sarah Chen', tier: 'Individual', status: 'Active', enrollDate: '2026-01-01', dependents: 0, monthlyDeduction: 0 },
        { id: 4, planId: 1, employeeName: 'David Kim', tier: 'Individual', status: 'Active', enrollDate: '2026-01-01', dependents: 0, monthlyDeduction: 85 },
        { id: 5, planId: 6, employeeName: 'David Kim', tier: 'Individual', status: 'Active', enrollDate: '2026-06-01', dependents: 0, monthlyDeduction: 0 },
        { id: 6, planId: 1, employeeName: 'Maya Johnson', tier: 'Individual + Spouse', status: 'Active', enrollDate: '2026-01-01', dependents: 1, monthlyDeduction: 120 },
        { id: 7, planId: 7, employeeName: 'Tom Brown', tier: 'Individual', status: 'Pending', enrollDate: '2027-01-01', dependents: 0, monthlyDeduction: 0 },
      ],
      nextPlanId: 8,
      nextEnrollId: 8,
    };
  } catch { return { plans: [], enrollments: [], nextPlanId: 1, nextEnrollId: 1 }; }
};
const save = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

export default function BenefitsDashboard() {
  const [data, setData] = useState(load);
  const [tab, setTab] = useState('plans');
  const [showAdd, setShowAdd] = useState(false);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [expanded, setExpanded] = useState(null);
  const [enrolling, setEnrolling] = useState(null);
  const [form, setForm] = useState({ name:'', type:'Health Insurance', provider:'', tier:'Individual', monthlyCost:'', employerPays:'', employeePays:'', deductible:'', outOfPocketMax:'', description:'', features:'' });
  const [enrollForm, setEnrollForm] = useState({ employeeName:'', tier:'Individual', dependents: 0 });

  const persist = (next) => { setData(next); save(next); };

  const stats = useMemo(() => {
    const totalPlans = data.plans.length;
    const totalEnrolled = data.enrollments.filter(e => e.status === 'Active').length;
    const monthlyEmployerCost = data.plans.reduce((s, p) => s + (p.employerPays * p.enrolledCount), 0);
    const monthlyEmployeeCost = data.enrollments.filter(e => e.status === 'Active').reduce((s, e) => s + e.monthlyDeduction, 0);
    return { totalPlans, totalEnrolled, monthlyEmployerCost, monthlyEmployeeCost };
  }, [data.plans, data.enrollments]);

  const filteredPlans = useMemo(() => {
    let r = data.plans;
    if (filterType !== 'all') r = r.filter(p => p.type === filterType);
    if (search) {
      const s = search.toLowerCase();
      r = r.filter(p => p.name.toLowerCase().includes(s) || p.provider.toLowerCase().includes(s) || p.type.toLowerCase().includes(s));
    }
    return r;
  }, [data.plans, search, filterType]);

  const addPlan = () => {
    if (!form.name.trim()) return;
    const plan = { ...form, id: data.nextPlanId, monthlyCost: parseFloat(form.monthlyCost) || 0, employerPays: parseFloat(form.employerPays) || 0, employeePays: parseFloat(form.employeePays) || 0, deductible: parseFloat(form.deductible) || 0, outOfPocketMax: parseFloat(form.outOfPocketMax) || 0, features: form.features.split(',').map(f => f.trim()).filter(Boolean), enrolledCount: 0, openEnrollment: '2027-01-01', starred: false };
    persist({ ...data, plans: [...data.plans, plan], nextPlanId: data.nextPlanId + 1 });
    setForm({ name:'', type:'Health Insurance', provider:'', tier:'Individual', monthlyCost:'', employerPays:'', employeePays:'', deductible:'', outOfPocketMax:'', description:'', features:'' });
    setShowAdd(false);
  };

  const deletePlan = (id) => { persist({ ...data, plans: data.plans.filter(p => p.id !== id), enrollments: data.enrollments.filter(e => e.planId !== id) }); if (expanded === id) setExpanded(null); };
  const toggleStar = (id) => { persist({ ...data, plans: data.plans.map(p => p.id === id ? { ...p, starred: !p.starred } : p) }); };

  const enrollInPlan = (planId) => {
    if (!enrollForm.employeeName.trim()) return;
    const plan = data.plans.find(p => p.id === planId);
    if (!plan) return;
    const enrollment = { id: data.nextEnrollId, planId, employeeName: enrollForm.employeeName, tier: enrollForm.tier, status: 'Active', enrollDate: new Date().toISOString().slice(0, 10), dependents: parseInt(enrollForm.dependents) || 0, monthlyDeduction: plan.employeePays };
    persist({ ...data, enrollments: [...data.enrollments, enrollment], plans: data.plans.map(p => p.id === planId ? { ...p, enrolledCount: p.enrolledCount + 1 } : p), nextEnrollId: data.nextEnrollId + 1 });
    setEnrollForm({ employeeName:'', tier:'Individual', dependents: 0 });
    setEnrolling(null);
  };

  const removeEnrollment = (enrollId, planId) => {
    persist({ ...data, enrollments: data.enrollments.filter(e => e.id !== enrollId), plans: data.plans.map(p => p.id === planId ? { ...p, enrolledCount: Math.max(0, p.enrolledCount - 1) } : p) });
  };

  const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
  const pillStyle = (c) => ({ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: `${c}14`, color: c });
  const inputStyle = { background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box', width: '100%' };
  const btnPrimary = { background: 'var(--brand)', color: '#fff', border: 'none', borderRadius: 8, padding: '8px 16px', fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' };

  const fmt = (n) => `$${n.toLocaleString()}`;

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Heart size={22} color="var(--brand)" /> Benefits Dashboard
          </h1>
          <p style={{ fontSize: 12, color: 'var(--text2)', marginTop: 2 }}>Employee benefits enrollment & management</p>
        </div>
        <button onClick={() => setShowAdd(!showAdd)} style={btnPrimary}><Plus size={14} style={{ marginRight: 4 }} /> Add Plan</button>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 8 }}>
        {[
          { label: 'Available Plans', value: stats.totalPlans, color: '#6b7280', icon: Shield },
          { label: 'Active Enrollments', value: stats.totalEnrolled, color: '#10b981', icon: Users },
          { label: 'Employer Monthly Cost', value: fmt(stats.monthlyEmployerCost), color: '#3b82f6', icon: DollarSign },
          { label: 'Employee Monthly Cost', value: fmt(stats.monthlyEmployeeCost), color: '#f59e0b', icon: DollarSign },
        ].map(s => (
          <div key={s.label} style={{ ...cardBase, padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 36, height: 36, borderRadius: 10, background: `${s.color}14`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <s.icon size={18} color={s.color} />
            </div>
            <div>
              <div style={{ fontSize: 18, fontWeight: 800, color: s.color }}>{s.value}</div>
              <div style={{ fontSize: 10, color: 'var(--text2)' }}>{s.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Tabs + Filters */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
        {['plans', 'enrollments', 'costs'].map(t => (
          <button key={t} onClick={() => setTab(t)} style={{ padding: '6px 14px', borderRadius: 8, border: 'none', fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', background: tab === t ? 'var(--brand)' : 'var(--bg2)', color: tab === t ? '#fff' : 'var(--text2)' }}>
            {t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
        <div style={{ flex: 1 }} />
        <div style={{ position: 'relative' }}>
          <Search size={14} style={{ position: 'absolute', left: 8, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search plans..." style={{ ...inputStyle, paddingLeft: 28, width: 200 }} />
        </div>
        <select value={filterType} onChange={e => setFilterType(e.target.value)} style={{ ...inputStyle, width: 'auto' }}>
          <option value="all">All Types</option>
          {BENEFIT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
        </select>
      </div>

      {/* Add Form */}
      {showAdd && (
        <div style={{ ...cardBase, border: '2px solid var(--brand)' }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', marginBottom: 12 }}>Add Benefit Plan</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8 }}>
            <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Plan name *" style={inputStyle} />
            <select value={form.type} onChange={e => setForm({ ...form, type: e.target.value })} style={inputStyle}>
              {BENEFIT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
            <input value={form.provider} onChange={e => setForm({ ...form, provider: e.target.value })} placeholder="Provider" style={inputStyle} />
            <input value={form.monthlyCost} onChange={e => setForm({ ...form, monthlyCost: e.target.value })} placeholder="Monthly cost" type="number" style={inputStyle} />
            <input value={form.employerPays} onChange={e => setForm({ ...form, employerPays: e.target.value })} placeholder="Employer pays" type="number" style={inputStyle} />
            <input value={form.employeePays} onChange={e => setForm({ ...form, employeePays: e.target.value })} placeholder="Employee pays" type="number" style={inputStyle} />
            <input value={form.deductible} onChange={e => setForm({ ...form, deductible: e.target.value })} placeholder="Deductible" type="number" style={inputStyle} />
            <input value={form.outOfPocketMax} onChange={e => setForm({ ...form, outOfPocketMax: e.target.value })} placeholder="Out-of-pocket max" type="number" style={inputStyle} />
          </div>
          <textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Description..." rows={2} style={{ ...inputStyle, marginTop: 8, resize: 'vertical' }} />
          <input value={form.features} onChange={e => setForm({ ...form, features: e.target.value })} placeholder="Features (comma separated)" style={{ ...inputStyle, marginTop: 8 }} />
          <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
            <button onClick={addPlan} style={btnPrimary}>Add Plan</button>
            <button onClick={() => setShowAdd(false)} style={{ ...btnPrimary, background: 'var(--bg3)', color: 'var(--text2)' }}>Cancel</button>
          </div>
        </div>
      )}

      {/* Plans Tab */}
      {tab === 'plans' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 8 }}>
          {filteredPlans.map(plan => (
            <div key={plan.id} style={cardBase}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                <Star size={16} fill={plan.starred ? '#f59e0b' : 'none'} color={plan.starred ? '#f59e0b' : 'var(--text3)'} style={{ cursor: 'pointer', flexShrink: 0, marginTop: 2 }} onClick={() => toggleStar(plan.id)} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)' }}>{plan.name}</div>
                  <div style={{ fontSize: 11, color: 'var(--text2)', marginTop: 2 }}>{plan.provider} · {plan.type}</div>
                  <p style={{ fontSize: 12, color: 'var(--text2)', margin: '6px 0', lineHeight: 1.5 }}>{plan.description}</p>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(90px, 1fr))', gap: 4, marginTop: 8, marginBottom: 8 }}>
                    <div style={{ background: 'var(--bg3)', borderRadius: 8, padding: '6px 8px', textAlign: 'center' }}>
                      <div style={{ fontSize: 14, fontWeight: 800, color: '#10b981' }}>{fmt(plan.employerPays)}</div>
                      <div style={{ fontSize: 9, color: 'var(--text3)' }}>Employer/mo</div>
                    </div>
                    <div style={{ background: 'var(--bg3)', borderRadius: 8, padding: '6px 8px', textAlign: 'center' }}>
                      <div style={{ fontSize: 14, fontWeight: 800, color: '#f59e0b' }}>{fmt(plan.employeePays)}</div>
                      <div style={{ fontSize: 9, color: 'var(--text3)' }}>Employee/mo</div>
                    </div>
                    <div style={{ background: 'var(--bg3)', borderRadius: 8, padding: '6px 8px', textAlign: 'center' }}>
                      <div style={{ fontSize: 14, fontWeight: 800, color: '#3b82f6' }}>{plan.enrolledCount}</div>
                      <div style={{ fontSize: 9, color: 'var(--text3)' }}>Enrolled</div>
                    </div>
                  </div>

                  {plan.deductible > 0 && (
                    <div style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 4 }}>
                      Deductible: {fmt(plan.deductible)} · OOP Max: {fmt(plan.outOfPocketMax)}
                    </div>
                  )}

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3, marginTop: 6 }}>
                    {plan.features.map((f, i) => (
                      <span key={i} style={pillStyle('#10b981')}>✓ {f}</span>
                    ))}
                  </div>

                  <div style={{ display: 'flex', gap: 4, marginTop: 10, alignItems: 'center' }}>
                    <span style={{ fontSize: 10, color: 'var(--text3)' }}>
                      <Calendar size={10} /> Open enrollment: {plan.openEnrollment}
                    </span>
                    <span style={{ flex: 1 }} />
                    <button onClick={() => { setEnrolling(enrolling === plan.id ? null : plan.id); }} style={{ fontSize: 11, color: 'var(--brand)', background: 'none', border: '1px solid var(--brand)', borderRadius: 6, padding: '4px 10px', cursor: 'pointer', fontFamily: 'inherit', fontWeight: 600 }}>
                      Enroll
                    </button>
                    <Trash2 size={14} color="#ef4444" style={{ cursor: 'pointer' }} onClick={() => deletePlan(plan.id)} />
                  </div>

                  {enrolling === plan.id && (
                    <div style={{ marginTop: 8, padding: 10, background: 'var(--bg3)', borderRadius: 8, display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                      <input value={enrollForm.employeeName} onChange={e => setEnrollForm({ ...enrollForm, employeeName: e.target.value })} placeholder="Employee name" style={{ ...inputStyle, flex: '1 1 140px' }} />
                      <select value={enrollForm.tier} onChange={e => setEnrollForm({ ...enrollForm, tier: e.target.value })} style={{ ...inputStyle, flex: '1 1 120px' }}>
                        {PLAN_TIERS.map(t => <option key={t} value={t}>{t}</option>)}
                      </select>
                      <input type="number" value={enrollForm.dependents} onChange={e => setEnrollForm({ ...enrollForm, dependents: e.target.value })} placeholder="Dependents" min="0" style={{ ...inputStyle, flex: '0 0 80px' }} />
                      <button onClick={() => enrollInPlan(plan.id)} style={{ ...btnPrimary, fontSize: 11, padding: '6px 12px' }}>Enroll</button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
          {filteredPlans.length === 0 && (
            <div style={{ ...cardBase, textAlign: 'center', padding: 32, color: 'var(--text3)', fontSize: 13, gridColumn: '1 / -1' }}>
              No benefit plans found
            </div>
          )}
        </div>
      )}

      {/* Enrollments Tab */}
      {tab === 'enrollments' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {data.enrollments.map(enr => {
            const plan = data.plans.find(p => p.id === enr.planId);
            return (
              <div key={enr.id} style={{ ...cardBase, display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ width: 32, height: 32, borderRadius: 8, background: `${STATUS_COLORS[enr.status]}14`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {enr.status === 'Active' ? <CheckCircle2 size={16} color="#10b981" /> : enr.status === 'Pending' ? <Clock size={16} color="#f59e0b" /> : <AlertCircle size={16} color="#ef4444" />}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{enr.employeeName}</div>
                  <div style={{ fontSize: 11, color: 'var(--text2)' }}>{plan?.name || 'Unknown Plan'} · {enr.tier}</div>
                </div>
                <span style={pillStyle(STATUS_COLORS[enr.status])}>{enr.status}</span>
                {enr.dependents > 0 && <span style={pillStyle('#8b5cf6')}>{enr.dependents} dep</span>}
                <span style={{ fontSize: 12, fontWeight: 700, color: enr.monthlyDeduction > 0 ? '#f59e0b' : '#10b981' }}>
                  {enr.monthlyDeduction > 0 ? `-${fmt(enr.monthlyDeduction)}/mo` : 'Free'}
                </span>
                <span style={{ fontSize: 10, color: 'var(--text3)' }}>{enr.enrollDate}</span>
                <Trash2 size={14} color="#ef4444" style={{ cursor: 'pointer', flexShrink: 0 }} onClick={() => removeEnrollment(enr.id, enr.planId)} />
              </div>
            );
          })}
          {data.enrollments.length === 0 && (
            <div style={{ ...cardBase, textAlign: 'center', padding: 32, color: 'var(--text3)', fontSize: 13 }}>
              No enrollments yet
            </div>
          )}
        </div>
      )}

      {/* Cost Analysis Tab */}
      {tab === 'costs' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 10 }}>
          <div style={cardBase}>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', marginBottom: 12 }}>Cost by Benefit Type</div>
            {BENEFIT_TYPES.map(type => {
              const plans = data.plans.filter(p => p.type === type);
              if (plans.length === 0) return null;
              const totalEmployer = plans.reduce((s, p) => s + (p.employerPays * p.enrolledCount), 0);
              const totalEmployee = plans.reduce((s, p) => s + (p.employeePays * p.enrolledCount), 0);
              const total = totalEmployer + totalEmployee;
              return (
                <div key={type} style={{ marginBottom: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, marginBottom: 4 }}>
                    <span style={{ color: 'var(--text)' }}>{type}</span>
                    <span style={{ fontWeight: 700, color: 'var(--text)' }}>{fmt(total)}/mo</span>
                  </div>
                  <div style={{ display: 'flex', height: 10, borderRadius: 5, overflow: 'hidden', background: 'var(--bg3)' }}>
                    {totalEmployer > 0 && <div style={{ width: `${(totalEmployer / (total || 1)) * 100}%`, background: '#10b981', height: '100%' }} />}
                    {totalEmployee > 0 && <div style={{ width: `${(totalEmployee / (total || 1)) * 100}%`, background: '#f59e0b', height: '100%' }} />}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'var(--text3)', marginTop: 2 }}>
                    <span>Employer: {fmt(totalEmployer)}</span>
                    <span>Employee: {fmt(totalEmployee)}</span>
                  </div>
                </div>
              );
            })}
            <div style={{ display: 'flex', gap: 12, marginTop: 12, fontSize: 11 }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><span style={{ width: 10, height: 10, borderRadius: 2, background: '#10b981' }} /> Employer</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><span style={{ width: 10, height: 10, borderRadius: 2, background: '#f59e0b' }} /> Employee</span>
            </div>
          </div>

          <div style={cardBase}>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', marginBottom: 12 }}>Enrollment Distribution</div>
            {data.plans.map(plan => {
              const pct = data.plans.reduce((m, p) => Math.max(m, p.enrolledCount), 0);
              return (
                <div key={plan.id} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                  <span style={{ fontSize: 11, color: 'var(--text2)', width: 140, flexShrink: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{plan.name}</span>
                  <div style={{ flex: 1, height: 14, background: 'var(--bg3)', borderRadius: 7, overflow: 'hidden' }}>
                    <div style={{ width: `${(plan.enrolledCount / (pct || 1)) * 100}%`, height: '100%', background: 'var(--brand)', borderRadius: 7, transition: 'width 0.3s' }} />
                  </div>
                  <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text)', width: 24, textAlign: 'right' }}>{plan.enrolledCount}</span>
                </div>
              );
            })}
          </div>

          <div style={cardBase}>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', marginBottom: 12 }}>Annual Summary</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {[
                { label: 'Total Annual Employer Cost', value: fmt(stats.monthlyEmployerCost * 12), color: '#10b981' },
                { label: 'Total Annual Employee Cost', value: fmt(stats.monthlyEmployeeCost * 12), color: '#f59e0b' },
                { label: 'Total Benefits Spend', value: fmt((stats.monthlyEmployerCost + stats.monthlyEmployeeCost) * 12), color: '#3b82f6' },
                { label: 'Per Employee Monthly Avg', value: stats.totalEnrolled > 0 ? fmt(Math.round(stats.monthlyEmployerCost / stats.totalEnrolled)) : '$0', color: '#8b5cf6' },
              ].map(item => (
                <div key={item.label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 10px', background: 'var(--bg3)', borderRadius: 8 }}>
                  <span style={{ fontSize: 12, color: 'var(--text2)' }}>{item.label}</span>
                  <span style={{ fontSize: 16, fontWeight: 800, color: item.color }}>{item.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
