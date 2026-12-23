import { useState, useMemo } from 'react';
import {
  Package, Plus, Trash2, Search, Download, ChevronDown, ChevronUp,
  Laptop, Server, Key, CreditCard, CheckCircle2, AlertCircle,
  Clock, Users, Calendar, Edit3,
  ClipboardList, Cloud, Globe,
} from 'lucide-react';

const LS_KEY = 'rtm-assets';
const SEED_ASSETS = [
  { id: 1, name: 'MacBook Pro 16"', category: 'laptop', serial: 'C02X12345', assignee: 'Sarah Chen', status: 'in_use', purchaseDate: '2024-03-15', value: 2499, notes: 'M3 Pro, 36GB RAM', created: Date.now()-200*86400000 },
  { id: 2, name: 'MacBook Air 15"', category: 'laptop', serial: 'C02X67890', assignee: 'James Wilson', status: 'in_use', purchaseDate: '2024-06-01', value: 1299, notes: 'M3, 16GB RAM', created: Date.now()-150*86400000 },
  { id: 3, name: 'AWS Root Account', category: 'license', serial: '', assignee: 'Alex Kim', status: 'active', purchaseDate: '2024-01-01', value: 0, notes: 'Production infrastructure', created: Date.now()-365*86400000 },
  { id: 4, name: 'Figma Enterprise', category: 'license', serial: '', assignee: 'Design Team', status: 'active', purchaseDate: '2024-07-01', value: 540, notes: '5 seats, annual', created: Date.now()-120*86400000 },
  { id: 5, name: 'Dell Monitor 27" 4K', category: 'monitor', serial: 'DL-99887', assignee: 'Maria Garcia', status: 'in_use', purchaseDate: '2024-04-10', value: 450, notes: 'USB-C, 60Hz', created: Date.now()-180*86400000 },
];
const load = () => { try { const d = JSON.parse(localStorage.getItem(LS_KEY)); return d?.length ? d : SEED_ASSETS; } catch { return SEED_ASSETS; } };
const save = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

const CATEGORIES = [
  { key: 'hardware', label: 'Hardware', Icon: Laptop, color: '#2196F3', icon: <Laptop size={14} /> },
  { key: 'software', label: 'Software License', Icon: Package, color: '#0D47A1', icon: <Package size={14} /> },
  { key: 'server', label: 'Server / Cloud', Icon: Cloud, color: '#2196F3', icon: <Server size={14} /> },
  { key: 'api_key', label: 'API Key / Secret', Icon: Key, color: '#1976D2', icon: <Key size={14} /> },
  { key: 'subscription', label: 'Subscription', Icon: CreditCard, color: '#2196F3', icon: <CreditCard size={14} /> },
  { key: 'domain', label: 'Domain / SSL', Icon: Globe, color: '#1565C0' },
  { key: 'other', label: 'Other', Icon: ClipboardList, color: '#6b7280' },
];

const STATUSES = [
  { key: 'active', label: 'Active', color: '#1565C0' },
  { key: 'assigned', label: 'Assigned', color: '#2196F3' },
  { key: 'unassigned', label: 'Unassigned', color: '#1976D2' },
  { key: 'maintenance', label: 'Maintenance', color: '#0D47A1' },
  { key: 'expiring', label: 'Expiring', color: '#C62828' },
  { key: 'retired', label: 'Retired', color: '#6b7280' },
];

export default function AssetInventory() {
  const [assets, setAssets] = useState(load);
  const [showNew, setShowNew] = useState(false);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('hardware');
  const [assignee, setAssignee] = useState('');
  const [serial, setSerial] = useState('');
  const [purchaseDate, setPurchaseDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [cost, setCost] = useState('');
  const [notes, setNotes] = useState('');
  const [searchQ, setSearchQ] = useState('');
  const [filterCat, setFilterCat] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [expandedId, setExpandedId] = useState(null);

  const persist = (next) => { setAssets(next); save(next); };

  const addAsset = () => {
    if (!name.trim()) return;
    const asset = {
      id: Date.now(), name: name.trim(), category, assignee: assignee.trim(),
      serial: serial.trim(), cost: cost.trim(), notes: notes.trim(),
      purchaseDate: purchaseDate ? new Date(purchaseDate).getTime() : null,
      expiryDate: expiryDate ? new Date(expiryDate).getTime() : null,
      status: assignee.trim() ? 'assigned' : 'unassigned', created: Date.now(),
    };
    persist([asset, ...assets]);
    setName(''); setAssignee(''); setSerial(''); setPurchaseDate(''); setExpiryDate(''); setCost(''); setNotes(''); setShowNew(false);
  };

  const updateStatus = (id, status) => persist(assets.map(a => a.id === id ? { ...a, status } : a));
  const deleteAsset = (id) => persist(assets.filter(a => a.id !== id));

  const exportCSV = () => {
    const rows = [['Name', 'Category', 'Status', 'Assignee', 'Serial', 'Cost', 'Purchase Date', 'Expiry Date']];
    assets.forEach(a => {
      const cat = CATEGORIES.find(c => c.key === a.category);
      rows.push([a.name, cat?.label || '', a.status, a.assignee, a.serial, a.cost,
        a.purchaseDate ? new Date(a.purchaseDate).toLocaleDateString() : '',
        a.expiryDate ? new Date(a.expiryDate).toLocaleDateString() : '']);
    });
    const csv = rows.map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'assets.csv'; a.click();
    URL.revokeObjectURL(url);
  };

  const now = Date.now();
  const thirtyDays = 30 * 86400000;

  const enriched = useMemo(() => assets.map(a => {
    let effectiveStatus = a.status;
    if (a.expiryDate && a.expiryDate < now && a.status !== 'retired') effectiveStatus = 'expiring';
    else if (a.expiryDate && a.expiryDate - now < thirtyDays && a.status === 'active') effectiveStatus = 'expiring';
    return { ...a, effectiveStatus };
  }), [assets, now]);

  const filtered = useMemo(() => {
    let list = enriched;
    if (filterCat !== 'all') list = list.filter(a => a.category === filterCat);
    if (filterStatus !== 'all') list = list.filter(a => a.effectiveStatus === filterStatus);
    if (searchQ.trim()) {
      const q = searchQ.toLowerCase();
      list = list.filter(a => a.name.toLowerCase().includes(q) || a.assignee.toLowerCase().includes(q) || a.serial.toLowerCase().includes(q));
    }
    return list;
  }, [enriched, filterCat, filterStatus, searchQ]);

  const totalCost = assets.reduce((a, item) => {
    const num = parseFloat((item.cost || '').replace(/[^0-9.]/g, ''));
    return a + (isNaN(num) ? 0 : num);
  }, 0);

  const expiring = enriched.filter(a => a.effectiveStatus === 'expiring').length;

  const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
  const pillStyle = (c) => ({ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: `${c}14`, color: c });

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Package size={22} style={{ color: 'var(--brand)' }} /> Equipment
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>
            {assets.length} assets &middot; Track hardware, licenses, and subscriptions
          </p>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          {assets.length > 0 && (
            <button onClick={exportCSV}
              style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '8px 12px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--text3)', cursor: 'pointer', fontSize: 12, fontWeight: 700, fontFamily: 'inherit' }}>
              <Download size={12} /> CSV
            </button>
          )}
          <button onClick={() => setShowNew(!showNew)}
            style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', borderRadius: 10, border: 'none', background: showNew ? 'var(--bg3)' : 'var(--brand)', color: showNew ? 'var(--text3)' : '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
            {showNew ? 'Cancel' : <><Plus size={14} /> Add Asset</>}
          </button>
        </div>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 8 }}>
        {[
          { label: 'Total Assets', value: assets.length, icon: <Package size={14} />, color: 'var(--brand)' },
          { label: 'Assigned', value: enriched.filter(a => a.effectiveStatus === 'assigned').length, icon: <Users size={14} />, color: '#2196F3' },
          { label: 'Expiring', value: expiring, icon: <AlertCircle size={14} />, color: '#C62828' },
          { label: 'Total Cost', value: totalCost > 0 ? `$${totalCost.toLocaleString()}` : '—', icon: <CreditCard size={14} />, color: '#1565C0' },
        ].map(s => (
          <div key={s.label} style={{ ...cardBase, display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px' }}>
            <div style={{ color: s.color }}>{s.icon}</div>
            <div>
              <div style={{ fontSize: 15, fontWeight: 800, color: s.label === 'Expiring' && expiring > 0 ? '#C62828' : 'var(--text)' }}>{s.value}</div>
              <div style={{ fontSize: 10, color: 'var(--text3)', fontWeight: 600 }}>{s.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 200, display: 'flex', alignItems: 'center', gap: 8, background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '0 12px' }}>
          <Search size={14} style={{ color: 'var(--text3)' }} />
          <input value={searchQ} onChange={e => setSearchQ(e.target.value)} placeholder="Search assets..."
            style={{ flex: 1, background: 'transparent', border: 'none', padding: '10px 0', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit' }} />
        </div>
        <select value={filterCat} onChange={e => setFilterCat(e.target.value)}
          style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '8px 12px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
          <option value="all">All Categories</option>
          {CATEGORIES.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
        </select>
        <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)}
          style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '8px 12px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
          <option value="all">All Statuses</option>
          {STATUSES.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
        </select>
      </div>

      {/* New Asset */}
      {showNew && (
        <div style={cardBase}>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }}>Register Asset</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <input value={name} onChange={e => setName(e.target.value)} placeholder="Asset name..."
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 14, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
              <select value={category} onChange={e => setCategory(e.target.value)}
                style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
                {CATEGORIES.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
              </select>
              <input value={assignee} onChange={e => setAssignee(e.target.value)} placeholder="Assigned to..."
                style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
              <input value={serial} onChange={e => setSerial(e.target.value)} placeholder="Serial / license key..."
                style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
              <input value={cost} onChange={e => setCost(e.target.value)} placeholder="Cost (e.g. $999)"
                style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
              <input type="date" value={purchaseDate} onChange={e => setPurchaseDate(e.target.value)} title="Purchase date"
                style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none', boxSizing: 'border-box' }} />
              <input type="date" value={expiryDate} onChange={e => setExpiryDate(e.target.value)} title="Expiry date"
                style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none', boxSizing: 'border-box' }} />
            </div>
            <textarea value={notes} onChange={e => setNotes(e.target.value)} placeholder="Notes..." rows={2}
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', resize: 'none', boxSizing: 'border-box' }} />
          </div>
          <button onClick={addAsset} disabled={!name.trim()}
            style={{ width: '100%', marginTop: 12, padding: '10px', borderRadius: 10, border: 'none', background: name.trim() ? 'var(--brand)' : 'var(--bg3)', color: name.trim() ? '#fff' : 'var(--text3)', cursor: name.trim() ? 'pointer' : 'default', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
            Add Asset
          </button>
        </div>
      )}

      {/* Asset List */}
      {filtered.length === 0 && (
        <div style={{ ...cardBase, textAlign: 'center', padding: 40 }}>
          <Package size={32} style={{ color: 'var(--text3)', margin: '0 auto 8px' }} />
          <p style={{ color: 'var(--text3)', fontSize: 13, margin: 0 }}>No assets found</p>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {filtered.map(asset => {
          const cat = CATEGORIES.find(c => c.key === asset.category) || CATEGORIES[6];
          const st = STATUSES.find(s => s.key === asset.effectiveStatus) || STATUSES[0];
          const isExpanded = expandedId === asset.id;
          const daysLeft = asset.expiryDate ? Math.ceil((asset.expiryDate - now) / 86400000) : null;
          return (
            <div key={asset.id} style={{ ...cardBase, borderLeft: `4px solid ${asset.effectiveStatus === 'expiring' ? '#C62828' : cat.color}` }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}
                onClick={() => setExpandedId(isExpanded ? null : asset.id)}>
                <cat.Icon size={18} aria-hidden="true" style={{ flexShrink: 0 }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{asset.name}</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2, flexWrap: 'wrap' }}>
                    <span style={pillStyle(cat.color)}>{cat.label}</span>
                    <span style={pillStyle(st.color)}>{st.label}</span>
                    {asset.assignee && <span style={{ fontSize: 9, color: 'var(--text3)', display: 'flex', alignItems: 'center', gap: 2 }}><Users size={8} /> {asset.assignee}</span>}
                    {asset.cost && <span style={{ fontSize: 9, fontWeight: 700, color: 'var(--brand)' }}>{asset.cost}</span>}
                    {daysLeft !== null && daysLeft <= 30 && daysLeft > 0 && <span style={{ fontSize: 9, fontWeight: 700, color: '#C62828' }}>{daysLeft}d left</span>}
                  </div>
                </div>
                <select value={asset.status} onChange={e => { e.stopPropagation(); updateStatus(asset.id, e.target.value); }}
                  onClick={e => e.stopPropagation()}
                  style={{ background: `${st.color}14`, border: `1px solid ${st.color}44`, borderRadius: 6, padding: '3px 8px', color: st.color, fontSize: 9, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', outline: 'none' }}>
                  {STATUSES.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
                </select>
                <button onClick={e => { e.stopPropagation(); deleteAsset(asset.id); }}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}
                  onMouseEnter={e => e.currentTarget.style.color = '#C62828'}
                  onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                  <Trash2 size={12} />
                </button>
                {isExpanded ? <ChevronUp size={14} style={{ color: 'var(--text3)' }} /> : <ChevronDown size={14} style={{ color: 'var(--text3)' }} />}
              </div>

              {isExpanded && (
                <div style={{ marginTop: 12, borderTop: '1px solid var(--border)', paddingTop: 12 }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 8 }}>
                    {asset.serial && <div><span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)' }}>Serial/Key</span><div style={{ fontSize: 11, color: 'var(--text)', fontFamily: 'monospace', marginTop: 2 }}>{asset.serial}</div></div>}
                    {asset.purchaseDate && <div><span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)' }}>Purchased</span><div style={{ fontSize: 11, color: 'var(--text)', marginTop: 2 }}>{new Date(asset.purchaseDate).toLocaleDateString()}</div></div>}
                    {asset.expiryDate && <div><span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)' }}>Expires</span><div style={{ fontSize: 11, color: daysLeft <= 30 ? '#C62828' : 'var(--text)', fontWeight: daysLeft <= 30 ? 700 : 400, marginTop: 2 }}>{new Date(asset.expiryDate).toLocaleDateString()}</div></div>}
                  </div>
                  {asset.notes && (
                    <div style={{ marginTop: 8, padding: '8px 12px', background: 'var(--bg3)', borderRadius: 8 }}>
                      <p style={{ fontSize: 12, color: 'var(--text2)', margin: 0, lineHeight: 1.5 }}>{asset.notes}</p>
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
