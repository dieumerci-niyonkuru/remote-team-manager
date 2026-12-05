import { useState, useMemo } from 'react';
import {
  Receipt, Plus, Trash2, Search, Download, Eye,
  CheckCircle2, Clock, AlertCircle, DollarSign, TrendingUp,
  Users, Calendar, FileText, Send
} from 'lucide-react';

const LS_KEY = 'rtm-invoices';
const SEED_INVOICES = [
  { id: 1, number: 'INV-001', client: 'Acme Corp', status: 'paid', amount: 5000, currency: 'USD', issueDate: new Date(Date.now()-30*86400000).toISOString().slice(0,10), dueDate: new Date(Date.now()-15*86400000).toISOString().slice(0,10), items: [{ desc: 'Platform development - January', qty: 1, price: 5000 }], created: Date.now()-30*86400000 },
  { id: 2, number: 'INV-002', client: 'TechStartup Ltd', status: 'sent', amount: 3200, currency: 'USD', issueDate: new Date(Date.now()-7*86400000).toISOString().slice(0,10), dueDate: new Date(Date.now()+23*86400000).toISOString().slice(0,10), items: [{ desc: 'API integration consulting', qty: 40, price: 80 }], created: Date.now()-7*86400000 },
  { id: 3, number: 'INV-003', client: 'DesignCo', status: 'draft', amount: 1800, currency: 'USD', issueDate: new Date().toISOString().slice(0,10), dueDate: new Date(Date.now()+30*86400000).toISOString().slice(0,10), items: [{ desc: 'UI/UX design review', qty: 1, price: 1800 }], created: Date.now() },
  { id: 4, number: 'INV-004', client: 'Acme Corp', status: 'overdue', amount: 7500, currency: 'USD', issueDate: new Date(Date.now()-60*86400000).toISOString().slice(0,10), dueDate: new Date(Date.now()-15*86400000).toISOString().slice(0,10), items: [{ desc: 'Platform development - December', qty: 1, price: 7500 }], created: Date.now()-60*86400000 },
];
const load = () => { try { const d = JSON.parse(localStorage.getItem(LS_KEY)); return d?.length ? d : SEED_INVOICES; } catch { return SEED_INVOICES; } };
const save = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

const STATUSES = [
  { key: 'draft', label: 'Draft', color: '#6b7280' },
  { key: 'sent', label: 'Sent', color: '#3b82f6' },
  { key: 'viewed', label: 'Viewed', color: '#8b5cf6' },
  { key: 'paid', label: 'Paid', color: '#10b981' },
  { key: 'overdue', label: 'Overdue', color: '#ef4444' },
  { key: 'cancelled', label: 'Cancelled', color: '#6b7280' },
];

const CURRENCIES = ['USD', 'EUR', 'GBP', 'CAD', 'AUD'];
const SYMBOLS = { USD: '$', EUR: '€', GBP: '£', CAD: 'C$', AUD: 'A$' };

export default function Invoices() {
  const [invoices, setInvoices] = useState(load);
  const [showNew, setShowNew] = useState(false);
  const [client, setClient] = useState('');
  const [description, setDescription] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [items, setItems] = useState([{ desc: '', qty: 1, rate: 0 }]);
  const [dueDate, setDueDate] = useState('');
  const [searchQ, setSearchQ] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [expandedId, setExpandedId] = useState(null);

  const persist = (next) => { setInvoices(next); save(next); };

  const addLineItem = () => setItems([...items, { desc: '', qty: 1, rate: 0 }]);
  const updateItem = (idx, field, val) => setItems(items.map((it, i) => i === idx ? { ...it, [field]: val } : it));
  const removeLineItem = (idx) => items.length > 1 && setItems(items.filter((_, i) => i !== idx));

  const lineTotal = (it) => (it.qty || 0) * (it.rate || 0);
  const calcTotal = (lineItems) => (lineItems || []).reduce((a, it) => a + lineTotal(it), 0);

  const createInvoice = () => {
    if (!client.trim()) return;
    const num = `INV-${String(invoices.length + 1).padStart(4, '0')}`;
    const inv = {
      id: Date.now(), number: num, client: client.trim(),
      description: description.trim(), currency,
      items: items.filter(it => it.desc.trim()),
      total: calcTotal(items.filter(it => it.desc.trim())),
      status: 'draft', created: Date.now(),
      dueDate: dueDate ? new Date(dueDate).getTime() : Date.now() + 30 * 86400000,
      paidDate: null,
    };
    persist([inv, ...invoices]);
    setClient(''); setDescription(''); setItems([{ desc: '', qty: 1, rate: 0 }]); setDueDate(''); setShowNew(false);
  };

  const updateStatus = (id, status) => {
    persist(invoices.map(inv => {
      if (inv.id !== id) return inv;
      return { ...inv, status, paidDate: status === 'paid' ? Date.now() : inv.paidDate };
    }));
  };

  const deleteInvoice = (id) => persist(invoices.filter(inv => inv.id !== id));

  const exportCSV = () => {
    const rows = [['Number', 'Client', 'Total', 'Currency', 'Status', 'Due Date', 'Created']];
    invoices.forEach(inv => {
      rows.push([inv.number, inv.client, inv.total.toFixed(2), inv.currency, inv.status,
        new Date(inv.dueDate).toLocaleDateString(), new Date(inv.created).toLocaleDateString()]);
    });
    const csv = rows.map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'invoices.csv'; a.click();
    URL.revokeObjectURL(url);
  };

  const filtered = useMemo(() => {
    let list = invoices;
    if (filterStatus !== 'all') list = list.filter(inv => inv.status === filterStatus);
    if (searchQ.trim()) {
      const q = searchQ.toLowerCase();
      list = list.filter(inv => inv.client.toLowerCase().includes(q) || inv.number.toLowerCase().includes(q));
    }
    return list;
  }, [invoices, filterStatus, searchQ]);

  const totalRevenue = invoices.filter(i => i.status === 'paid').reduce((a, i) => a + i.total, 0);
  const outstanding = invoices.filter(i => i.status === 'sent' || i.status === 'viewed').reduce((a, i) => a + i.total, 0);
  const overdue = invoices.filter(i => i.status !== 'paid' && i.status !== 'cancelled' && i.status !== 'draft' && i.dueDate < Date.now());

  const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
  const pillStyle = (c) => ({ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: `${c}14`, color: c });

  const fmtMoney = (amount, cur = 'USD') => `${SYMBOLS[cur] || '$'}${amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Receipt size={22} style={{ color: 'var(--brand)' }} /> Invoices
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>
            {invoices.length} invoices &middot; {fmtMoney(totalRevenue)} revenue
          </p>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          {invoices.length > 0 && (
            <button onClick={exportCSV}
              style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '8px 12px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--text3)', cursor: 'pointer', fontSize: 12, fontWeight: 700, fontFamily: 'inherit' }}>
              <Download size={12} /> CSV
            </button>
          )}
          <button onClick={() => setShowNew(!showNew)}
            style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', borderRadius: 10, border: 'none', background: showNew ? 'var(--bg3)' : 'var(--brand)', color: showNew ? 'var(--text3)' : '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
            {showNew ? 'Cancel' : <><Plus size={14} /> New Invoice</>}
          </button>
        </div>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 }}>
        {[
          { label: 'Revenue', value: fmtMoney(totalRevenue), icon: <DollarSign size={14} />, color: '#10b981' },
          { label: 'Outstanding', value: fmtMoney(outstanding), icon: <Clock size={14} />, color: '#3b82f6' },
          { label: 'Overdue', value: overdue.length, icon: <AlertCircle size={14} />, color: '#ef4444' },
          { label: 'Total Invoices', value: invoices.length, icon: <FileText size={14} />, color: 'var(--brand)' },
        ].map(s => (
          <div key={s.label} style={{ ...cardBase, display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px' }}>
            <div style={{ color: s.color }}>{s.icon}</div>
            <div>
              <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--text)' }}>{s.value}</div>
              <div style={{ fontSize: 10, color: 'var(--text3)', fontWeight: 600 }}>{s.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 200, display: 'flex', alignItems: 'center', gap: 8, background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '0 12px' }}>
          <Search size={14} style={{ color: 'var(--text3)' }} />
          <input value={searchQ} onChange={e => setSearchQ(e.target.value)} placeholder="Search invoices..."
            style={{ flex: 1, background: 'transparent', border: 'none', padding: '10px 0', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit' }} />
        </div>
        <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)}
          style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '8px 12px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
          <option value="all">All Statuses</option>
          {STATUSES.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
        </select>
      </div>

      {/* New Invoice */}
      {showNew && (
        <div style={cardBase}>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }}>Create Invoice</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <input value={client} onChange={e => setClient(e.target.value)} placeholder="Client name..."
                style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
              <div style={{ display: 'flex', gap: 8 }}>
                <select value={currency} onChange={e => setCurrency(e.target.value)}
                  style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
                  {CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
                <input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)}
                  style={{ flex: 1, background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none', boxSizing: 'border-box' }} />
              </div>
            </div>
            <input value={description} onChange={e => setDescription(e.target.value)} placeholder="Description / notes..."
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />

            {/* Line Items */}
            <div>
              <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase' }}>Line Items</span>
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 60px 100px 80px 20px', gap: 4, marginTop: 6, padding: '0 0 4px', borderBottom: '1px solid var(--border)' }}>
                <span style={{ fontSize: 9, fontWeight: 700, color: 'var(--text3)' }}>Description</span>
                <span style={{ fontSize: 9, fontWeight: 700, color: 'var(--text3)' }}>Qty</span>
                <span style={{ fontSize: 9, fontWeight: 700, color: 'var(--text3)' }}>Rate</span>
                <span style={{ fontSize: 9, fontWeight: 700, color: 'var(--text3)' }}>Total</span>
                <span />
              </div>
              {items.map((it, i) => (
                <div key={i} style={{ display: 'grid', gridTemplateColumns: '2fr 60px 100px 80px 20px', gap: 4, marginTop: 4, alignItems: 'center' }}>
                  <input value={it.desc} onChange={e => updateItem(i, 'desc', e.target.value)} placeholder="Item..."
                    style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 6, padding: '5px 8px', color: 'var(--text)', fontSize: 11, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
                  <input type="number" min={1} value={it.qty} onChange={e => updateItem(i, 'qty', Number(e.target.value))}
                    style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 6, padding: '5px 8px', color: 'var(--text)', fontSize: 11, outline: 'none', fontFamily: 'inherit', textAlign: 'center', boxSizing: 'border-box' }} />
                  <input type="number" min={0} step="0.01" value={it.rate} onChange={e => updateItem(i, 'rate', Number(e.target.value))}
                    style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 6, padding: '5px 8px', color: 'var(--text)', fontSize: 11, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
                  <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text)' }}>{fmtMoney(lineTotal(it), currency)}</span>
                  {items.length > 1 && (
                    <button onClick={() => removeLineItem(i)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}>
                      <Trash2 size={10} />
                    </button>
                  )}
                </div>
              ))}
              <button onClick={addLineItem}
                style={{ marginTop: 6, padding: '4px 10px', borderRadius: 6, border: '1px dashed var(--border)', background: 'transparent', color: 'var(--text3)', fontSize: 10, cursor: 'pointer', fontFamily: 'inherit' }}>
                + Add Line
              </button>
            </div>
            <div style={{ textAlign: 'right', fontSize: 16, fontWeight: 800, color: 'var(--brand)' }}>
              Total: {fmtMoney(calcTotal(items), currency)}
            </div>
          </div>
          <button onClick={createInvoice} disabled={!client.trim()}
            style={{ width: '100%', marginTop: 12, padding: '10px', borderRadius: 10, border: 'none', background: client.trim() ? 'var(--brand)' : 'var(--bg3)', color: client.trim() ? '#fff' : 'var(--text3)', cursor: client.trim() ? 'pointer' : 'default', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
            Create Invoice
          </button>
        </div>
      )}

      {/* Invoice List */}
      {filtered.length === 0 && (
        <div style={{ ...cardBase, textAlign: 'center', padding: 40 }}>
          <Receipt size={32} style={{ color: 'var(--text3)', margin: '0 auto 8px' }} />
          <p style={{ color: 'var(--text3)', fontSize: 13, margin: 0 }}>No invoices found</p>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {filtered.map(inv => {
          const st = STATUSES.find(s => s.key === inv.status) || STATUSES[0];
          const isOverdue = inv.status !== 'paid' && inv.status !== 'cancelled' && inv.status !== 'draft' && inv.dueDate < Date.now();
          const isExpanded = expandedId === inv.id;
          return (
            <div key={inv.id} style={{ ...cardBase, borderLeft: `4px solid ${isOverdue ? '#ef4444' : st.color}` }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}
                onClick={() => setExpandedId(isExpanded ? null : inv.id)}>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 14, fontWeight: 800, color: 'var(--brand)' }}>{inv.number}</span>
                    <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{inv.client}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
                    <span style={pillStyle(isOverdue ? '#ef4444' : st.color)}>{isOverdue ? 'Overdue' : st.label}</span>
                    <span style={{ fontSize: 9, color: 'var(--text3)' }}>Due: {new Date(inv.dueDate).toLocaleDateString()}</span>
                    {inv.description && <span style={{ fontSize: 9, color: 'var(--text3)' }}>{inv.description}</span>}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text)' }}>{fmtMoney(inv.total, inv.currency)}</div>
                  <span style={{ fontSize: 9, color: 'var(--text3)' }}>{inv.currency}</span>
                </div>
              </div>

              {isExpanded && (
                <div style={{ marginTop: 12, borderTop: '1px solid var(--border)', paddingTop: 12 }}>
                  {/* Line items */}
                  {inv.items && inv.items.length > 0 && (
                    <div style={{ marginBottom: 10 }}>
                      {inv.items.map((it, i) => (
                        <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', borderBottom: i < inv.items.length - 1 ? '1px solid var(--border)' : 'none' }}>
                          <span style={{ fontSize: 12, color: 'var(--text)' }}>{it.desc}</span>
                          <span style={{ fontSize: 12, color: 'var(--text3)' }}>{it.qty} × {fmtMoney(it.rate, inv.currency)} = {fmtMoney(lineTotal(it), inv.currency)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <select value={inv.status} onChange={e => updateStatus(inv.id, e.target.value)}
                      style={{ background: `${st.color}14`, border: `1px solid ${st.color}44`, borderRadius: 8, padding: '5px 10px', color: st.color, fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', outline: 'none' }}>
                      {STATUSES.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
                    </select>
                    <button onClick={() => deleteInvoice(inv.id)}
                      style={{ padding: '5px 10px', borderRadius: 8, border: '1px solid #ef444430', background: '#ef444414', color: '#ef4444', fontSize: 11, cursor: 'pointer', fontFamily: 'inherit' }}>
                      Delete
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
