import { useState, useMemo } from 'react';
import {
  Plane, Plus, Trash2, Search, MapPin, Calendar, DollarSign,
  Star, StarOff, FileText, CheckCircle, Clock, AlertTriangle
} from 'lucide-react';

const LS_KEY = 'rtm-travel';
const PURPOSES = ['Client Meeting','Conference','Team Offsite','Training','Sales Visit','Onboarding','Other'];
const STATUSES = ['Requested','Approved','Booked','In Transit','Completed','Cancelled'];
const STATUS_COLORS = { Requested: '#f59e0b', Approved: '#10b981', Booked: '#3b82f6', 'In Transit': '#8b5cf6', Completed: '#6b7280', Cancelled: '#ef4444' };
const CURRENCIES = { USD: '$', EUR: '€', GBP: '£', CAD: 'C$', AUD: 'A$' };

const load = () => {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) || 'null') || {
      trips: [
        { id: 1, traveler: 'Sarah Chen', destination: 'London, UK', origin: 'San Francisco, CA', purpose: 'Client Meeting', status: 'Booked', startDate: '2026-12-15', endDate: '2026-12-19', currency: 'USD', budget: 4500, spent: 2800, notes: 'Meeting with Acme Corp stakeholders. Hotel: Hilton Tower Bridge.', items: [
          { id: 1, type: 'Flight', desc: 'SFO → LHR (round trip)', cost: 1200, booked: true },
          { id: 2, type: 'Hotel', desc: 'Hilton Tower Bridge (4 nights)', cost: 1100, booked: true },
          { id: 3, type: 'Transport', desc: 'Airport transfers + Oyster card', cost: 200, booked: false },
          { id: 4, type: 'Meals', desc: 'Per diem ($75/day x 4)', cost: 300, booked: false },
        ], starred: false },
        { id: 2, traveler: 'Marcus Johnson', destination: 'Austin, TX', origin: 'New York, NY', purpose: 'Conference', status: 'Approved', startDate: '2027-01-20', endDate: '2027-01-23', currency: 'USD', budget: 3000, spent: 0, notes: 'React Summit 2027. Early bird ticket purchased.', items: [
          { id: 1, type: 'Flight', desc: 'JFK → AUS (round trip)', cost: 450, booked: false },
          { id: 2, type: 'Hotel', desc: 'Conference hotel (3 nights)', cost: 750, booked: false },
          { id: 3, type: 'Conference', desc: 'React Summit ticket', cost: 599, booked: true },
        ], starred: false },
      ],
      nextId: 3,
    };
  } catch { return { trips: [], nextId: 1 }; }
};
const save = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

const ITEM_TYPES = ['Flight','Hotel','Transport','Meals','Conference','Visa','Insurance','Equipment','Other'];
const ITEM_COLORS = { Flight: '#3b82f6', Hotel: '#8b5cf6', Transport: '#2196F3', Meals: '#10b981', Conference: '#f59e0b', Visa: '#ef4444', Insurance: '#ec4899', Equipment: '#6b7280', Other: '#a3a3a3' };

export default function TravelPlanner() {
  const [data, setData] = useState(load);
  const [showAdd, setShowAdd] = useState(false);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [expanded, setExpanded] = useState(null);
  const [form, setForm] = useState({ traveler:'', destination:'', origin:'', purpose:'Client Meeting', startDate:'', endDate:'', currency:'USD', budget:'', notes:'' });
  const [itemForm, setItemForm] = useState({ type:'Flight', desc:'', cost:'' });
  const [addingItemTo, setAddingItemTo] = useState(null);

  const persist = (next) => { setData(next); save(next); };

  const filtered = useMemo(() => {
    let r = data.trips;
    if (filterStatus !== 'all') r = r.filter(t => t.status === filterStatus);
    if (search) {
      const s = search.toLowerCase();
      r = r.filter(t => t.traveler.toLowerCase().includes(s) || t.destination.toLowerCase().includes(s) || t.purpose.toLowerCase().includes(s));
    }
    return r.sort((a,b) => (b.starred?1:0) - (a.starred?1:0) || new Date(a.startDate) - new Date(b.startDate));
  }, [data.trips, filterStatus, search]);

  const stats = useMemo(() => {
    const total = data.trips.reduce((s, t) => s + (t.budget || 0), 0);
    const spent = data.trips.reduce((s, t) => s + (t.spent || 0), 0);
    const upcoming = data.trips.filter(t => ['Requested','Approved','Booked'].includes(t.status)).length;
    const inTransit = data.trips.filter(t => t.status === 'In Transit').length;
    return { total, spent, upcoming, inTransit };
  }, [data.trips]);

  const addTrip = () => {
    if (!form.traveler.trim() || !form.destination.trim()) return;
    const trip = { ...form, id: data.nextId, budget: parseFloat(form.budget) || 0, spent: 0, items: [], starred: false, status: 'Requested' };
    persist({ trips: [...data.trips, trip], nextId: data.nextId + 1 });
    setForm({ traveler:'', destination:'', origin:'', purpose:'Client Meeting', startDate:'', endDate:'', currency:'USD', budget:'', notes:'' });
    setShowAdd(false);
  };

  const updateStatus = (id, status) => persist({ ...data, trips: data.trips.map(t => t.id === id ? { ...t, status } : t) });
  const toggleStar = (id) => persist({ ...data, trips: data.trips.map(t => t.id === id ? { ...t, starred: !t.starred } : t) });
  const deleteTrip = (id) => persist({ ...data, trips: data.trips.filter(t => t.id !== id) });

  const addItem = (tripId) => {
    if (!itemForm.desc.trim()) return;
    const item = { id: Date.now(), type: itemForm.type, desc: itemForm.desc.trim(), cost: parseFloat(itemForm.cost) || 0, booked: false };
    persist({ ...data, trips: data.trips.map(t => t.id === tripId ? { ...t, items: [...t.items, item], spent: t.items.reduce((s,i) => s + (i.booked ? i.cost : 0), 0) + (item.booked ? item.cost : 0) } : t) });
    setItemForm({ type:'Flight', desc:'', cost:'' });
    setAddingItemTo(null);
  };

  const toggleItemBooked = (tripId, itemId) => {
    persist({ ...data, trips: data.trips.map(t => {
      if (t.id !== tripId) return t;
      const items = t.items.map(i => i.id === itemId ? { ...i, booked: !i.booked } : i);
      return { ...t, items, spent: items.reduce((s, i) => s + (i.booked ? i.cost : 0), 0) };
    }) });
  };

  const deleteItem = (tripId, itemId) => {
    persist({ ...data, trips: data.trips.map(t => {
      if (t.id !== tripId) return t;
      const items = t.items.filter(i => i.id !== itemId);
      return { ...t, items, spent: items.reduce((s, i) => s + (i.booked ? i.cost : 0), 0) };
    }) });
  };

  const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
  const pillStyle = (c) => ({ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: `${c}14`, color: c });
  const inputStyle = { background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box', width: '100%' };

  const sym = CURRENCIES[data.trips[0]?.currency || 'USD'] || '$';

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Plane size={22} style={{ color: '#3b82f6' }} /> Travel Planner
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>
            {data.trips.length} trips &middot; {stats.upcoming} upcoming
          </p>
        </div>
        <button onClick={() => setShowAdd(!showAdd)}
          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', borderRadius: 10, border: 'none', background: showAdd ? 'var(--bg3)' : 'var(--brand)', color: showAdd ? 'var(--text3)' : '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
          {showAdd ? 'Cancel' : <><Plus size={14} /> New Trip</>}
        </button>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 }}>
        {[
          { label: 'Total Budget', value: `$${stats.total.toLocaleString()}`, color: '#3b82f6', icon: <DollarSign size={14} /> },
          { label: 'Spent', value: `$${stats.spent.toLocaleString()}`, color: '#10b981', icon: <CheckCircle size={14} /> },
          { label: 'Upcoming', value: stats.upcoming, color: '#f59e0b', icon: <Clock size={14} /> },
          { label: 'In Transit', value: stats.inTransit, color: '#8b5cf6', icon: <Plane size={14} /> },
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

      {/* Search & Filter */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', flex: '1 1 200px' }}>
          <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search trips..."
            style={{ ...inputStyle, paddingLeft: 30 }} />
        </div>
        <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} style={{ ...inputStyle, width: 'auto', fontSize: 12 }}>
          <option value="all">All Statuses</option>
          {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {/* Add Trip Form */}
      {showAdd && (
        <div style={cardBase}>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }}>Plan New Trip</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 8 }}>
            <input value={form.traveler} onChange={e => setForm({...form,traveler:e.target.value})} placeholder="Traveler name..." style={inputStyle} />
            <input value={form.origin} onChange={e => setForm({...form,origin:e.target.value})} placeholder="Origin city..." style={inputStyle} />
            <input value={form.destination} onChange={e => setForm({...form,destination:e.target.value})} placeholder="Destination..." style={inputStyle} />
            <select value={form.purpose} onChange={e => setForm({...form,purpose:e.target.value})} style={{ ...inputStyle, fontSize: 12 }}>
              {PURPOSES.map(p => <option key={p} value={p}>{p}</option>)}
            </select>
            <input type="date" value={form.startDate} onChange={e => setForm({...form,startDate:e.target.value})} style={{ ...inputStyle, fontSize: 12 }} />
            <input type="date" value={form.endDate} onChange={e => setForm({...form,endDate:e.target.value})} style={{ ...inputStyle, fontSize: 12 }} />
            <div style={{ display: 'grid', gridTemplateColumns: '80px 1fr', gap: 4 }}>
              <select value={form.currency} onChange={e => setForm({...form,currency:e.target.value})} style={{ ...inputStyle, fontSize: 12 }}>
                {Object.keys(CURRENCIES).map(c => <option key={c} value={c}>{c}</option>)}
              </select>
              <input type="number" value={form.budget} onChange={e => setForm({...form,budget:e.target.value})} placeholder="Budget..." style={inputStyle} />
            </div>
          </div>
          <textarea value={form.notes} onChange={e => setForm({...form,notes:e.target.value})} placeholder="Trip notes..." rows={2}
            style={{ ...inputStyle, marginTop: 8, resize: 'none' }} />
          <button onClick={addTrip} disabled={!form.traveler.trim() || !form.destination.trim()}
            style={{ width: '100%', marginTop: 12, padding: '10px', borderRadius: 10, border: 'none', background: (form.traveler.trim() && form.destination.trim()) ? 'var(--brand)' : 'var(--bg3)', color: (form.traveler.trim() && form.destination.trim()) ? '#fff' : 'var(--text3)', cursor: (form.traveler.trim() && form.destination.trim()) ? 'pointer' : 'default', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
            Create Trip
          </button>
        </div>
      )}

      {/* Trips */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {filtered.map(trip => {
          const statusColor = STATUS_COLORS[trip.status] || '#6b7280';
          const isExp = expanded === trip.id;
          const totalItemCost = trip.items.reduce((s, i) => s + i.cost, 0);
          const bookedCost = trip.items.reduce((s, i) => s + (i.booked ? i.cost : 0), 0);
          const days = trip.startDate && trip.endDate ? Math.ceil((new Date(trip.endDate) - new Date(trip.startDate)) / 86400000) + 1 : 0;
          const budgetPct = trip.budget > 0 ? Math.min((totalItemCost / trip.budget) * 100, 100) : 0;
          const overBudget = totalItemCost > trip.budget && trip.budget > 0;
          const cs = CURRENCIES[trip.currency] || '$';
          return (
            <div key={trip.id} style={{ ...cardBase, borderLeft: `4px solid ${statusColor}` }}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', cursor: 'pointer' }} onClick={() => setExpanded(isExp ? null : trip.id)}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)' }}>{trip.origin || '?'}</span>
                    <span style={{ fontSize: 11, color: 'var(--text3)' }}>→</span>
                    <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)' }}>{trip.destination}</span>
                    {trip.starred && <Star size={10} fill="#f59e0b" stroke="#f59e0b" />}
                  </div>
                  <div style={{ display: 'flex', gap: 6, marginTop: 4, flexWrap: 'wrap', alignItems: 'center' }}>
                    <span style={pillStyle(statusColor)}>{trip.status}</span>
                    <span style={pillStyle('#6b7280')}>{trip.purpose}</span>
                    <span style={{ fontSize: 10, color: 'var(--text3)' }}>{trip.traveler}</span>
                    {days > 0 && <span style={{ fontSize: 10, color: 'var(--text3)' }}>&middot; {days} day{days!==1?'s':''}</span>}
                  </div>
                  {trip.startDate && (
                    <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 4 }}>
                      {new Date(trip.startDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      {trip.endDate && ` — ${new Date(trip.endDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`}
                    </div>
                  )}
                </div>
                <div style={{ textAlign: 'right', flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                  <div style={{ fontSize: 16, fontWeight: 800, color: overBudget ? '#ef4444' : 'var(--text)' }}>{cs}{totalItemCost.toLocaleString()}</div>
                  {trip.budget > 0 && <div style={{ fontSize: 10, color: 'var(--text3)' }}>of {cs}{trip.budget.toLocaleString()} budget</div>}
                  <div style={{ display: 'flex', gap: 4 }}>
                    <button onClick={e => { e.stopPropagation(); toggleStar(trip.id); }}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: trip.starred ? '#f59e0b' : 'var(--text3)', padding: 0, display: 'flex' }}>
                      {trip.starred ? <Star size={12} fill="#f59e0b" /> : <StarOff size={12} />}
                    </button>
                    <button onClick={e => { e.stopPropagation(); deleteTrip(trip.id); }}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}
                      onMouseEnter={e => e.currentTarget.style.color = '#ef4444'}
                      onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              </div>

              {/* Budget bar */}
              {trip.budget > 0 && (
                <div style={{ marginTop: 8 }}>
                  <div style={{ height: 4, background: 'var(--bg3)', borderRadius: 4, overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${budgetPct}%`, background: overBudget ? '#ef4444' : budgetPct > 80 ? '#f59e0b' : '#10b981', borderRadius: 4, transition: 'width 0.3s' }} />
                  </div>
                </div>
              )}

              {/* Expanded */}
              {isExp && (
                <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
                  {/* Status control */}
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 10 }}>
                    {STATUSES.map(s => (
                      <button key={s} onClick={() => updateStatus(trip.id, s)}
                        style={{ padding: '4px 10px', borderRadius: 6, border: 'none', background: trip.status === s ? statusColor : 'var(--bg3)', color: trip.status === s ? '#fff' : 'var(--text3)', fontSize: 10, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
                        {s}
                      </button>
                    ))}
                  </div>

                  {trip.notes && (
                    <div style={{ fontSize: 12, color: 'var(--text2)', marginBottom: 10, padding: '8px 10px', background: 'var(--bg3)', borderRadius: 8, lineHeight: 1.5 }}>
                      <FileText size={10} style={{ display: 'inline', marginRight: 4 }} /> {trip.notes}
                    </div>
                  )}

                  {/* Items */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {trip.items.map(item => (
                      <div key={item.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px', background: 'var(--bg3)', borderRadius: 8, fontSize: 12 }}>
                        <button onClick={() => toggleItemBooked(trip.id, item.id)}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', color: item.booked ? '#10b981' : 'var(--text3)', padding: 0, display: 'flex' }}>
                          <CheckCircle size={14} />
                        </button>
                        <span style={pillStyle(ITEM_COLORS[item.type] || '#6b7280')}>{item.type}</span>
                        <span style={{ flex: 1, color: 'var(--text2)', textDecoration: item.booked ? 'line-through' : 'none', opacity: item.booked ? 0.7 : 1 }}>{item.desc}</span>
                        <span style={{ fontWeight: 700, color: 'var(--text)', fontFamily: 'monospace', fontSize: 11 }}>{cs}{item.cost.toLocaleString()}</span>
                        <button onClick={() => deleteItem(trip.id, item.id)}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}
                          onMouseEnter={e => e.currentTarget.style.color = '#ef4444'}
                          onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                          <Trash2 size={10} />
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Add item */}
                  {addingItemTo === trip.id ? (
                    <div style={{ display: 'flex', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
                      <select value={itemForm.type} onChange={e => setItemForm({...itemForm,type:e.target.value})}
                        style={{ ...inputStyle, width: 'auto', fontSize: 11 }}>
                        {ITEM_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                      </select>
                      <input value={itemForm.desc} onChange={e => setItemForm({...itemForm,desc:e.target.value})} placeholder="Description..."
                        style={{ ...inputStyle, flex: '1 1 140px', fontSize: 11 }} />
                      <input type="number" value={itemForm.cost} onChange={e => setItemForm({...itemForm,cost:e.target.value})} placeholder="Cost..."
                        style={{ ...inputStyle, width: 80, fontSize: 11 }} />
                      <button onClick={() => addItem(trip.id)}
                        style={{ padding: '6px 12px', borderRadius: 6, border: 'none', background: 'var(--brand)', color: '#fff', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>Add</button>
                      <button onClick={() => setAddingItemTo(null)}
                        style={{ padding: '6px 12px', borderRadius: 6, border: 'none', background: 'var(--bg3)', color: 'var(--text3)', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>Cancel</button>
                    </div>
                  ) : (
                    <button onClick={() => setAddingItemTo(trip.id)}
                      style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 6, padding: '6px 12px', borderRadius: 6, border: '1px dashed var(--border)', background: 'none', color: 'var(--text3)', fontSize: 11, cursor: 'pointer', fontFamily: 'inherit' }}>
                      <Plus size={12} /> Add expense item
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div style={{ textAlign: 'center', padding: 40, color: 'var(--text3)', fontSize: 13 }}>
          No trips found. Plan your team's next adventure!
        </div>
      )}
    </div>
  );
}
