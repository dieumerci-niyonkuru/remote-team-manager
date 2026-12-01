import { useState, useMemo } from 'react';
import {
  FileEdit, Plus, Trash2, Search, Copy, Download, Star, StarOff,
  DollarSign, Calendar, CheckCircle, Clock, Eye, Send
} from 'lucide-react';

const LS_KEY = 'rtm-proposals';
const STATUSES = ['Draft','In Review','Sent','Accepted','Rejected','Expired'];
const STATUS_COLORS = { Draft:'#6b7280', 'In Review':'#f59e0b', Sent:'#3b82f6', Accepted:'#10b981', Rejected:'#ef4444', Expired:'#8b5cf6' };
const CURRENCIES = { USD:'$', EUR:'€', GBP:'£' };

const load = () => {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) || 'null') || {
      proposals: [
        { id: 1, title: 'RTM Enterprise Deployment', client: 'Acme Corporation', status: 'Sent', currency: 'USD', validUntil: '2027-01-15', createdAt: '2026-11-20', starred: true,
          sections: [
            { title: 'Executive Summary', content: 'Full deployment of RemoteTeam Manager for 500+ users across 3 offices, including custom integrations, SSO, and dedicated support.' },
            { title: 'Scope of Work', content: '- Platform setup and configuration\n- SSO/SAML integration\n- Custom API integrations (Jira, Salesforce)\n- Data migration from existing tools\n- 3-month onboarding support' },
            { title: 'Timeline', content: 'Phase 1 (Weeks 1-2): Setup and configuration\nPhase 2 (Weeks 3-4): Integrations and testing\nPhase 3 (Weeks 5-8): Rollout and training\nPhase 4 (Months 3-5): Optimization and support' },
          ],
          lineItems: [
            { desc: 'Enterprise License (500 seats, annual)', qty: 1, rate: 54000 },
            { desc: 'SSO/SAML Integration', qty: 1, rate: 5000 },
            { desc: 'Custom API Integrations (2)', qty: 2, rate: 7500 },
            { desc: 'Data Migration', qty: 1, rate: 3000 },
            { desc: 'Onboarding & Training (3 months)', qty: 1, rate: 8000 },
          ]},
        { id: 2, title: 'Website Redesign Proposal', client: 'TechFlow Inc', status: 'Draft', currency: 'USD', validUntil: '2027-02-01', createdAt: '2026-11-28', starred: false,
          sections: [
            { title: 'Overview', content: 'Complete redesign of the TechFlow corporate website with modern UI, improved SEO, and responsive design.' },
            { title: 'Deliverables', content: '- Design mockups (10 pages)\n- Responsive implementation\n- CMS integration\n- SEO optimization\n- Performance audit' },
          ],
          lineItems: [
            { desc: 'Design Phase (mockups + revisions)', qty: 1, rate: 12000 },
            { desc: 'Development (10 pages)', qty: 10, rate: 1500 },
            { desc: 'CMS Integration', qty: 1, rate: 4000 },
            { desc: 'SEO & Analytics Setup', qty: 1, rate: 2500 },
          ]},
      ],
      nextId: 3,
    };
  } catch { return { proposals: [], nextId: 1 }; }
};
const save = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

export default function ProposalBuilder() {
  const [data, setData] = useState(load);
  const [showAdd, setShowAdd] = useState(false);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [expanded, setExpanded] = useState(null);
  const [form, setForm] = useState({ title:'', client:'', currency:'USD', validUntil:'' });

  const persist = (next) => { setData(next); save(next); };

  const stats = useMemo(() => {
    const totalValue = data.proposals.reduce((s, p) => s + p.lineItems.reduce((ls, l) => ls + l.qty * l.rate, 0), 0);
    const accepted = data.proposals.filter(p => p.status === 'Accepted').length;
    const pending = data.proposals.filter(p => ['Sent','In Review'].includes(p.status)).length;
    return { totalValue, accepted, pending, total: data.proposals.length };
  }, [data.proposals]);

  const filtered = useMemo(() => {
    let r = data.proposals;
    if (filterStatus !== 'all') r = r.filter(p => p.status === filterStatus);
    if (search) {
      const s = search.toLowerCase();
      r = r.filter(p => p.title.toLowerCase().includes(s) || p.client.toLowerCase().includes(s));
    }
    return r.sort((a, b) => (b.starred ? 1 : 0) - (a.starred ? 1 : 0) || new Date(b.createdAt) - new Date(a.createdAt));
  }, [data.proposals, filterStatus, search]);

  const addProposal = () => {
    if (!form.title.trim()) return;
    const proposal = { id: data.nextId, title: form.title.trim(), client: form.client.trim(), status: 'Draft', currency: form.currency, validUntil: form.validUntil, createdAt: new Date().toISOString().split('T')[0], starred: false, sections: [], lineItems: [] };
    persist({ ...data, proposals: [...data.proposals, proposal], nextId: data.nextId + 1 });
    setForm({ title:'', client:'', currency:'USD', validUntil:'' });
    setShowAdd(false);
  };

  const deleteProposal = (id) => { persist({ ...data, proposals: data.proposals.filter(p => p.id !== id) }); if (expanded === id) setExpanded(null); };
  const toggleStar = (id) => persist({ ...data, proposals: data.proposals.map(p => p.id === id ? { ...p, starred: !p.starred } : p) });
  const updateStatus = (id, status) => persist({ ...data, proposals: data.proposals.map(p => p.id === id ? { ...p, status } : p) });

  const addSection = (id) => {
    persist({ ...data, proposals: data.proposals.map(p => p.id === id ? { ...p, sections: [...p.sections, { title: 'New Section', content: '' }] } : p) });
  };
  const updateSection = (pId, sIdx, field, value) => {
    persist({ ...data, proposals: data.proposals.map(p => p.id === pId ? { ...p, sections: p.sections.map((s, i) => i === sIdx ? { ...s, [field]: value } : s) } : p) });
  };
  const removeSection = (pId, sIdx) => {
    persist({ ...data, proposals: data.proposals.map(p => p.id === pId ? { ...p, sections: p.sections.filter((_, i) => i !== sIdx) } : p) });
  };

  const addLineItem = (id) => {
    persist({ ...data, proposals: data.proposals.map(p => p.id === id ? { ...p, lineItems: [...p.lineItems, { desc: '', qty: 1, rate: 0 }] } : p) });
  };
  const updateLineItem = (pId, lIdx, field, value) => {
    persist({ ...data, proposals: data.proposals.map(p => p.id === pId ? { ...p, lineItems: p.lineItems.map((l, i) => i === lIdx ? { ...l, [field]: field === 'desc' ? value : parseFloat(value) || 0 } : l) } : p) });
  };
  const removeLineItem = (pId, lIdx) => {
    persist({ ...data, proposals: data.proposals.map(p => p.id === pId ? { ...p, lineItems: p.lineItems.filter((_, i) => i !== lIdx) } : p) });
  };

  const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
  const pillStyle = (c) => ({ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: `${c}14`, color: c });
  const inputStyle = { background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box', width: '100%' };

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <FileEdit size={22} style={{ color: '#8b5cf6' }} /> Proposal Builder
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>{data.proposals.length} proposals &middot; ${stats.totalValue.toLocaleString()} total value</p>
        </div>
        <button onClick={() => setShowAdd(!showAdd)}
          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', borderRadius: 10, border: 'none', background: showAdd ? 'var(--bg3)' : 'var(--brand)', color: showAdd ? 'var(--text3)' : '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
          {showAdd ? 'Cancel' : <><Plus size={14} /> New Proposal</>}
        </button>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 8 }}>
        {[
          { label: 'Pipeline Value', value: `$${stats.totalValue.toLocaleString()}`, color: '#3b82f6', icon: <DollarSign size={14} /> },
          { label: 'Total', value: stats.total, color: '#8b5cf6', icon: <FileEdit size={14} /> },
          { label: 'Pending', value: stats.pending, color: '#f59e0b', icon: <Clock size={14} /> },
          { label: 'Won', value: stats.accepted, color: '#10b981', icon: <CheckCircle size={14} /> },
        ].map(s => (
          <div key={s.label} style={{ ...cardBase, padding: '10px 14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 4 }}>
              <span style={{ color: s.color }}>{s.icon}</span>
              <span style={{ fontSize: 9, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase' }}>{s.label}</span>
            </div>
            <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--text)' }}>{s.value}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', flex: '1 1 200px' }}>
          <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search proposals..." style={{ ...inputStyle, paddingLeft: 30 }} />
        </div>
        <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} style={{ ...inputStyle, width: 'auto', fontSize: 12 }}>
          <option value="all">All Statuses</option>
          {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {showAdd && (
        <div style={cardBase}>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }}>New Proposal</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 8 }}>
            <input value={form.title} onChange={e => setForm({...form,title:e.target.value})} placeholder="Proposal title..." style={inputStyle} />
            <input value={form.client} onChange={e => setForm({...form,client:e.target.value})} placeholder="Client name..." style={inputStyle} />
            <select value={form.currency} onChange={e => setForm({...form,currency:e.target.value})} style={{ ...inputStyle, fontSize: 12 }}>
              {Object.keys(CURRENCIES).map(c => <option key={c} value={c}>{c}</option>)}
            </select>
            <input type="date" value={form.validUntil} onChange={e => setForm({...form,validUntil:e.target.value})} style={{ ...inputStyle, fontSize: 12 }} />
          </div>
          <button onClick={addProposal} disabled={!form.title.trim()}
            style={{ width: '100%', marginTop: 12, padding: '10px', borderRadius: 10, border: 'none', background: form.title.trim() ? 'var(--brand)' : 'var(--bg3)', color: form.title.trim() ? '#fff' : 'var(--text3)', cursor: form.title.trim() ? 'pointer' : 'default', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
            Create Proposal
          </button>
        </div>
      )}

      {/* Proposals */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {filtered.map(p => {
          const sc = STATUS_COLORS[p.status] || '#6b7280';
          const total = p.lineItems.reduce((s, l) => s + l.qty * l.rate, 0);
          const cs = CURRENCIES[p.currency] || '$';
          const isExp = expanded === p.id;
          return (
            <div key={p.id} style={{ ...cardBase, borderLeft: `4px solid ${sc}` }}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', cursor: 'pointer' }} onClick={() => setExpanded(isExp ? null : p.id)}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)' }}>{p.title}</span>
                    {p.starred && <Star size={10} fill="#f59e0b" stroke="#f59e0b" />}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 2 }}>{p.client} &middot; {p.createdAt}</div>
                  <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>
                    <span style={pillStyle(sc)}>{p.status}</span>
                    <span style={pillStyle('#6b7280')}>{p.sections.length} sections</span>
                    <span style={pillStyle('#6b7280')}>{p.lineItems.length} items</span>
                  </div>
                </div>
                <div style={{ textAlign: 'right', flexShrink: 0 }}>
                  <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--text)' }}>{cs}{total.toLocaleString()}</div>
                  {p.validUntil && <div style={{ fontSize: 10, color: 'var(--text3)' }}>Valid until {p.validUntil}</div>}
                </div>
                <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                  <button onClick={e => { e.stopPropagation(); toggleStar(p.id); }} style={{ background: 'none', border: 'none', cursor: 'pointer', color: p.starred ? '#f59e0b' : 'var(--text3)', padding: 0, display: 'flex' }}>
                    {p.starred ? <Star size={12} fill="#f59e0b" /> : <StarOff size={12} />}
                  </button>
                  <button onClick={e => { e.stopPropagation(); deleteProposal(p.id); }} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}
                    onMouseEnter={e => e.currentTarget.style.color = '#ef4444'}
                    onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}><Trash2 size={12} /></button>
                </div>
              </div>

              {isExp && (
                <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
                  {/* Status buttons */}
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 12 }}>
                    {STATUSES.map(s => (
                      <button key={s} onClick={() => updateStatus(p.id, s)}
                        style={{ padding: '3px 8px', borderRadius: 6, border: 'none', background: p.status === s ? sc : 'var(--bg3)', color: p.status === s ? '#fff' : 'var(--text3)', fontSize: 9, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>{s}</button>
                    ))}
                  </div>

                  {/* Sections */}
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)', marginBottom: 6 }}>Sections</div>
                  {p.sections.map((sec, i) => (
                    <div key={i} style={{ marginBottom: 8, padding: '10px 12px', background: 'var(--bg3)', borderRadius: 8 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                        <input value={sec.title} onChange={e => updateSection(p.id, i, 'title', e.target.value)}
                          style={{ background: 'transparent', border: 'none', fontSize: 13, fontWeight: 700, color: 'var(--text)', outline: 'none', fontFamily: 'inherit', flex: 1 }} />
                        <button onClick={() => removeSection(p.id, i)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}><Trash2 size={10} /></button>
                      </div>
                      <textarea value={sec.content} onChange={e => updateSection(p.id, i, 'content', e.target.value)} rows={3}
                        style={{ ...inputStyle, fontSize: 11, resize: 'vertical', background: 'var(--bg2)' }} />
                    </div>
                  ))}
                  <button onClick={() => addSection(p.id)}
                    style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '4px 10px', borderRadius: 6, border: '1px dashed var(--border)', background: 'none', color: 'var(--text3)', fontSize: 10, cursor: 'pointer', fontFamily: 'inherit', marginBottom: 12 }}>
                    <Plus size={10} /> Add section
                  </button>

                  {/* Line Items */}
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)', marginBottom: 6 }}>Pricing</div>
                  {p.lineItems.map((l, i) => (
                    <div key={i} style={{ display: 'grid', gridTemplateColumns: '1fr 60px 80px 80px 24px', gap: 4, marginBottom: 4, alignItems: 'center' }}>
                      <input value={l.desc} onChange={e => updateLineItem(p.id, i, 'desc', e.target.value)} placeholder="Description..." style={{ ...inputStyle, fontSize: 11 }} />
                      <input type="number" value={l.qty} onChange={e => updateLineItem(p.id, i, 'qty', e.target.value)} style={{ ...inputStyle, fontSize: 11, textAlign: 'center' }} />
                      <input type="number" value={l.rate} onChange={e => updateLineItem(p.id, i, 'rate', e.target.value)} style={{ ...inputStyle, fontSize: 11 }} />
                      <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text)', textAlign: 'right', fontFamily: 'monospace' }}>{cs}{(l.qty * l.rate).toLocaleString()}</div>
                      <button onClick={() => removeLineItem(p.id, i)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex', justifyContent: 'center' }}><Trash2 size={10} /></button>
                    </div>
                  ))}
                  <button onClick={() => addLineItem(p.id)}
                    style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '4px 10px', borderRadius: 6, border: '1px dashed var(--border)', background: 'none', color: 'var(--text3)', fontSize: 10, cursor: 'pointer', fontFamily: 'inherit', marginBottom: 8 }}>
                    <Plus size={10} /> Add line item
                  </button>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '10px 12px', background: '#10b98110', borderRadius: 8 }}>
                    <span style={{ fontSize: 14, fontWeight: 800, color: '#10b981' }}>Total: {cs}{total.toLocaleString()}</span>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {filtered.length === 0 && <div style={{ textAlign: 'center', padding: 40, color: 'var(--text3)', fontSize: 13 }}>No proposals found.</div>}
    </div>
  );
}
