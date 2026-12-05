import { useState, useMemo } from 'react';
import {
  CalendarOff, Plus, Trash2, Search, CheckCircle2, XCircle,
  Clock, Users, Calendar, TrendingUp, Sun, Heart, Baby,
  Briefcase, GraduationCap, AlertCircle
} from 'lucide-react';

const LS_KEY = 'rtm-leaves';
const SEED_LEAVE = { requests: [
  { id: 1, employee: 'Sarah Chen', type: 'vacation', start: new Date(Date.now()+14*86400000).toISOString().slice(0,10), end: new Date(Date.now()+21*86400000).toISOString().slice(0,10), status: 'approved', reason: 'Winter holiday', created: Date.now()-5*86400000 },
  { id: 2, employee: 'James Wilson', type: 'sick', start: new Date(Date.now()-2*86400000).toISOString().slice(0,10), end: new Date(Date.now()-1*86400000).toISOString().slice(0,10), status: 'approved', reason: 'Flu', created: Date.now()-2*86400000 },
  { id: 3, employee: 'Maria Garcia', type: 'personal', start: new Date(Date.now()+7*86400000).toISOString().slice(0,10), end: new Date(Date.now()+7*86400000).toISOString().slice(0,10), status: 'pending', reason: 'Appointment', created: Date.now()-86400000 },
], balances: { vacation: 15, sick: 10, personal: 5 } };
const load = () => { try { const d = JSON.parse(localStorage.getItem(LS_KEY)); return d && d.requests?.length ? d : SEED_LEAVE; } catch { return SEED_LEAVE; } };
const save = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

const LEAVE_TYPES = [
  { key: 'vacation', label: 'Vacation', emoji: '🏖️', color: '#3b82f6', icon: <Sun size={14} />, defaultDays: 20 },
  { key: 'sick', label: 'Sick Leave', emoji: '🤒', color: '#ef4444', icon: <Heart size={14} />, defaultDays: 10 },
  { key: 'personal', label: 'Personal', emoji: '👤', color: '#8b5cf6', icon: <Users size={14} />, defaultDays: 5 },
  { key: 'parental', label: 'Parental', emoji: '👶', color: '#ec4899', icon: <Baby size={14} />, defaultDays: 60 },
  { key: 'bereavement', label: 'Bereavement', emoji: '🕊️', color: '#6b7280', defaultDays: 5 },
  { key: 'study', label: 'Study Leave', emoji: '📚', color: '#14b8a6', icon: <GraduationCap size={14} />, defaultDays: 10 },
  { key: 'unpaid', label: 'Unpaid', emoji: '📋', color: '#f59e0b', icon: <Briefcase size={14} />, defaultDays: 0 },
  { key: 'wfh', label: 'Work From Home', emoji: '🏠', color: '#2196F3', defaultDays: 999 },
];

const STATUSES = [
  { key: 'pending', label: 'Pending', color: '#f59e0b' },
  { key: 'approved', label: 'Approved', color: '#10b981' },
  { key: 'rejected', label: 'Rejected', color: '#ef4444' },
  { key: 'cancelled', label: 'Cancelled', color: '#6b7280' },
];

const daysBetween = (s, e) => Math.max(1, Math.ceil((e - s) / 86400000) + 1);

export default function LeaveTracker() {
  const [data, setData] = useState(load);
  const [showNew, setShowNew] = useState(false);
  const [person, setPerson] = useState('');
  const [leaveType, setLeaveType] = useState('vacation');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');
  const [halfDay, setHalfDay] = useState(false);
  const [searchQ, setSearchQ] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterType, setFilterType] = useState('all');
  const [tab, setTab] = useState('requests');

  const persist = (next) => { setData(next); save(next); };

  const submitRequest = () => {
    if (!person.trim() || !startDate || !endDate) return;
    const s = new Date(startDate).getTime();
    const e = new Date(endDate).getTime();
    if (e < s) return;
    const days = halfDay ? 0.5 : daysBetween(s, e);
    const req = {
      id: Date.now(), person: person.trim(), type: leaveType,
      startDate: s, endDate: e, days, reason: reason.trim(),
      halfDay, status: 'pending', created: Date.now(),
    };
    persist({ ...data, requests: [req, ...data.requests] });
    setPerson(''); setStartDate(''); setEndDate(''); setReason(''); setHalfDay(false); setShowNew(false);
  };

  const updateStatus = (id, status) => persist({ ...data, requests: data.requests.map(r => r.id === id ? { ...r, status } : r) });
  const deleteRequest = (id) => persist({ ...data, requests: data.requests.filter(r => r.id !== id) });

  const filtered = useMemo(() => {
    let list = data.requests;
    if (filterStatus !== 'all') list = list.filter(r => r.status === filterStatus);
    if (filterType !== 'all') list = list.filter(r => r.type === filterType);
    if (searchQ.trim()) {
      const q = searchQ.toLowerCase();
      list = list.filter(r => r.person.toLowerCase().includes(q) || r.reason.toLowerCase().includes(q));
    }
    return list;
  }, [data.requests, filterStatus, filterType, searchQ]);

  const approved = data.requests.filter(r => r.status === 'approved');
  const pending = data.requests.filter(r => r.status === 'pending');
  const totalDaysUsed = approved.reduce((a, r) => a + r.days, 0);
  const now = Date.now();
  const upcoming = approved.filter(r => r.startDate > now).sort((a, b) => a.startDate - b.startDate);
  const onLeaveToday = approved.filter(r => r.startDate <= now && r.endDate >= now);

  const peopleStats = useMemo(() => {
    const map = {};
    approved.forEach(r => {
      if (!map[r.person]) map[r.person] = {};
      if (!map[r.person][r.type]) map[r.person][r.type] = 0;
      map[r.person][r.type] += r.days;
    });
    return map;
  }, [approved]);

  const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
  const pillStyle = (c) => ({ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: `${c}14`, color: c });

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <CalendarOff size={22} style={{ color: 'var(--brand)' }} /> Leave Tracker
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>
            {data.requests.length} requests &middot; {onLeaveToday.length} on leave today
          </p>
        </div>
        <button onClick={() => setShowNew(!showNew)}
          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', borderRadius: 10, border: 'none', background: showNew ? 'var(--bg3)' : 'var(--brand)', color: showNew ? 'var(--text3)' : '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
          {showNew ? 'Cancel' : <><Plus size={14} /> Request Leave</>}
        </button>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 8 }}>
        {[
          { label: 'On Leave Today', value: onLeaveToday.length, icon: <CalendarOff size={14} />, color: '#3b82f6' },
          { label: 'Pending', value: pending.length, icon: <Clock size={14} />, color: '#f59e0b' },
          { label: 'Days Used', value: totalDaysUsed, icon: <TrendingUp size={14} />, color: 'var(--brand)' },
          { label: 'Upcoming', value: upcoming.length, icon: <Calendar size={14} />, color: '#8b5cf6' },
        ].map(s => (
          <div key={s.label} style={{ ...cardBase, display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px' }}>
            <div style={{ color: s.color }}>{s.icon}</div>
            <div>
              <div style={{ fontSize: 16, fontWeight: 800, color: s.label === 'Pending' && pending.length > 0 ? '#f59e0b' : 'var(--text)' }}>{s.value}</div>
              <div style={{ fontSize: 10, color: 'var(--text3)', fontWeight: 600 }}>{s.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* On Leave Today */}
      {onLeaveToday.length > 0 && (
        <div style={{ ...cardBase, borderLeft: '4px solid #3b82f6' }}>
          <h3 style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)', margin: '0 0 8px' }}>Out Today</h3>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {onLeaveToday.map(r => {
              const lt = LEAVE_TYPES.find(t => t.key === r.type) || LEAVE_TYPES[0];
              return (
                <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 10px', borderRadius: 8, background: `${lt.color}14` }}>
                  <span style={{ fontSize: 12 }}>{lt.emoji}</span>
                  <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text)' }}>{r.person}</span>
                  <span style={pillStyle(lt.color)}>{lt.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 6 }}>
        {['requests', 'calendar', 'balances'].map(t => (
          <button key={t} onClick={() => setTab(t)}
            style={{ padding: '6px 14px', borderRadius: 8, border: 'none', background: tab === t ? 'var(--brand)' : 'var(--bg2)', color: tab === t ? '#fff' : 'var(--text3)', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', textTransform: 'capitalize' }}>
            {t}
          </button>
        ))}
      </div>

      {/* New Request */}
      {showNew && (
        <div style={cardBase}>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }}>Request Time Off</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <input value={person} onChange={e => setPerson(e.target.value)} placeholder="Your name..."
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 14, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            <select value={leaveType} onChange={e => setLeaveType(e.target.value)}
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
              {LEAVE_TYPES.map(t => <option key={t.key} value={t.key}>{t.emoji} {t.label}</option>)}
            </select>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <div>
                <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)' }}>Start</span>
                <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)}
                  style={{ display: 'block', width: '100%', marginTop: 4, background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none', boxSizing: 'border-box' }} />
              </div>
              <div>
                <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)' }}>End</span>
                <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)}
                  style={{ display: 'block', width: '100%', marginTop: 4, background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none', boxSizing: 'border-box' }} />
              </div>
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
              <input type="checkbox" checked={halfDay} onChange={e => setHalfDay(e.target.checked)} />
              <span style={{ fontSize: 12, color: 'var(--text2)' }}>Half day</span>
            </label>
            {startDate && endDate && (
              <div style={{ padding: '6px 12px', background: 'var(--brand)', borderRadius: 8, opacity: 0.9 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: '#fff' }}>
                  {halfDay ? '0.5' : daysBetween(new Date(startDate).getTime(), new Date(endDate).getTime())} day{halfDay ? '' : 's'}
                </span>
              </div>
            )}
            <textarea value={reason} onChange={e => setReason(e.target.value)} placeholder="Reason (optional)..." rows={2}
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', resize: 'none', boxSizing: 'border-box' }} />
          </div>
          <button onClick={submitRequest} disabled={!person.trim() || !startDate || !endDate}
            style={{ width: '100%', marginTop: 12, padding: '10px', borderRadius: 10, border: 'none', background: person.trim() && startDate && endDate ? 'var(--brand)' : 'var(--bg3)', color: person.trim() && startDate && endDate ? '#fff' : 'var(--text3)', cursor: person.trim() && startDate && endDate ? 'pointer' : 'default', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
            Submit Request
          </button>
        </div>
      )}

      {/* Requests Tab */}
      {tab === 'requests' && (
        <>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: 180, display: 'flex', alignItems: 'center', gap: 8, background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '0 12px' }}>
              <Search size={14} style={{ color: 'var(--text3)' }} />
              <input value={searchQ} onChange={e => setSearchQ(e.target.value)} placeholder="Search..."
                style={{ flex: 1, background: 'transparent', border: 'none', padding: '8px 0', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit' }} />
            </div>
            <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)}
              style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '8px 12px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
              <option value="all">All Statuses</option>
              {STATUSES.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
            </select>
            <select value={filterType} onChange={e => setFilterType(e.target.value)}
              style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '8px 12px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
              <option value="all">All Types</option>
              {LEAVE_TYPES.map(t => <option key={t.key} value={t.key}>{t.emoji} {t.label}</option>)}
            </select>
          </div>

          {filtered.length === 0 && (
            <div style={{ ...cardBase, textAlign: 'center', padding: 40 }}>
              <CalendarOff size={32} style={{ color: 'var(--text3)', margin: '0 auto 8px' }} />
              <p style={{ color: 'var(--text3)', fontSize: 13, margin: 0 }}>No leave requests</p>
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {filtered.map(req => {
              const lt = LEAVE_TYPES.find(t => t.key === req.type) || LEAVE_TYPES[0];
              const st = STATUSES.find(s => s.key === req.status) || STATUSES[0];
              return (
                <div key={req.id} style={{ ...cardBase, padding: '10px 16px', borderLeft: `4px solid ${lt.color}`, display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontSize: 20 }}>{lt.emoji}</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{req.person}</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2, flexWrap: 'wrap' }}>
                      <span style={pillStyle(lt.color)}>{lt.label}</span>
                      <span style={pillStyle(st.color)}>{st.label}</span>
                      <span style={{ fontSize: 9, color: 'var(--text3)' }}>
                        {new Date(req.startDate).toLocaleDateString()} — {new Date(req.endDate).toLocaleDateString()}
                      </span>
                      <span style={{ fontSize: 9, fontWeight: 700, color: 'var(--brand)' }}>{req.days}d</span>
                      {req.halfDay && <span style={{ fontSize: 8, color: '#8b5cf6', fontWeight: 700 }}>HALF DAY</span>}
                    </div>
                    {req.reason && <p style={{ fontSize: 11, color: 'var(--text3)', margin: '4px 0 0' }}>{req.reason}</p>}
                  </div>
                  {req.status === 'pending' && (
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button onClick={() => updateStatus(req.id, 'approved')}
                        style={{ padding: '4px 8px', borderRadius: 6, border: 'none', background: '#10b98114', color: '#10b981', fontSize: 10, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', display: 'flex', alignItems: 'center', gap: 3 }}>
                        <CheckCircle2 size={10} /> Approve
                      </button>
                      <button onClick={() => updateStatus(req.id, 'rejected')}
                        style={{ padding: '4px 8px', borderRadius: 6, border: 'none', background: '#ef444414', color: '#ef4444', fontSize: 10, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', display: 'flex', alignItems: 'center', gap: 3 }}>
                        <XCircle size={10} /> Reject
                      </button>
                    </div>
                  )}
                  <button onClick={() => deleteRequest(req.id)}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}
                    onMouseEnter={e => e.currentTarget.style.color = '#ef4444'}
                    onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                    <Trash2 size={12} />
                  </button>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Calendar Tab */}
      {tab === 'calendar' && (
        <div style={cardBase}>
          <h3 style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }}>Upcoming Leave</h3>
          {upcoming.length === 0 ? (
            <p style={{ color: 'var(--text3)', fontSize: 12, textAlign: 'center', padding: 20, margin: 0 }}>No upcoming leave scheduled</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {upcoming.slice(0, 20).map(req => {
                const lt = LEAVE_TYPES.find(t => t.key === req.type) || LEAVE_TYPES[0];
                const daysUntil = Math.ceil((req.startDate - now) / 86400000);
                return (
                  <div key={req.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 10px', borderRadius: 8, background: 'var(--bg3)' }}>
                    <span>{lt.emoji}</span>
                    <div style={{ flex: 1 }}>
                      <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)' }}>{req.person}</span>
                      <span style={{ fontSize: 10, color: 'var(--text3)', marginLeft: 8 }}>
                        {new Date(req.startDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} — {new Date(req.endDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                      </span>
                    </div>
                    <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--brand)' }}>{req.days}d</span>
                    <span style={{ fontSize: 9, color: daysUntil <= 7 ? '#f59e0b' : 'var(--text3)' }}>in {daysUntil}d</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Balances Tab */}
      {tab === 'balances' && (
        <div style={cardBase}>
          <h3 style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }}>Leave Balances by Person</h3>
          {Object.keys(peopleStats).length === 0 ? (
            <p style={{ color: 'var(--text3)', fontSize: 12, textAlign: 'center', padding: 20, margin: 0 }}>No approved leave yet</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {Object.entries(peopleStats).map(([person, types]) => (
                <div key={person} style={{ padding: '10px 12px', borderRadius: 8, background: 'var(--bg3)' }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', marginBottom: 6 }}>{person}</div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {Object.entries(types).map(([type, days]) => {
                      const lt = LEAVE_TYPES.find(t => t.key === type);
                      const pct = lt && lt.defaultDays > 0 && lt.defaultDays < 999 ? Math.min(100, (days / lt.defaultDays) * 100) : 0;
                      return (
                        <div key={type} style={{ padding: '4px 10px', borderRadius: 6, background: `${lt?.color || '#6b7280'}14`, minWidth: 100 }}>
                          <div style={{ fontSize: 10, color: lt?.color, fontWeight: 700 }}>{lt?.emoji} {lt?.label}</div>
                          <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--text)' }}>
                            {days} <span style={{ fontSize: 9, color: 'var(--text3)', fontWeight: 400 }}>/ {lt?.defaultDays < 999 ? lt?.defaultDays : '∞'} days</span>
                          </div>
                          {pct > 0 && (
                            <div style={{ height: 3, background: 'var(--bg2)', borderRadius: 3, marginTop: 4 }}>
                              <div style={{ height: '100%', width: `${pct}%`, background: pct >= 90 ? '#ef4444' : lt?.color, borderRadius: 3 }} />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
