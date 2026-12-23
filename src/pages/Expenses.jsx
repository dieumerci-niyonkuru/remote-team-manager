import { useState, useMemo } from 'react';
import {
  Receipt, Plus, Trash2, DollarSign, TrendingUp, TrendingDown,
  Calendar, Tag, Filter, Download, CheckCircle2, Clock, XCircle, Edit3,
  Laptop, Library, Monitor, Package, Paperclip, Plane, Utensils,
} from 'lucide-react';

const LS_KEY = 'rtm-expenses';
const SEED_EXPENSES = { expenses: [
  { id: 1, title: 'AWS Hosting - December', category: 'software', amount: 2400, status: 'approved', date: new Date(Date.now()-5*86400000).toISOString().slice(0,10), submitter: 'Sarah Chen', receipt: true, created: Date.now()-5*86400000 },
  { id: 2, title: 'Figma Team Plan', category: 'software', amount: 45, status: 'approved', date: new Date(Date.now()-10*86400000).toISOString().slice(0,10), submitter: 'James Wilson', receipt: true, created: Date.now()-10*86400000 },
  { id: 3, title: 'Team Lunch - Sprint Review', category: 'meals', amount: 185, status: 'pending', date: new Date(Date.now()-2*86400000).toISOString().slice(0,10), submitter: 'Maria Garcia', receipt: false, created: Date.now()-2*86400000 },
  { id: 4, title: 'Conference Ticket - DevSummit', category: 'travel', amount: 599, status: 'pending', date: new Date(Date.now()-1*86400000).toISOString().slice(0,10), submitter: 'Alex Kim', receipt: true, created: Date.now()-86400000 },
  { id: 5, title: 'Office Supplies', category: 'office', amount: 120, status: 'rejected', date: new Date(Date.now()-15*86400000).toISOString().slice(0,10), submitter: 'Emily Brown', receipt: true, created: Date.now()-15*86400000 },
], budgets: { software: 5000, travel: 2000, meals: 500, office: 300 } };
const load = () => { try { const d = JSON.parse(localStorage.getItem(LS_KEY)); return d && d.expenses?.length ? d : SEED_EXPENSES; } catch { return SEED_EXPENSES; } };
const save = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

const CATEGORIES = [
  { key: 'software', label: 'Software', color: '#2196F3', Icon: Laptop },
  { key: 'hardware', label: 'Hardware', color: '#0D47A1', Icon: Monitor },
  { key: 'travel', label: 'Travel', color: '#1565C0', Icon: Plane },
  { key: 'meals', label: 'Meals', color: '#1976D2', Icon: Utensils },
  { key: 'office', label: 'Office Supply', color: '#2196F3', Icon: Paperclip },
  { key: 'training', label: 'Training', color: '#2196F3', Icon: Library },
  { key: 'other', label: 'Other', color: '#6b7280', Icon: Package },
];

const STATUSES = [
  { key: 'pending', label: 'Pending', color: '#1976D2', icon: <Clock size={12} /> },
  { key: 'approved', label: 'Approved', color: '#1565C0', icon: <CheckCircle2 size={12} /> },
  { key: 'rejected', label: 'Rejected', color: '#C62828', icon: <XCircle size={12} /> },
  { key: 'reimbursed', label: 'Reimbursed', color: '#2196F3', icon: <DollarSign size={12} /> },
];

export default function Expenses() {
  const [data, setData] = useState(load);
  const [tab, setTab] = useState('expenses');
  const [showNew, setShowNew] = useState(false);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('software');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [filterCat, setFilterCat] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterRange, setFilterRange] = useState('all');
  const [editBudget, setEditBudget] = useState(null);
  const [budgetAmt, setBudgetAmt] = useState('');

  const persist = (next) => { setData(next); save(next); };

  const addExpense = () => {
    if (!title.trim() || !amount) return;
    const expense = {
      id: Date.now(), title: title.trim(), amount: parseFloat(amount),
      category, date, notes: notes.trim(), status: 'pending', created: Date.now(),
    };
    persist({ ...data, expenses: [expense, ...data.expenses] });
    setTitle(''); setAmount(''); setNotes(''); setShowNew(false);
  };

  const updateStatus = (id, status) => {
    persist({ ...data, expenses: data.expenses.map(e => e.id === id ? { ...e, status } : e) });
  };

  const deleteExpense = (id) => persist({ ...data, expenses: data.expenses.filter(e => e.id !== id) });

  const setBudget = (cat) => {
    if (!budgetAmt) return;
    persist({ ...data, budgets: { ...data.budgets, [cat]: parseFloat(budgetAmt) } });
    setEditBudget(null); setBudgetAmt('');
  };

  const filtered = useMemo(() => {
    let list = data.expenses;
    if (filterCat !== 'all') list = list.filter(e => e.category === filterCat);
    if (filterStatus !== 'all') list = list.filter(e => e.status === filterStatus);
    if (filterRange !== 'all') {
      const now = new Date();
      const ranges = {
        week: 7, month: 30, quarter: 90, year: 365,
      };
      const days = ranges[filterRange] || 999999;
      const cutoff = now.getTime() - days * 86400000;
      list = list.filter(e => new Date(e.date).getTime() >= cutoff);
    }
    return list;
  }, [data.expenses, filterCat, filterStatus, filterRange]);

  const totalSpent = useMemo(() => filtered.reduce((s, e) => s + e.amount, 0), [filtered]);
  const pending = useMemo(() => filtered.filter(e => e.status === 'pending').reduce((s, e) => s + e.amount, 0), [filtered]);
  const approved = useMemo(() => filtered.filter(e => e.status === 'approved' || e.status === 'reimbursed').reduce((s, e) => s + e.amount, 0), [filtered]);
  const byCategory = useMemo(() => {
    const m = {};
    filtered.forEach(e => { m[e.category] = (m[e.category] || 0) + e.amount; });
    return m;
  }, [filtered]);

  const exportCSV = () => {
    const header = 'Date,Title,Category,Amount,Status,Notes\n';
    const rows = filtered.map(e =>
      `${e.date},"${e.title}",${e.category},${e.amount.toFixed(2)},${e.status},"${e.notes || ''}"`
    ).join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'expenses.csv'; a.click();
    URL.revokeObjectURL(url);
  };

  const fmt = (n) => '$' + n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
  const pillStyle = (c) => ({ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: `${c}14`, color: c });

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Receipt size={22} style={{ color: 'var(--brand)' }} /> Expense Tracker
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>
            {data.expenses.length} expenses &middot; Track spending, approvals, and budgets
          </p>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button onClick={exportCSV} style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '8px 12px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--text3)', cursor: 'pointer', fontSize: 12, fontWeight: 600, fontFamily: 'inherit' }}>
            <Download size={13} /> Export
          </button>
          <button onClick={() => setShowNew(!showNew)}
            style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', borderRadius: 10, border: 'none', background: showNew ? 'var(--bg3)' : 'var(--brand)', color: showNew ? 'var(--text3)' : '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
            {showNew ? 'Cancel' : <><Plus size={14} /> Add Expense</>}
          </button>
        </div>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 }}>
        {[
          { label: 'Total Spent', value: fmt(totalSpent), icon: <DollarSign size={14} />, color: '#2196F3' },
          { label: 'Pending', value: fmt(pending), icon: <Clock size={14} />, color: '#1976D2' },
          { label: 'Approved', value: fmt(approved), icon: <CheckCircle2 size={14} />, color: '#1565C0' },
          { label: 'This Month', value: fmt(data.expenses.filter(e => { const d = new Date(e.date); const n = new Date(); return d.getMonth() === n.getMonth() && d.getFullYear() === n.getFullYear(); }).reduce((s, e) => s + e.amount, 0)), icon: <Calendar size={14} />, color: '#0D47A1' },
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

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 4 }}>
        {[{ id: 'expenses', label: 'Expenses' }, { id: 'budgets', label: 'Budgets' }, { id: 'breakdown', label: 'Breakdown' }].map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            style={{ padding: '6px 14px', borderRadius: 8, border: tab === t.id ? '1px solid var(--brand)' : '1px solid var(--border)', background: tab === t.id ? 'rgba(25,118,210,0.08)' : 'transparent', color: tab === t.id ? 'var(--brand)' : 'var(--text3)', fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
            {t.label}
          </button>
        ))}
      </div>

      {/* New Form */}
      {showNew && (
        <div style={cardBase}>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }}>New Expense</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 10 }}>
            <input value={title} onChange={e => setTitle(e.target.value)} placeholder="What was it for?"
              style={{ gridColumn: '1 / -1', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 14, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '0 10px' }}>
              <DollarSign size={14} style={{ color: 'var(--text3)' }} />
              <input value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00" type="number" step="0.01"
                style={{ flex: 1, background: 'transparent', border: 'none', padding: '8px 0', color: 'var(--text)', fontSize: 14, outline: 'none', fontFamily: 'inherit' }} />
            </div>
            <input value={date} onChange={e => setDate(e.target.value)} type="date"
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            <select value={category} onChange={e => setCategory(e.target.value)}
              style={{ gridColumn: '1 / -1', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
              {CATEGORIES.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
            </select>
            <textarea value={notes} onChange={e => setNotes(e.target.value)} placeholder="Notes (optional)..." rows={2}
              style={{ gridColumn: '1 / -1', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', resize: 'none', boxSizing: 'border-box' }} />
          </div>
          <button onClick={addExpense} disabled={!title.trim() || !amount}
            style={{ width: '100%', padding: '10px', borderRadius: 10, border: 'none', background: title.trim() && amount ? 'var(--brand)' : 'var(--bg3)', color: title.trim() && amount ? '#fff' : 'var(--text3)', cursor: title.trim() && amount ? 'pointer' : 'default', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
            Add Expense
          </button>
        </div>
      )}

      {/* Expenses Tab */}
      {tab === 'expenses' && (
        <>
          {/* Filters */}
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <select value={filterCat} onChange={e => setFilterCat(e.target.value)}
              style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 8, padding: '5px 10px', color: 'var(--text)', fontSize: 11, fontFamily: 'inherit', outline: 'none' }}>
              <option value="all">All Categories</option>
              {CATEGORIES.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
            </select>
            <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)}
              style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 8, padding: '5px 10px', color: 'var(--text)', fontSize: 11, fontFamily: 'inherit', outline: 'none' }}>
              <option value="all">All Statuses</option>
              {STATUSES.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
            </select>
            <select value={filterRange} onChange={e => setFilterRange(e.target.value)}
              style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 8, padding: '5px 10px', color: 'var(--text)', fontSize: 11, fontFamily: 'inherit', outline: 'none' }}>
              <option value="all">All Time</option>
              <option value="week">This Week</option>
              <option value="month">This Month</option>
              <option value="quarter">This Quarter</option>
              <option value="year">This Year</option>
            </select>
          </div>

          {filtered.length === 0 && (
            <div style={{ ...cardBase, textAlign: 'center', padding: 40 }}>
              <Receipt size={32} style={{ color: 'var(--text3)', margin: '0 auto 8px' }} />
              <p style={{ color: 'var(--text3)', fontSize: 13, margin: 0 }}>No expenses found</p>
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {filtered.map(expense => {
              const cat = CATEGORIES.find(c => c.key === expense.category) || CATEGORIES[6];
              const st = STATUSES.find(s => s.key === expense.status) || STATUSES[0];
              return (
                <div key={expense.id} style={{ ...cardBase, padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 12, borderLeft: `3px solid ${cat.color}` }}>
                  <cat.Icon size={18} aria-hidden="true" style={{ flexShrink: 0 }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{expense.title}</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
                      <span style={pillStyle(cat.color)}>{cat.label}</span>
                      <span style={{ fontSize: 10, color: 'var(--text3)' }}>{expense.date}</span>
                      {expense.notes && <span style={{ fontSize: 10, color: 'var(--text3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 120 }}>{expense.notes}</span>}
                    </div>
                  </div>
                  <span style={{ fontSize: 16, fontWeight: 800, color: 'var(--text)', whiteSpace: 'nowrap' }}>{fmt(expense.amount)}</span>
                  <select value={expense.status} onChange={e => updateStatus(expense.id, e.target.value)}
                    style={{ background: `${st.color}14`, border: `1px solid ${st.color}44`, borderRadius: 6, padding: '4px 8px', color: st.color, fontSize: 10, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', outline: 'none' }}>
                    {STATUSES.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
                  </select>
                  <button onClick={() => deleteExpense(expense.id)}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}
                    onMouseEnter={e => e.currentTarget.style.color = '#C62828'}
                    onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                    <Trash2 size={13} />
                  </button>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Budgets Tab */}
      {tab === 'budgets' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 10 }}>
          {CATEGORIES.map(cat => {
            const budget = data.budgets[cat.key] || 0;
            const spent = data.expenses.filter(e => e.category === cat.key && (e.status === 'approved' || e.status === 'reimbursed' || e.status === 'pending')).reduce((s, e) => s + e.amount, 0);
            const pct = budget > 0 ? Math.min((spent / budget) * 100, 100) : 0;
            const over = spent > budget && budget > 0;
            return (
              <div key={cat.key} style={{ ...cardBase, borderTop: `3px solid ${cat.color}` }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                  <cat.Icon size={17} aria-hidden="true" style={{ flexShrink: 0 }} />
                  <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', flex: 1 }}>{cat.label}</span>
                  <button onClick={() => { setEditBudget(editBudget === cat.key ? null : cat.key); setBudgetAmt(budget ? String(budget) : ''); }}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}>
                    <Edit3 size={12} />
                  </button>
                </div>
                {editBudget === cat.key && (
                  <div style={{ display: 'flex', gap: 4, marginBottom: 8 }}>
                    <input value={budgetAmt} onChange={e => setBudgetAmt(e.target.value)} placeholder="Budget..." type="number"
                      style={{ flex: 1, background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 6, padding: '5px 8px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
                    <button onClick={() => setBudget(cat.key)}
                      style={{ background: 'var(--brand)', border: 'none', borderRadius: 6, padding: '5px 10px', color: '#fff', cursor: 'pointer', fontSize: 11, fontWeight: 700, fontFamily: 'inherit' }}>Set</button>
                  </div>
                )}
                <div style={{ fontSize: 20, fontWeight: 800, color: over ? '#C62828' : 'var(--text)' }}>{fmt(spent)}</div>
                {budget > 0 && (
                  <>
                    <div style={{ fontSize: 10, color: 'var(--text3)', margin: '2px 0 6px' }}>of {fmt(budget)} budget</div>
                    <div style={{ height: 6, background: 'var(--bg3)', borderRadius: 3, overflow: 'hidden' }}>
                      <div style={{ height: '100%', width: `${pct}%`, background: over ? '#C62828' : pct > 80 ? '#1976D2' : cat.color, borderRadius: 3, transition: 'width 0.3s' }} />
                    </div>
                    <div style={{ fontSize: 10, color: over ? '#C62828' : 'var(--text3)', fontWeight: 600, marginTop: 4 }}>
                      {over ? `Over by ${fmt(spent - budget)}` : `${fmt(budget - spent)} remaining`}
                    </div>
                  </>
                )}
                {budget === 0 && <div style={{ fontSize: 10, color: 'var(--text3)', marginTop: 4 }}>No budget set</div>}
              </div>
            );
          })}
        </div>
      )}

      {/* Breakdown Tab */}
      {tab === 'breakdown' && (
        <div style={cardBase}>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 16px', display: 'flex', alignItems: 'center', gap: 6 }}>
            <TrendingUp size={14} style={{ color: 'var(--brand)' }} /> Spending Breakdown
          </h3>
          {totalSpent === 0 ? (
            <p style={{ fontSize: 12, color: 'var(--text3)', textAlign: 'center' }}>No expenses to analyze</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {CATEGORIES.map(cat => {
                const amount = byCategory[cat.key] || 0;
                if (amount === 0) return null;
                const pct = totalSpent > 0 ? (amount / totalSpent) * 100 : 0;
                return (
                  <div key={cat.key} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ fontSize: 16, width: 24 }}><cat.Icon size={12} aria-hidden="true" style={{ verticalAlign: '-2px', flexShrink: 0 }} /></span>
                    <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)', width: 90 }}>{cat.label}</span>
                    <div style={{ flex: 1, height: 8, background: 'var(--bg3)', borderRadius: 4, overflow: 'hidden' }}>
                      <div style={{ height: '100%', width: `${pct}%`, background: cat.color, borderRadius: 4, transition: 'width 0.5s' }} />
                    </div>
                    <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)', width: 70, textAlign: 'right' }}>{fmt(amount)}</span>
                    <span style={{ fontSize: 10, fontWeight: 600, color: 'var(--text3)', width: 36, textAlign: 'right' }}>{pct.toFixed(0)}%</span>
                  </div>
                );
              })}

              {/* Monthly trend */}
              <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
                <h4 style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', margin: '0 0 8px', textTransform: 'uppercase' }}>Monthly Trend</h4>
                {(() => {
                  const months = {};
                  data.expenses.forEach(e => {
                    const m = e.date.substring(0, 7);
                    months[m] = (months[m] || 0) + e.amount;
                  });
                  const sorted = Object.entries(months).sort((a, b) => a[0].localeCompare(b[0])).slice(-6);
                  const max = Math.max(...sorted.map(([, v]) => v), 1);
                  return (
                    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, height: 80 }}>
                      {sorted.map(([month, val]) => (
                        <div key={month} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
                          <span style={{ fontSize: 9, fontWeight: 700, color: 'var(--text3)' }}>{fmt(val)}</span>
                          <div style={{ width: '100%', height: Math.max((val / max) * 60, 2), background: 'var(--brand)', borderRadius: 3, opacity: 0.8 }} />
                          <span style={{ fontSize: 8, color: 'var(--text3)' }}>{month.substring(5)}</span>
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
