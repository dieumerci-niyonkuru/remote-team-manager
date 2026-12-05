import { useState, useMemo } from 'react';
import {
  FileSignature, Plus, Trash2, Search, Download, Eye,
  CheckCircle2, Clock, AlertCircle, Users, Calendar,
  Shield, Star, StarOff, ChevronDown, ChevronUp
} from 'lucide-react';

const LS_KEY = 'rtm-contracts';
const SEED_CONTRACTS = [
  { id: 1, title: 'Sarah Chen - Employment Agreement', type: 'employment', status: 'active', party: 'Sarah Chen', startDate: new Date(Date.now()-365*86400000).toISOString().slice(0,10), endDate: '', value: 120000, notes: 'Full-time Lead Engineer', created: Date.now()-365*86400000 },
  { id: 2, title: 'CloudHost - SaaS Platform NDA', type: 'nda', status: 'active', party: 'CloudHost Inc.', startDate: new Date(Date.now()-90*86400000).toISOString().slice(0,10), endDate: new Date(Date.now()+275*86400000).toISOString().slice(0,10), value: 0, notes: 'Mutual NDA for API partnership', created: Date.now()-90*86400000 },
  { id: 3, title: 'Alex Kim - Freelance Contract', type: 'freelance', status: 'active', party: 'Alex Kim', startDate: new Date(Date.now()-60*86400000).toISOString().slice(0,10), endDate: new Date(Date.now()+30*86400000).toISOString().slice(0,10), value: 15000, notes: 'DevOps consulting, 3-month engagement', created: Date.now()-60*86400000 },
];
const load = () => { try { const d = JSON.parse(localStorage.getItem(LS_KEY)); return d?.length ? d : SEED_CONTRACTS; } catch { return SEED_CONTRACTS; } };
const save = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

const TYPES = [
  { key: 'employment', label: 'Employment', emoji: '👤', color: '#3b82f6' },
  { key: 'nda', label: 'NDA', emoji: '🔒', color: '#8b5cf6' },
  { key: 'freelance', label: 'Freelance', emoji: '💼', color: '#2196F3' },
  { key: 'vendor', label: 'Vendor / SaaS', emoji: '🏢', color: '#10b981' },
  { key: 'partnership', label: 'Partnership', emoji: '🤝', color: '#f59e0b' },
  { key: 'sla', label: 'SLA', emoji: '📊', color: '#ef4444' },
  { key: 'ip', label: 'IP Assignment', emoji: '💡', color: '#ec4899' },
  { key: 'other', label: 'Other', emoji: '📄', color: '#6b7280' },
];

const STATUSES = [
  { key: 'draft', label: 'Draft', color: '#6b7280' },
  { key: 'review', label: 'In Review', color: '#f59e0b' },
  { key: 'pending', label: 'Pending Signature', color: '#3b82f6' },
  { key: 'active', label: 'Active', color: '#10b981' },
  { key: 'expiring', label: 'Expiring Soon', color: '#ef4444' },
  { key: 'expired', label: 'Expired', color: '#6b7280' },
  { key: 'terminated', label: 'Terminated', color: '#dc2626' },
  { key: 'renewed', label: 'Renewed', color: '#8b5cf6' },
];

export default function Contracts() {
  const [contracts, setContracts] = useState(load);
  const [showNew, setShowNew] = useState(false);
  const [title, setTitle] = useState('');
  const [type, setType] = useState('employment');
  const [party, setParty] = useState('');
  const [value, setValue] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [terms, setTerms] = useState('');
  const [autoRenew, setAutoRenew] = useState(false);
  const [searchQ, setSearchQ] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [expandedId, setExpandedId] = useState(null);

  const persist = (next) => { setContracts(next); save(next); };

  const addContract = () => {
    if (!title.trim()) return;
    const c = {
      id: Date.now(), title: title.trim(), type, party: party.trim(),
      value: value.trim(), startDate: startDate ? new Date(startDate).getTime() : Date.now(),
      endDate: endDate ? new Date(endDate).getTime() : null,
      terms: terms.trim(), autoRenew, status: 'draft',
      starred: false, created: Date.now(), signers: [],
    };
    persist([c, ...contracts]);
    setTitle(''); setParty(''); setValue(''); setStartDate(''); setEndDate(''); setTerms(''); setAutoRenew(false); setShowNew(false);
  };

  const updateStatus = (id, status) => persist(contracts.map(c => c.id === id ? { ...c, status } : c));
  const toggleStar = (id) => persist(contracts.map(c => c.id === id ? { ...c, starred: !c.starred } : c));
  const deleteContract = (id) => persist(contracts.filter(c => c.id !== id));

  const now = Date.now();
  const thirtyDays = 30 * 86400000;

  const enriched = useMemo(() => contracts.map(c => {
    let effectiveStatus = c.status;
    if (c.status === 'active' && c.endDate && c.endDate < now) effectiveStatus = 'expired';
    else if (c.status === 'active' && c.endDate && c.endDate - now < thirtyDays) effectiveStatus = 'expiring';
    return { ...c, effectiveStatus };
  }), [contracts, now]);

  const filtered = useMemo(() => {
    let list = enriched;
    if (filterType !== 'all') list = list.filter(c => c.type === filterType);
    if (filterStatus !== 'all') list = list.filter(c => c.effectiveStatus === filterStatus);
    if (searchQ.trim()) {
      const q = searchQ.toLowerCase();
      list = list.filter(c => c.title.toLowerCase().includes(q) || c.party.toLowerCase().includes(q));
    }
    return list;
  }, [enriched, filterType, filterStatus, searchQ]);

  const active = enriched.filter(c => c.effectiveStatus === 'active').length;
  const expiring = enriched.filter(c => c.effectiveStatus === 'expiring').length;
  const totalValue = contracts.filter(c => c.value).reduce((a, c) => {
    const num = parseFloat(c.value.replace(/[^0-9.]/g, ''));
    return a + (isNaN(num) ? 0 : num);
  }, 0);

  const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
  const pillStyle = (c) => ({ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: `${c}14`, color: c });

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <FileSignature size={22} style={{ color: 'var(--brand)' }} /> Contracts & Agreements
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>
            {contracts.length} contracts &middot; {active} active &middot; Lifecycle management
          </p>
        </div>
        <button onClick={() => setShowNew(!showNew)}
          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', borderRadius: 10, border: 'none', background: showNew ? 'var(--bg3)' : 'var(--brand)', color: showNew ? 'var(--text3)' : '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
          {showNew ? 'Cancel' : <><Plus size={14} /> New Contract</>}
        </button>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 8 }}>
        {[
          { label: 'Active', value: active, icon: <CheckCircle2 size={14} />, color: '#10b981' },
          { label: 'Expiring Soon', value: expiring, icon: <AlertCircle size={14} />, color: '#ef4444' },
          { label: 'Total Contracts', value: contracts.length, icon: <FileSignature size={14} />, color: 'var(--brand)' },
          { label: 'Total Value', value: totalValue > 0 ? `$${totalValue.toLocaleString()}` : '—', icon: <Shield size={14} />, color: '#8b5cf6' },
        ].map(s => (
          <div key={s.label} style={{ ...cardBase, display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px' }}>
            <div style={{ color: s.color }}>{s.icon}</div>
            <div>
              <div style={{ fontSize: 15, fontWeight: 800, color: s.label === 'Expiring Soon' && expiring > 0 ? '#ef4444' : 'var(--text)' }}>{s.value}</div>
              <div style={{ fontSize: 10, color: 'var(--text3)', fontWeight: 600 }}>{s.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Expiring Alert */}
      {expiring > 0 && (
        <div style={{ ...cardBase, borderLeft: '4px solid #ef4444', display: 'flex', alignItems: 'center', gap: 10, padding: '10px 16px' }}>
          <AlertCircle size={16} style={{ color: '#ef4444' }} />
          <span style={{ fontSize: 12, color: '#ef4444', fontWeight: 700 }}>
            {expiring} contract{expiring > 1 ? 's' : ''} expiring within 30 days
          </span>
        </div>
      )}

      {/* Filters */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 200, display: 'flex', alignItems: 'center', gap: 8, background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '0 12px' }}>
          <Search size={14} style={{ color: 'var(--text3)' }} />
          <input value={searchQ} onChange={e => setSearchQ(e.target.value)} placeholder="Search contracts..."
            style={{ flex: 1, background: 'transparent', border: 'none', padding: '10px 0', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit' }} />
        </div>
        <select value={filterType} onChange={e => setFilterType(e.target.value)}
          style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '8px 12px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
          <option value="all">All Types</option>
          {TYPES.map(t => <option key={t.key} value={t.key}>{t.emoji} {t.label}</option>)}
        </select>
        <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)}
          style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '8px 12px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
          <option value="all">All Statuses</option>
          {STATUSES.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
        </select>
      </div>

      {/* New Contract */}
      {showNew && (
        <div style={cardBase}>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }}>New Contract</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Contract title..."
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 14, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <select value={type} onChange={e => setType(e.target.value)}
                style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
                {TYPES.map(t => <option key={t.key} value={t.key}>{t.emoji} {t.label}</option>)}
              </select>
              <input value={party} onChange={e => setParty(e.target.value)} placeholder="Counterparty..."
                style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
              <input value={value} onChange={e => setValue(e.target.value)} placeholder="Value (e.g. $5000/mo)"
                style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
              <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)}
                style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none', boxSizing: 'border-box' }} />
              <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)}
                style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none', boxSizing: 'border-box' }} />
            </div>
            <textarea value={terms} onChange={e => setTerms(e.target.value)} placeholder="Key terms and conditions..." rows={3}
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', resize: 'none', boxSizing: 'border-box' }} />
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
              <input type="checkbox" checked={autoRenew} onChange={e => setAutoRenew(e.target.checked)} />
              <span style={{ fontSize: 12, color: 'var(--text2)' }}>Auto-renew at expiry</span>
            </label>
          </div>
          <button onClick={addContract} disabled={!title.trim()}
            style={{ width: '100%', marginTop: 12, padding: '10px', borderRadius: 10, border: 'none', background: title.trim() ? 'var(--brand)' : 'var(--bg3)', color: title.trim() ? '#fff' : 'var(--text3)', cursor: title.trim() ? 'pointer' : 'default', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
            Create Contract
          </button>
        </div>
      )}

      {/* Contract List */}
      {filtered.length === 0 && (
        <div style={{ ...cardBase, textAlign: 'center', padding: 40 }}>
          <FileSignature size={32} style={{ color: 'var(--text3)', margin: '0 auto 8px' }} />
          <p style={{ color: 'var(--text3)', fontSize: 13, margin: 0 }}>No contracts found</p>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {filtered.map(c => {
          const tp = TYPES.find(t => t.key === c.type) || TYPES[7];
          const st = STATUSES.find(s => s.key === c.effectiveStatus) || STATUSES[0];
          const isExpanded = expandedId === c.id;
          const daysLeft = c.endDate ? Math.ceil((c.endDate - now) / 86400000) : null;
          return (
            <div key={c.id} style={{ ...cardBase, borderLeft: `4px solid ${c.effectiveStatus === 'expiring' ? '#ef4444' : tp.color}` }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}
                onClick={() => setExpandedId(isExpanded ? null : c.id)}>
                <span style={{ fontSize: 20 }}>{tp.emoji}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{c.title}</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2, flexWrap: 'wrap' }}>
                    <span style={pillStyle(tp.color)}>{tp.label}</span>
                    <span style={pillStyle(st.color)}>{st.label}</span>
                    {c.party && <span style={{ fontSize: 9, color: 'var(--text3)', display: 'flex', alignItems: 'center', gap: 2 }}><Users size={8} /> {c.party}</span>}
                    {c.value && <span style={{ fontSize: 9, fontWeight: 700, color: 'var(--brand)' }}>{c.value}</span>}
                    {daysLeft !== null && daysLeft > 0 && daysLeft <= 30 && (
                      <span style={{ fontSize: 9, fontWeight: 700, color: '#ef4444' }}>{daysLeft}d left</span>
                    )}
                    {c.autoRenew && <span style={{ fontSize: 8, color: '#10b981', fontWeight: 700 }}>AUTO-RENEW</span>}
                  </div>
                </div>
                <button onClick={e => { e.stopPropagation(); toggleStar(c.id); }}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: c.starred ? '#f59e0b' : 'var(--text3)', padding: 0, display: 'flex' }}>
                  {c.starred ? <Star size={14} fill="#f59e0b" /> : <StarOff size={14} />}
                </button>
                <button onClick={e => { e.stopPropagation(); deleteContract(c.id); }}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}
                  onMouseEnter={e => e.currentTarget.style.color = '#ef4444'}
                  onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                  <Trash2 size={12} />
                </button>
                {isExpanded ? <ChevronUp size={14} style={{ color: 'var(--text3)' }} /> : <ChevronDown size={14} style={{ color: 'var(--text3)' }} />}
              </div>

              {isExpanded && (
                <div style={{ marginTop: 12, borderTop: '1px solid var(--border)', paddingTop: 12 }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, marginBottom: 10 }}>
                    <div>
                      <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase' }}>Start Date</span>
                      <div style={{ fontSize: 12, color: 'var(--text)', marginTop: 2 }}>{new Date(c.startDate).toLocaleDateString()}</div>
                    </div>
                    <div>
                      <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase' }}>End Date</span>
                      <div style={{ fontSize: 12, color: c.effectiveStatus === 'expiring' ? '#ef4444' : 'var(--text)', fontWeight: c.effectiveStatus === 'expiring' ? 700 : 400, marginTop: 2 }}>
                        {c.endDate ? new Date(c.endDate).toLocaleDateString() : 'Perpetual'}
                      </div>
                    </div>
                    <div>
                      <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase' }}>Status</span>
                      <select value={c.status} onChange={e => updateStatus(c.id, e.target.value)}
                        style={{ display: 'block', width: '100%', marginTop: 2, background: `${st.color}14`, border: `1px solid ${st.color}44`, borderRadius: 6, padding: '4px 8px', color: st.color, fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', outline: 'none', boxSizing: 'border-box' }}>
                        {STATUSES.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
                      </select>
                    </div>
                  </div>
                  {c.terms && (
                    <div style={{ padding: '8px 12px', background: 'var(--bg3)', borderRadius: 8, marginTop: 8 }}>
                      <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase' }}>Key Terms</span>
                      <p style={{ fontSize: 12, color: 'var(--text2)', margin: '4px 0 0', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{c.terms}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
