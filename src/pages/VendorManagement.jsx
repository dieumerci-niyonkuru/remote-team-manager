import { useState, useMemo } from 'react';
import {
  Store, Plus, Trash2, Search, Star, StarOff, DollarSign,
  Calendar, AlertTriangle, CheckCircle, FileText, Globe, Mail, Phone
} from 'lucide-react';

const LS_KEY = 'rtm-vendors';
const CATEGORIES = ['SaaS/Software','Cloud/Infrastructure','Consulting','Hardware','Security','Marketing','Legal','HR/Recruiting','Other'];
const STATUSES = ['Active','Under Review','Onboarding','Paused','Terminated'];
const STATUS_COLORS = { Active:'#10b981', 'Under Review':'#f59e0b', Onboarding:'#3b82f6', Paused:'#8b5cf6', Terminated:'#ef4444' };
const RISK_LEVELS = ['Low','Medium','High','Critical'];
const RISK_COLORS = { Low:'#10b981', Medium:'#f59e0b', High:'#ef4444', Critical:'#dc2626' };
const RATINGS = [1,2,3,4,5];

const load = () => {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) || 'null') || {
      vendors: [
        { id: 1, name: 'AWS', category: 'Cloud/Infrastructure', status: 'Active', contact: 'Account Manager', email: 'support@aws.amazon.com', phone: '', website: 'aws.amazon.com', monthlyCost: 2400, contractEnd: '2027-06-30', riskLevel: 'Low', rating: 5, notes: 'Primary cloud provider. Enterprise support plan.', starred: true, compliance: ['SOC 2','ISO 27001','HIPAA'] },
        { id: 2, name: 'Figma', category: 'SaaS/Software', status: 'Active', contact: 'Sales Rep', email: 'sales@figma.com', phone: '', website: 'figma.com', monthlyCost: 180, contractEnd: '2027-03-15', riskLevel: 'Low', rating: 5, notes: 'Design tool. 6 seats on Organization plan.', starred: false, compliance: ['SOC 2'] },
        { id: 3, name: 'DataDog', category: 'SaaS/Software', status: 'Active', contact: 'Technical AM', email: 'support@datadoghq.com', phone: '', website: 'datadoghq.com', monthlyCost: 650, contractEnd: '2027-01-31', riskLevel: 'Medium', rating: 4, notes: 'Monitoring and APM. Contract renewal coming up.', starred: false, compliance: ['SOC 2','ISO 27001'] },
        { id: 4, name: 'CyberShield Security', category: 'Security', status: 'Under Review', contact: 'Jake Miller', email: 'jake@cybershield.io', phone: '+1 (555) 999-8888', website: 'cybershield.io', monthlyCost: 1200, contractEnd: '2027-02-28', riskLevel: 'High', rating: 3, notes: 'Penetration testing and security audits. Evaluating alternatives.', starred: false, compliance: ['SOC 2'] },
        { id: 5, name: 'TalentBridge', category: 'HR/Recruiting', status: 'Paused', contact: 'Sarah Kim', email: 'sarah@talentbridge.co', phone: '+1 (555) 777-6666', website: 'talentbridge.co', monthlyCost: 0, contractEnd: '2026-12-31', riskLevel: 'Low', rating: 4, notes: 'Recruiting firm. On hold until Q2 2027 hiring push.', starred: false, compliance: [] },
      ],
      nextId: 6,
    };
  } catch { return { vendors: [], nextId: 1 }; }
};
const save = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

export default function VendorManagement() {
  const [data, setData] = useState(load);
  const [showAdd, setShowAdd] = useState(false);
  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [expanded, setExpanded] = useState(null);
  const [form, setForm] = useState({ name:'', category:'SaaS/Software', status:'Onboarding', contact:'', email:'', phone:'', website:'', monthlyCost:'', contractEnd:'', riskLevel:'Low', rating:3, notes:'', compliance:'' });

  const persist = (next) => { setData(next); save(next); };

  const stats = useMemo(() => {
    const totalSpend = data.vendors.reduce((s, v) => s + (v.monthlyCost || 0), 0);
    const active = data.vendors.filter(v => v.status === 'Active').length;
    const highRisk = data.vendors.filter(v => v.riskLevel === 'High' || v.riskLevel === 'Critical').length;
    const expiring = data.vendors.filter(v => {
      if (!v.contractEnd) return false;
      const diff = (new Date(v.contractEnd) - new Date()) / 86400000;
      return diff > 0 && diff < 60;
    }).length;
    return { totalSpend, active, highRisk, expiring };
  }, [data.vendors]);

  const filtered = useMemo(() => {
    let r = data.vendors;
    if (filterCat !== 'all') r = r.filter(v => v.category === filterCat);
    if (filterStatus !== 'all') r = r.filter(v => v.status === filterStatus);
    if (search) {
      const s = search.toLowerCase();
      r = r.filter(v => v.name.toLowerCase().includes(s) || v.category.toLowerCase().includes(s) || v.contact.toLowerCase().includes(s));
    }
    return r.sort((a, b) => (b.starred ? 1 : 0) - (a.starred ? 1 : 0) || b.monthlyCost - a.monthlyCost);
  }, [data.vendors, filterCat, filterStatus, search]);

  const addVendor = () => {
    if (!form.name.trim()) return;
    const vendor = { ...form, id: data.nextId, monthlyCost: parseFloat(form.monthlyCost) || 0, rating: parseInt(form.rating) || 3, starred: false, compliance: form.compliance.split(',').map(s => s.trim()).filter(Boolean) };
    persist({ ...data, vendors: [...data.vendors, vendor], nextId: data.nextId + 1 });
    setForm({ name:'', category:'SaaS/Software', status:'Onboarding', contact:'', email:'', phone:'', website:'', monthlyCost:'', contractEnd:'', riskLevel:'Low', rating:3, notes:'', compliance:'' });
    setShowAdd(false);
  };

  const deleteVendor = (id) => { persist({ ...data, vendors: data.vendors.filter(v => v.id !== id) }); if (expanded === id) setExpanded(null); };
  const toggleStar = (id) => persist({ ...data, vendors: data.vendors.map(v => v.id === id ? { ...v, starred: !v.starred } : v) });

  const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
  const pillStyle = (c) => ({ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: `${c}14`, color: c });
  const inputStyle = { background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box', width: '100%' };

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Store size={22} style={{ color: '#f59e0b' }} /> Vendor Management
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>{data.vendors.length} vendors &middot; ${stats.totalSpend.toLocaleString()}/mo spend</p>
        </div>
        <button onClick={() => setShowAdd(!showAdd)}
          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', borderRadius: 10, border: 'none', background: showAdd ? 'var(--bg3)' : 'var(--brand)', color: showAdd ? 'var(--text3)' : '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
          {showAdd ? 'Cancel' : <><Plus size={14} /> Add Vendor</>}
        </button>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 }}>
        {[
          { label: 'Monthly Spend', value: `$${stats.totalSpend.toLocaleString()}`, color: '#3b82f6', icon: <DollarSign size={14} /> },
          { label: 'Active Vendors', value: stats.active, color: '#10b981', icon: <CheckCircle size={14} /> },
          { label: 'High Risk', value: stats.highRisk, color: '#ef4444', icon: <AlertTriangle size={14} /> },
          { label: 'Expiring Soon', value: stats.expiring, color: '#f59e0b', icon: <Calendar size={14} /> },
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

      {/* Filters */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', flex: '1 1 200px' }}>
          <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search vendors..." style={{ ...inputStyle, paddingLeft: 30 }} />
        </div>
        <select value={filterCat} onChange={e => setFilterCat(e.target.value)} style={{ ...inputStyle, width: 'auto', fontSize: 12 }}>
          <option value="all">All Categories</option>
          {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} style={{ ...inputStyle, width: 'auto', fontSize: 12 }}>
          <option value="all">All Statuses</option>
          {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {/* Add Form */}
      {showAdd && (
        <div style={cardBase}>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }}>Add Vendor</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 8 }}>
            <input value={form.name} onChange={e => setForm({...form,name:e.target.value})} placeholder="Vendor name..." style={inputStyle} />
            <select value={form.category} onChange={e => setForm({...form,category:e.target.value})} style={{ ...inputStyle, fontSize: 12 }}>
              {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
            <input value={form.contact} onChange={e => setForm({...form,contact:e.target.value})} placeholder="Contact name..." style={inputStyle} />
            <input value={form.email} onChange={e => setForm({...form,email:e.target.value})} placeholder="Email..." style={inputStyle} />
            <input value={form.website} onChange={e => setForm({...form,website:e.target.value})} placeholder="Website..." style={inputStyle} />
            <input type="number" value={form.monthlyCost} onChange={e => setForm({...form,monthlyCost:e.target.value})} placeholder="Monthly cost ($)..." style={inputStyle} />
            <input type="date" value={form.contractEnd} onChange={e => setForm({...form,contractEnd:e.target.value})} style={{ ...inputStyle, fontSize: 12 }} />
            <select value={form.riskLevel} onChange={e => setForm({...form,riskLevel:e.target.value})} style={{ ...inputStyle, fontSize: 12 }}>
              {RISK_LEVELS.map(r => <option key={r} value={r}>{r} Risk</option>)}
            </select>
            <input value={form.compliance} onChange={e => setForm({...form,compliance:e.target.value})} placeholder="Compliance (comma: SOC 2, HIPAA)..." style={inputStyle} />
          </div>
          <textarea value={form.notes} onChange={e => setForm({...form,notes:e.target.value})} placeholder="Notes..." rows={2} style={{ ...inputStyle, marginTop: 8, resize: 'none' }} />
          <button onClick={addVendor} disabled={!form.name.trim()}
            style={{ width: '100%', marginTop: 12, padding: '10px', borderRadius: 10, border: 'none', background: form.name.trim() ? 'var(--brand)' : 'var(--bg3)', color: form.name.trim() ? '#fff' : 'var(--text3)', cursor: form.name.trim() ? 'pointer' : 'default', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
            Add Vendor
          </button>
        </div>
      )}

      {/* Vendor List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {filtered.map(v => {
          const sc = STATUS_COLORS[v.status] || '#6b7280';
          const rc = RISK_COLORS[v.riskLevel] || '#6b7280';
          const isExp = expanded === v.id;
          const daysLeft = v.contractEnd ? Math.ceil((new Date(v.contractEnd) - new Date()) / 86400000) : null;
          const expiring = daysLeft !== null && daysLeft > 0 && daysLeft < 60;
          return (
            <div key={v.id} style={{ ...cardBase, borderLeft: `4px solid ${sc}` }}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', cursor: 'pointer' }} onClick={() => setExpanded(isExp ? null : v.id)}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)' }}>{v.name}</span>
                    {v.starred && <Star size={10} fill="#f59e0b" stroke="#f59e0b" />}
                    {expiring && <span style={pillStyle('#f59e0b')}>EXPIRING</span>}
                  </div>
                  <div style={{ display: 'flex', gap: 4, marginTop: 4, flexWrap: 'wrap' }}>
                    <span style={pillStyle(sc)}>{v.status}</span>
                    <span style={pillStyle('#6b7280')}>{v.category}</span>
                    <span style={pillStyle(rc)}>Risk: {v.riskLevel}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 4 }}>
                    {RATINGS.map(r => (
                      <Star key={r} size={10} fill={r <= v.rating ? '#f59e0b' : 'transparent'} stroke={r <= v.rating ? '#f59e0b' : 'var(--text3)'} />
                    ))}
                  </div>
                </div>
                <div style={{ textAlign: 'right', flexShrink: 0 }}>
                  {v.monthlyCost > 0 && <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text)' }}>${v.monthlyCost.toLocaleString()}<span style={{ fontSize: 10, color: 'var(--text3)' }}>/mo</span></div>}
                  {daysLeft !== null && <div style={{ fontSize: 10, color: daysLeft < 30 ? '#ef4444' : 'var(--text3)', marginTop: 2 }}>{daysLeft > 0 ? `${daysLeft}d left` : 'Expired'}</div>}
                </div>
                <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                  <button onClick={e => { e.stopPropagation(); toggleStar(v.id); }}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: v.starred ? '#f59e0b' : 'var(--text3)', padding: 0, display: 'flex' }}>
                    {v.starred ? <Star size={12} fill="#f59e0b" /> : <StarOff size={12} />}
                  </button>
                  <button onClick={e => { e.stopPropagation(); deleteVendor(v.id); }}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}
                    onMouseEnter={e => e.currentTarget.style.color = '#ef4444'}
                    onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>

              {isExp && (
                <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {v.contact && <div style={{ fontSize: 11, color: 'var(--text2)', display: 'flex', alignItems: 'center', gap: 4 }}><FileText size={10} style={{ color: '#8b5cf6' }} /> {v.contact}</div>}
                  {v.email && <div style={{ fontSize: 11, color: 'var(--text2)', display: 'flex', alignItems: 'center', gap: 4 }}><Mail size={10} style={{ color: '#3b82f6' }} /> {v.email}</div>}
                  {v.phone && <div style={{ fontSize: 11, color: 'var(--text2)', display: 'flex', alignItems: 'center', gap: 4 }}><Phone size={10} style={{ color: '#10b981' }} /> {v.phone}</div>}
                  {v.website && <div style={{ fontSize: 11, color: 'var(--text2)', display: 'flex', alignItems: 'center', gap: 4 }}><Globe size={10} style={{ color: '#2196F3' }} /> {v.website}</div>}
                  {v.contractEnd && <div style={{ fontSize: 11, color: 'var(--text2)', display: 'flex', alignItems: 'center', gap: 4 }}><Calendar size={10} style={{ color: '#f59e0b' }} /> Contract ends: {v.contractEnd}</div>}
                  {v.compliance && v.compliance.length > 0 && (
                    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 2 }}>
                      {v.compliance.map((c, i) => <span key={i} style={pillStyle('#10b981')}>{c}</span>)}
                    </div>
                  )}
                  {v.notes && <p style={{ fontSize: 12, color: 'var(--text2)', margin: '4px 0 0', padding: '8px 10px', background: 'var(--bg3)', borderRadius: 8, lineHeight: 1.5 }}>{v.notes}</p>}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {filtered.length === 0 && <div style={{ textAlign: 'center', padding: 40, color: 'var(--text3)', fontSize: 13 }}>No vendors found.</div>}
    </div>
  );
}
