import { useState, useMemo } from 'react';
import {
  Banknote, Plus, Trash2, Search, Download, Calendar,
  Users, TrendingUp, CheckCircle, Clock, AlertTriangle, FileText
} from 'lucide-react';

const LS_KEY = 'rtm-payroll';
const CURRENCIES = { USD: '$', EUR: '€', GBP: '£', CAD: 'C$', AUD: 'A$', INR: '₹' };
const PAY_TYPES = ['Salary', 'Hourly', 'Contract', 'Stipend'];
const PAY_FREQ = ['Monthly', 'Bi-Weekly', 'Weekly'];
const STATUSES = ['Pending', 'Processing', 'Paid', 'On Hold', 'Failed'];
const STATUS_COLORS = { Pending: '#f59e0b', Processing: '#3b82f6', Paid: '#10b981', 'On Hold': '#8b5cf6', Failed: '#ef4444' };
const DEDUCTION_TYPES = ['Tax', 'Health Insurance', 'Retirement (401k)', 'Social Security', 'Other'];

const load = () => {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) || 'null') || {
      employees: [
        { id: 1, name: 'Sarah Chen', role: 'Engineering Manager', payType: 'Salary', frequency: 'Monthly', currency: 'USD', gross: 12500, deductions: [
          { type: 'Tax', amount: 2500 }, { type: 'Health Insurance', amount: 450 }, { type: 'Retirement (401k)', amount: 625 },
        ], bankLast4: '4521', department: 'Engineering' },
        { id: 2, name: 'Marcus Johnson', role: 'Senior Developer', payType: 'Salary', frequency: 'Monthly', currency: 'USD', gross: 11000, deductions: [
          { type: 'Tax', amount: 2200 }, { type: 'Health Insurance', amount: 450 }, { type: 'Retirement (401k)', amount: 550 },
        ], bankLast4: '8734', department: 'Engineering' },
        { id: 3, name: 'Priya Patel', role: 'Product Manager', payType: 'Salary', frequency: 'Monthly', currency: 'USD', gross: 10500, deductions: [
          { type: 'Tax', amount: 2100 }, { type: 'Health Insurance', amount: 450 }, { type: 'Social Security', amount: 420 },
        ], bankLast4: '2198', department: 'Product' },
        { id: 4, name: 'Aiko Tanaka', role: 'Product Designer', payType: 'Salary', frequency: 'Monthly', currency: 'USD', gross: 9500, deductions: [
          { type: 'Tax', amount: 1900 }, { type: 'Health Insurance', amount: 400 },
        ], bankLast4: '6677', department: 'Design' },
      ],
      runs: [
        { id: 1, period: 'December 2026', date: '2026-12-01', status: 'Pending', totalGross: 43500, totalNet: 32005 },
        { id: 2, period: 'November 2026', date: '2026-11-01', status: 'Paid', totalGross: 43500, totalNet: 32005 },
        { id: 3, period: 'October 2026', date: '2026-10-01', status: 'Paid', totalGross: 43500, totalNet: 32005 },
      ],
      nextId: 5,
    };
  } catch { return { employees: [], runs: [], nextId: 1 }; }
};
const save = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

export default function Payroll() {
  const [data, setData] = useState(load);
  const [tab, setTab] = useState('employees');
  const [showAdd, setShowAdd] = useState(false);
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState(null);
  const [form, setForm] = useState({ name:'', role:'', payType:'Salary', frequency:'Monthly', currency:'USD', gross:'', bankLast4:'', department:'Engineering' });

  const persist = (next) => { setData(next); save(next); };

  const stats = useMemo(() => {
    const totalGross = data.employees.reduce((s, e) => s + e.gross, 0);
    const totalDeductions = data.employees.reduce((s, e) => s + e.deductions.reduce((ds, d) => ds + d.amount, 0), 0);
    const totalNet = totalGross - totalDeductions;
    return { totalGross, totalDeductions, totalNet, headcount: data.employees.length };
  }, [data.employees]);

  const filtered = useMemo(() => {
    if (!search) return data.employees;
    const s = search.toLowerCase();
    return data.employees.filter(e => e.name.toLowerCase().includes(s) || e.role.toLowerCase().includes(s) || e.department.toLowerCase().includes(s));
  }, [data.employees, search]);

  const addEmployee = () => {
    if (!form.name.trim()) return;
    const emp = { ...form, id: data.nextId, gross: parseFloat(form.gross) || 0, deductions: [], bankLast4: form.bankLast4.trim() };
    persist({ ...data, employees: [...data.employees, emp], nextId: data.nextId + 1 });
    setForm({ name:'', role:'', payType:'Salary', frequency:'Monthly', currency:'USD', gross:'', bankLast4:'', department:'Engineering' });
    setShowAdd(false);
  };

  const deleteEmployee = (id) => persist({ ...data, employees: data.employees.filter(e => e.id !== id) });

  const addDeduction = (empId, type, amount) => {
    persist({ ...data, employees: data.employees.map(e => e.id === empId ? { ...e, deductions: [...e.deductions, { type, amount: parseFloat(amount) || 0 }] } : e) });
  };

  const removeDeduction = (empId, idx) => {
    persist({ ...data, employees: data.employees.map(e => e.id === empId ? { ...e, deductions: e.deductions.filter((_, i) => i !== idx) } : e) });
  };

  const runPayroll = () => {
    const totalGross = data.employees.reduce((s, e) => s + e.gross, 0);
    const totalDed = data.employees.reduce((s, e) => s + e.deductions.reduce((ds, d) => ds + d.amount, 0), 0);
    const now = new Date();
    const period = now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    const run = { id: Date.now(), period, date: now.toISOString().split('T')[0], status: 'Processing', totalGross, totalNet: totalGross - totalDed };
    persist({ ...data, runs: [run, ...data.runs] });
    setTab('runs');
  };

  const updateRunStatus = (id, status) => {
    persist({ ...data, runs: data.runs.map(r => r.id === id ? { ...r, status } : r) });
  };

  const exportCSV = () => {
    const rows = [['Name','Role','Department','Pay Type','Gross','Deductions','Net','Bank']];
    data.employees.forEach(e => {
      const ded = e.deductions.reduce((s, d) => s + d.amount, 0);
      rows.push([e.name, e.role, e.department, e.payType, e.gross, ded, e.gross - ded, `****${e.bankLast4}`]);
    });
    const csv = rows.map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'payroll.csv'; a.click();
    URL.revokeObjectURL(url);
  };

  const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
  const pillStyle = (c) => ({ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: `${c}14`, color: c });
  const inputStyle = { background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box', width: '100%' };

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Banknote size={22} style={{ color: '#10b981' }} /> Payroll
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>
            {data.employees.length} employees &middot; {data.runs.length} pay runs
          </p>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button onClick={exportCSV}
            style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '8px 12px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--text3)', cursor: 'pointer', fontSize: 12, fontWeight: 700, fontFamily: 'inherit' }}>
            <Download size={12} /> CSV
          </button>
          <button onClick={runPayroll}
            style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '8px 12px', borderRadius: 10, border: 'none', background: '#10b981', color: '#fff', cursor: 'pointer', fontSize: 12, fontWeight: 700, fontFamily: 'inherit' }}>
            <Banknote size={12} /> Run Payroll
          </button>
          {tab === 'employees' && (
            <button onClick={() => setShowAdd(!showAdd)}
              style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '8px 12px', borderRadius: 10, border: 'none', background: showAdd ? 'var(--bg3)' : 'var(--brand)', color: showAdd ? 'var(--text3)' : '#fff', cursor: 'pointer', fontSize: 12, fontWeight: 700, fontFamily: 'inherit' }}>
              {showAdd ? 'Cancel' : <><Plus size={12} /> Add</>}
            </button>
          )}
        </div>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 }}>
        {[
          { label: 'Monthly Gross', value: `$${stats.totalGross.toLocaleString()}`, color: '#3b82f6', icon: <TrendingUp size={14} /> },
          { label: 'Deductions', value: `$${stats.totalDeductions.toLocaleString()}`, color: '#ef4444', icon: <AlertTriangle size={14} /> },
          { label: 'Net Payroll', value: `$${stats.totalNet.toLocaleString()}`, color: '#10b981', icon: <CheckCircle size={14} /> },
          { label: 'Headcount', value: stats.headcount, color: '#8b5cf6', icon: <Users size={14} /> },
        ].map(s => (
          <div key={s.label} style={{ ...cardBase, padding: '12px 14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
              <span style={{ color: s.color }}>{s.icon}</span>
              <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase' }}>{s.label}</span>
            </div>
            <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)' }}>{s.value}</div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 6 }}>
        {[{ key: 'employees', label: 'Employees' }, { key: 'runs', label: 'Pay Runs' }].map(t => (
          <button key={t.key} onClick={() => { setTab(t.key); setShowAdd(false); }}
            style={{ padding: '6px 14px', borderRadius: 8, border: 'none', background: tab === t.key ? 'var(--brand)' : 'var(--bg2)', color: tab === t.key ? '#fff' : 'var(--text3)', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'employees' && (
        <>
          <div style={{ position: 'relative' }}>
            <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search employees..."
              style={{ ...inputStyle, paddingLeft: 30 }} />
          </div>

          {showAdd && (
            <div style={cardBase}>
              <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }}>Add Employee</h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8 }}>
                <input value={form.name} onChange={e => setForm({...form,name:e.target.value})} placeholder="Full name..." style={inputStyle} />
                <input value={form.role} onChange={e => setForm({...form,role:e.target.value})} placeholder="Role..." style={inputStyle} />
                <input value={form.department} onChange={e => setForm({...form,department:e.target.value})} placeholder="Department..." style={inputStyle} />
                <select value={form.payType} onChange={e => setForm({...form,payType:e.target.value})} style={{ ...inputStyle, fontSize: 12 }}>
                  {PAY_TYPES.map(p => <option key={p} value={p}>{p}</option>)}
                </select>
                <select value={form.frequency} onChange={e => setForm({...form,frequency:e.target.value})} style={{ ...inputStyle, fontSize: 12 }}>
                  {PAY_FREQ.map(f => <option key={f} value={f}>{f}</option>)}
                </select>
                <input type="number" value={form.gross} onChange={e => setForm({...form,gross:e.target.value})} placeholder="Gross pay..." style={inputStyle} />
                <input value={form.bankLast4} onChange={e => setForm({...form,bankLast4:e.target.value.slice(0,4)})} placeholder="Bank last 4 digits..." maxLength={4} style={inputStyle} />
              </div>
              <button onClick={addEmployee} disabled={!form.name.trim()}
                style={{ width: '100%', marginTop: 12, padding: '10px', borderRadius: 10, border: 'none', background: form.name.trim() ? 'var(--brand)' : 'var(--bg3)', color: form.name.trim() ? '#fff' : 'var(--text3)', cursor: form.name.trim() ? 'pointer' : 'default', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
                Add Employee
              </button>
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {filtered.map(emp => {
              const totalDed = emp.deductions.reduce((s, d) => s + d.amount, 0);
              const net = emp.gross - totalDed;
              const isExp = expanded === emp.id;
              return (
                <div key={emp.id} style={cardBase}>
                  <div style={{ display: 'flex', gap: 12, alignItems: 'center', cursor: 'pointer' }} onClick={() => setExpanded(isExp ? null : emp.id)}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{emp.name}</span>
                        <span style={pillStyle('#6b7280')}>{emp.department}</span>
                        <span style={pillStyle('#3b82f6')}>{emp.payType}</span>
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 2 }}>{emp.role} &middot; {emp.frequency}</div>
                    </div>
                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <div style={{ fontSize: 16, fontWeight: 800, color: '#10b981' }}>${net.toLocaleString()}</div>
                      <div style={{ fontSize: 10, color: 'var(--text3)' }}>net of ${emp.gross.toLocaleString()}</div>
                    </div>
                    <button onClick={e => { e.stopPropagation(); deleteEmployee(emp.id); }}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex', flexShrink: 0 }}
                      onMouseEnter={e => e.currentTarget.style.color = '#ef4444'}
                      onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                      <Trash2 size={12} />
                    </button>
                  </div>

                  {isExp && (
                    <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                        <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)' }}>Deductions</span>
                        {emp.bankLast4 && <span style={{ fontSize: 10, color: 'var(--text3)' }}>Bank: ****{emp.bankLast4}</span>}
                      </div>
                      {emp.deductions.map((d, i) => (
                        <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '4px 10px', background: 'var(--bg3)', borderRadius: 6, marginBottom: 4, fontSize: 12 }}>
                          <span style={{ color: 'var(--text2)' }}>{d.type}</span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span style={{ fontWeight: 700, color: '#ef4444', fontFamily: 'monospace', fontSize: 11 }}>-${d.amount.toLocaleString()}</span>
                            <button onClick={() => removeDeduction(emp.id, i)}
                              style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}>
                              <Trash2 size={10} />
                            </button>
                          </div>
                        </div>
                      ))}
                      <AddDeductionInline empId={emp.id} onAdd={addDeduction} />
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, padding: '8px 10px', background: 'var(--bg3)', borderRadius: 8 }}>
                        <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)' }}>Gross</span>
                        <span style={{ fontSize: 12, fontWeight: 800, color: 'var(--text)' }}>${emp.gross.toLocaleString()}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 10px' }}>
                        <span style={{ fontSize: 11, color: '#ef4444' }}>Total Deductions</span>
                        <span style={{ fontSize: 11, fontWeight: 700, color: '#ef4444' }}>-${totalDed.toLocaleString()}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 10px', background: '#10b98114', borderRadius: 8, marginTop: 2 }}>
                        <span style={{ fontSize: 13, fontWeight: 700, color: '#10b981' }}>Net Pay</span>
                        <span style={{ fontSize: 15, fontWeight: 800, color: '#10b981' }}>${net.toLocaleString()}</span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      {tab === 'runs' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {data.runs.map(run => {
            const sc = STATUS_COLORS[run.status] || '#6b7280';
            return (
              <div key={run.id} style={{ ...cardBase, borderLeft: `4px solid ${sc}` }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{run.period}</div>
                    <div style={{ display: 'flex', gap: 6, marginTop: 4, alignItems: 'center' }}>
                      <span style={pillStyle(sc)}>{run.status}</span>
                      <span style={{ fontSize: 10, color: 'var(--text3)' }}>{run.date}</span>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: 16, fontWeight: 800, color: '#10b981' }}>${run.totalNet.toLocaleString()}</div>
                    <div style={{ fontSize: 10, color: 'var(--text3)' }}>of ${run.totalGross.toLocaleString()} gross</div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 4, marginTop: 8, flexWrap: 'wrap' }}>
                  {STATUSES.map(s => (
                    <button key={s} onClick={() => updateRunStatus(run.id, s)}
                      style={{ padding: '3px 8px', borderRadius: 6, border: 'none', background: run.status === s ? sc : 'var(--bg3)', color: run.status === s ? '#fff' : 'var(--text3)', fontSize: 9, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function AddDeductionInline({ empId, onAdd }) {
  const [show, setShow] = useState(false);
  const [type, setType] = useState('Tax');
  const [amount, setAmount] = useState('');
  const inputStyle = { background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 6, padding: '6px 8px', color: 'var(--text)', fontSize: 11, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' };

  if (!show) return (
    <button onClick={() => setShow(true)}
      style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '4px 10px', borderRadius: 6, border: '1px dashed var(--border)', background: 'none', color: 'var(--text3)', fontSize: 10, cursor: 'pointer', fontFamily: 'inherit', marginTop: 4 }}>
      <Plus size={10} /> Add deduction
    </button>
  );

  return (
    <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>
      <select value={type} onChange={e => setType(e.target.value)} style={{ ...inputStyle, flex: '1 1 100px' }}>
        {DEDUCTION_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
      </select>
      <input type="number" value={amount} onChange={e => setAmount(e.target.value)} placeholder="Amount..." style={{ ...inputStyle, width: 80 }} />
      <button onClick={() => { onAdd(empId, type, amount); setAmount(''); setShow(false); }}
        style={{ padding: '4px 10px', borderRadius: 6, border: 'none', background: 'var(--brand)', color: '#fff', fontSize: 10, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>Add</button>
      <button onClick={() => setShow(false)}
        style={{ padding: '4px 8px', borderRadius: 6, border: 'none', background: 'var(--bg3)', color: 'var(--text3)', fontSize: 10, cursor: 'pointer', fontFamily: 'inherit' }}>X</button>
    </div>
  );
}
