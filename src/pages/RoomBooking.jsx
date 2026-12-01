import { useState, useMemo } from 'react';
import {
  DoorOpen, Plus, Search, Trash2, ChevronDown, ChevronRight, Clock,
  Users, MapPin, Monitor, Wifi, Coffee, Video, Calendar, Star
} from 'lucide-react';

const LS_KEY = 'rtm-rooms';
const AMENITIES = [
  { key: 'display', label: 'Display', icon: Monitor },
  { key: 'video', label: 'Video Conf', icon: Video },
  { key: 'wifi', label: 'High-speed WiFi', icon: Wifi },
  { key: 'coffee', label: 'Coffee/Drinks', icon: Coffee },
  { key: 'whiteboard', label: 'Whiteboard', icon: Monitor },
];
const FLOORS = ['1st Floor', '2nd Floor', '3rd Floor', '4th Floor', 'Remote Hub'];
const TIME_SLOTS = [];
for (let h = 8; h <= 18; h++) { TIME_SLOTS.push(`${String(h).padStart(2,'0')}:00`); TIME_SLOTS.push(`${String(h).padStart(2,'0')}:30`); }

const load = () => {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) || 'null') || {
      rooms: [
        { id: 1, name: 'Horizon', floor: '2nd Floor', capacity: 10, amenities: ['display', 'video', 'wifi', 'whiteboard'], description: 'Large conference room with panoramic city view.', starred: true },
        { id: 2, name: 'Focus Pod A', floor: '1st Floor', capacity: 4, amenities: ['display', 'wifi'], description: 'Small meeting pod for focused discussions.', starred: false },
        { id: 3, name: 'Boardroom', floor: '3rd Floor', capacity: 20, amenities: ['display', 'video', 'wifi', 'coffee', 'whiteboard'], description: 'Executive boardroom with premium AV setup.', starred: true },
        { id: 4, name: 'Creative Lab', floor: '2nd Floor', capacity: 8, amenities: ['display', 'wifi', 'whiteboard'], description: 'Open space for brainstorming and design sprints.', starred: false },
        { id: 5, name: 'Phone Booth 1', floor: '1st Floor', capacity: 1, amenities: ['wifi'], description: 'Private booth for calls and virtual meetings.', starred: false },
        { id: 6, name: 'Virtual Room - East', floor: 'Remote Hub', capacity: 50, amenities: ['video', 'wifi'], description: 'Virtual-first room for distributed team meetings.', starred: false },
      ],
      bookings: [
        { id: 1, roomId: 1, title: 'Sprint Planning', organizer: 'Sarah Chen', date: '2026-12-01', startTime: '09:00', endTime: '10:30', attendees: 7, recurring: false, notes: 'Q1 sprint kick-off' },
        { id: 2, roomId: 3, title: 'Board Meeting', organizer: 'CEO', date: '2026-12-01', startTime: '14:00', endTime: '16:00', attendees: 12, recurring: 'Weekly', notes: 'Monthly board sync' },
        { id: 3, roomId: 2, title: '1:1 with David', organizer: 'Maya Johnson', date: '2026-12-01', startTime: '10:00', endTime: '10:30', attendees: 2, recurring: false, notes: '' },
        { id: 4, roomId: 4, title: 'Design Review', organizer: 'David Kim', date: '2026-12-02', startTime: '11:00', endTime: '12:00', attendees: 5, recurring: false, notes: 'Review Q1 design mockups' },
        { id: 5, roomId: 1, title: 'All Hands', organizer: 'CEO', date: '2026-12-01', startTime: '16:00', endTime: '17:00', attendees: 10, recurring: 'Weekly', notes: 'Company-wide sync' },
        { id: 6, roomId: 6, title: 'Remote Team Standup', organizer: 'Tom Brown', date: '2026-12-01', startTime: '09:30', endTime: '09:45', attendees: 15, recurring: 'Daily', notes: '' },
      ],
      nextRoomId: 7,
      nextBookingId: 7,
    };
  } catch { return { rooms: [], bookings: [], nextRoomId: 1, nextBookingId: 1 }; }
};
const save = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

export default function RoomBooking() {
  const [data, setData] = useState(load);
  const [tab, setTab] = useState('rooms');
  const [showAdd, setShowAdd] = useState(false);
  const [showBook, setShowBook] = useState(null);
  const [search, setSearch] = useState('');
  const [filterFloor, setFilterFloor] = useState('all');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().slice(0, 10));
  const [expanded, setExpanded] = useState(null);
  const [form, setForm] = useState({ name:'', floor:'1st Floor', capacity:'', description:'', amenities: [] });
  const [bookForm, setBookForm] = useState({ title:'', organizer:'', date: new Date().toISOString().slice(0, 10), startTime:'09:00', endTime:'10:00', attendees:'', recurring: false, notes:'' });

  const persist = (next) => { setData(next); save(next); };

  const stats = useMemo(() => {
    const totalRooms = data.rooms.length;
    const todayBookings = data.bookings.filter(b => b.date === selectedDate).length;
    const totalCapacity = data.rooms.reduce((s, r) => s + r.capacity, 0);
    const busyRooms = new Set(data.bookings.filter(b => b.date === selectedDate).map(b => b.roomId)).size;
    return { totalRooms, todayBookings, totalCapacity, busyRooms, availableRooms: totalRooms - busyRooms };
  }, [data, selectedDate]);

  const filteredRooms = useMemo(() => {
    let r = data.rooms;
    if (filterFloor !== 'all') r = r.filter(rm => rm.floor === filterFloor);
    if (search) {
      const s = search.toLowerCase();
      r = r.filter(rm => rm.name.toLowerCase().includes(s) || rm.description.toLowerCase().includes(s));
    }
    return r;
  }, [data.rooms, search, filterFloor]);

  const getRoomBookings = (roomId, date) => data.bookings.filter(b => b.roomId === roomId && b.date === date).sort((a, b) => a.startTime.localeCompare(b.startTime));
  const isSlotAvailable = (roomId, date, start, end) => !data.bookings.some(b => b.roomId === roomId && b.date === date && b.startTime < end && b.endTime > start);

  const addRoom = () => {
    if (!form.name.trim()) return;
    const room = { ...form, id: data.nextRoomId, capacity: parseInt(form.capacity) || 1, starred: false };
    persist({ ...data, rooms: [...data.rooms, room], nextRoomId: data.nextRoomId + 1 });
    setForm({ name:'', floor:'1st Floor', capacity:'', description:'', amenities: [] });
    setShowAdd(false);
  };

  const bookRoom = (roomId) => {
    if (!bookForm.title.trim()) return;
    if (!isSlotAvailable(roomId, bookForm.date, bookForm.startTime, bookForm.endTime)) return;
    const booking = { ...bookForm, id: data.nextBookingId, roomId, attendees: parseInt(bookForm.attendees) || 1 };
    persist({ ...data, bookings: [...data.bookings, booking], nextBookingId: data.nextBookingId + 1 });
    setBookForm({ title:'', organizer:'', date: new Date().toISOString().slice(0, 10), startTime:'09:00', endTime:'10:00', attendees:'', recurring: false, notes:'' });
    setShowBook(null);
  };

  const deleteRoom = (id) => { persist({ ...data, rooms: data.rooms.filter(r => r.id !== id), bookings: data.bookings.filter(b => b.roomId !== id) }); };
  const deleteBooking = (id) => { persist({ ...data, bookings: data.bookings.filter(b => b.id !== id) }); };
  const toggleStar = (id) => { persist({ ...data, rooms: data.rooms.map(r => r.id === id ? { ...r, starred: !r.starred } : r) }); };
  const toggleAmenity = (key) => { setForm(f => ({ ...f, amenities: f.amenities.includes(key) ? f.amenities.filter(a => a !== key) : [...f.amenities, key] })); };

  const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
  const pillStyle = (c) => ({ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: `${c}14`, color: c });
  const inputStyle = { background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box', width: '100%' };
  const btnPrimary = { background: 'var(--brand)', color: '#fff', border: 'none', borderRadius: 8, padding: '8px 16px', fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' };

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <DoorOpen size={22} color="var(--brand)" /> Room Booking
          </h1>
          <p style={{ fontSize: 12, color: 'var(--text2)', marginTop: 2 }}>Reserve conference rooms & resources</p>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <input type="date" value={selectedDate} onChange={e => setSelectedDate(e.target.value)} style={{ ...inputStyle, width: 'auto' }} />
          <button onClick={() => setShowAdd(!showAdd)} style={btnPrimary}><Plus size={14} style={{ marginRight: 4 }} /> Add Room</button>
        </div>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 8 }}>
        {[
          { label: 'Total Rooms', value: stats.totalRooms, color: '#6b7280' },
          { label: 'Today\'s Bookings', value: stats.todayBookings, color: '#3b82f6' },
          { label: 'Available Now', value: stats.availableRooms, color: '#10b981' },
          { label: 'In Use', value: stats.busyRooms, color: '#f59e0b' },
          { label: 'Total Capacity', value: stats.totalCapacity, color: '#8b5cf6' },
        ].map(s => (
          <div key={s.label} style={{ ...cardBase, padding: '12px 14px', textAlign: 'center' }}>
            <div style={{ fontSize: 20, fontWeight: 800, color: s.color }}>{s.value}</div>
            <div style={{ fontSize: 10, color: 'var(--text2)', marginTop: 2 }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Tabs + Filters */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
        {['rooms', 'schedule', 'timeline'].map(t => (
          <button key={t} onClick={() => setTab(t)} style={{ padding: '6px 14px', borderRadius: 8, border: 'none', fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', background: tab === t ? 'var(--brand)' : 'var(--bg2)', color: tab === t ? '#fff' : 'var(--text2)' }}>
            {t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
        <div style={{ flex: 1 }} />
        <div style={{ position: 'relative' }}>
          <Search size={14} style={{ position: 'absolute', left: 8, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search rooms..." style={{ ...inputStyle, paddingLeft: 28, width: 180 }} />
        </div>
        <select value={filterFloor} onChange={e => setFilterFloor(e.target.value)} style={{ ...inputStyle, width: 'auto' }}>
          <option value="all">All Floors</option>
          {FLOORS.map(f => <option key={f} value={f}>{f}</option>)}
        </select>
      </div>

      {/* Add Room Form */}
      {showAdd && (
        <div style={{ ...cardBase, border: '2px solid var(--brand)' }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', marginBottom: 12 }}>Add New Room</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8 }}>
            <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Room name *" style={inputStyle} />
            <select value={form.floor} onChange={e => setForm({ ...form, floor: e.target.value })} style={inputStyle}>
              {FLOORS.map(f => <option key={f} value={f}>{f}</option>)}
            </select>
            <input type="number" value={form.capacity} onChange={e => setForm({ ...form, capacity: e.target.value })} placeholder="Capacity" min="1" style={inputStyle} />
          </div>
          <textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Description..." rows={2} style={{ ...inputStyle, marginTop: 8, resize: 'vertical' }} />
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 8 }}>
            {AMENITIES.map(a => (
              <button key={a.key} onClick={() => toggleAmenity(a.key)} style={{ padding: '4px 10px', borderRadius: 6, border: form.amenities.includes(a.key) ? '2px solid var(--brand)' : '1px solid var(--border)', fontSize: 11, background: form.amenities.includes(a.key) ? 'rgba(25,118,210,0.1)' : 'var(--bg3)', color: form.amenities.includes(a.key) ? 'var(--brand)' : 'var(--text2)', cursor: 'pointer', fontFamily: 'inherit', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}>
                <a.icon size={11} /> {a.label}
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
            <button onClick={addRoom} style={btnPrimary}>Add Room</button>
            <button onClick={() => setShowAdd(false)} style={{ ...btnPrimary, background: 'var(--bg3)', color: 'var(--text2)' }}>Cancel</button>
          </div>
        </div>
      )}

      {/* Rooms Tab */}
      {tab === 'rooms' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 8 }}>
          {filteredRooms.map(room => {
            const bookings = getRoomBookings(room.id, selectedDate);
            const available = bookings.length === 0;
            return (
              <div key={room.id} style={{ ...cardBase, borderTop: `3px solid ${available ? '#10b981' : '#f59e0b'}` }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                  <Star size={16} fill={room.starred ? '#f59e0b' : 'none'} color={room.starred ? '#f59e0b' : 'var(--text3)'} style={{ cursor: 'pointer', flexShrink: 0, marginTop: 2 }} onClick={() => toggleStar(room.id)} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)' }}>{room.name}</span>
                      <span style={pillStyle(available ? '#10b981' : '#f59e0b')}>{available ? 'Available' : `${bookings.length} booking${bookings.length !== 1 ? 's' : ''}`}</span>
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text2)', marginTop: 2, display: 'flex', gap: 8 }}>
                      <span><MapPin size={10} /> {room.floor}</span>
                      <span><Users size={10} /> {room.capacity} seats</span>
                    </div>
                    {room.description && <p style={{ fontSize: 12, color: 'var(--text2)', margin: '6px 0', lineHeight: 1.4 }}>{room.description}</p>}
                    <div style={{ display: 'flex', gap: 3, flexWrap: 'wrap', marginTop: 4 }}>
                      {room.amenities.map(a => {
                        const am = AMENITIES.find(x => x.key === a);
                        return am ? <span key={a} style={pillStyle('#2196F3')}>{am.label}</span> : null;
                      })}
                    </div>

                    {bookings.length > 0 && (
                      <div style={{ marginTop: 8 }}>
                        {bookings.map(b => (
                          <div key={b.id} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 0', borderBottom: '1px solid var(--border)', fontSize: 11 }}>
                            <Clock size={10} color="var(--brand)" />
                            <span style={{ fontWeight: 600, color: 'var(--text)' }}>{b.startTime}–{b.endTime}</span>
                            <span style={{ color: 'var(--text2)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{b.title}</span>
                            <span style={{ color: 'var(--text3)' }}>{b.organizer}</span>
                            {b.recurring && <span style={pillStyle('#8b5cf6')}>{b.recurring}</span>}
                            <Trash2 size={12} color="#ef4444" style={{ cursor: 'pointer' }} onClick={() => deleteBooking(b.id)} />
                          </div>
                        ))}
                      </div>
                    )}

                    <div style={{ display: 'flex', gap: 4, marginTop: 8 }}>
                      <button onClick={() => setShowBook(showBook === room.id ? null : room.id)} style={{ fontSize: 11, color: 'var(--brand)', background: 'none', border: '1px solid var(--brand)', borderRadius: 6, padding: '4px 10px', cursor: 'pointer', fontFamily: 'inherit', fontWeight: 600 }}>
                        <Calendar size={11} /> Book
                      </button>
                      <span style={{ flex: 1 }} />
                      <Trash2 size={14} color="#ef4444" style={{ cursor: 'pointer' }} onClick={() => deleteRoom(room.id)} />
                    </div>

                    {showBook === room.id && (
                      <div style={{ marginTop: 8, padding: 10, background: 'var(--bg3)', borderRadius: 8 }}>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 6 }}>
                          <input value={bookForm.title} onChange={e => setBookForm({ ...bookForm, title: e.target.value })} placeholder="Meeting title *" style={inputStyle} />
                          <input value={bookForm.organizer} onChange={e => setBookForm({ ...bookForm, organizer: e.target.value })} placeholder="Organizer" style={inputStyle} />
                          <input type="date" value={bookForm.date} onChange={e => setBookForm({ ...bookForm, date: e.target.value })} style={inputStyle} />
                          <select value={bookForm.startTime} onChange={e => setBookForm({ ...bookForm, startTime: e.target.value })} style={inputStyle}>
                            {TIME_SLOTS.map(t => <option key={t} value={t}>{t}</option>)}
                          </select>
                          <select value={bookForm.endTime} onChange={e => setBookForm({ ...bookForm, endTime: e.target.value })} style={inputStyle}>
                            {TIME_SLOTS.map(t => <option key={t} value={t}>{t}</option>)}
                          </select>
                          <input type="number" value={bookForm.attendees} onChange={e => setBookForm({ ...bookForm, attendees: e.target.value })} placeholder="Attendees" min="1" style={inputStyle} />
                        </div>
                        <div style={{ display: 'flex', gap: 6, marginTop: 6, alignItems: 'center' }}>
                          <button onClick={() => bookRoom(room.id)} style={{ ...btnPrimary, fontSize: 11, padding: '6px 12px' }}>Confirm Booking</button>
                          {!isSlotAvailable(room.id, bookForm.date, bookForm.startTime, bookForm.endTime) && (
                            <span style={{ fontSize: 11, color: '#ef4444', fontWeight: 600 }}>Slot conflict!</span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Schedule Tab */}
      {tab === 'schedule' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', marginBottom: 4 }}>Bookings for {selectedDate}</div>
          {data.bookings.filter(b => b.date === selectedDate).sort((a, b) => a.startTime.localeCompare(b.startTime)).map(b => {
            const room = data.rooms.find(r => r.id === b.roomId);
            return (
              <div key={b.id} style={{ ...cardBase, display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ width: 50, textAlign: 'center' }}>
                  <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--brand)' }}>{b.startTime}</div>
                  <div style={{ fontSize: 10, color: 'var(--text3)' }}>{b.endTime}</div>
                </div>
                <div style={{ width: 2, height: 32, background: 'var(--brand)', borderRadius: 1, flexShrink: 0 }} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{b.title}</div>
                  <div style={{ fontSize: 11, color: 'var(--text2)' }}>{room?.name || 'Unknown'} · {b.organizer} · {b.attendees} attendees</div>
                </div>
                {b.recurring && <span style={pillStyle('#8b5cf6')}>{b.recurring}</span>}
                <Trash2 size={14} color="#ef4444" style={{ cursor: 'pointer' }} onClick={() => deleteBooking(b.id)} />
              </div>
            );
          })}
          {data.bookings.filter(b => b.date === selectedDate).length === 0 && (
            <div style={{ ...cardBase, textAlign: 'center', padding: 32, color: 'var(--text3)', fontSize: 13 }}>
              No bookings for this date
            </div>
          )}
        </div>
      )}

      {/* Timeline Tab */}
      {tab === 'timeline' && (
        <div style={{ overflowX: 'auto' }}>
          <div style={{ minWidth: 800 }}>
            {/* Time header */}
            <div style={{ display: 'flex', borderBottom: '2px solid var(--border)', paddingBottom: 6, marginBottom: 8 }}>
              <div style={{ width: 120, flexShrink: 0, fontSize: 11, fontWeight: 700, color: 'var(--text2)' }}>Room</div>
              <div style={{ flex: 1, display: 'flex' }}>
                {TIME_SLOTS.filter((_, i) => i % 2 === 0).map(t => (
                  <div key={t} style={{ flex: 1, fontSize: 10, color: 'var(--text3)', textAlign: 'center' }}>{t}</div>
                ))}
              </div>
            </div>
            {/* Room rows */}
            {filteredRooms.map(room => {
              const bookings = getRoomBookings(room.id, selectedDate);
              return (
                <div key={room.id} style={{ display: 'flex', alignItems: 'center', marginBottom: 4, minHeight: 32 }}>
                  <div style={{ width: 120, flexShrink: 0, fontSize: 11, fontWeight: 600, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{room.name}</div>
                  <div style={{ flex: 1, position: 'relative', height: 28, background: 'var(--bg2)', borderRadius: 6, border: '1px solid var(--border)' }}>
                    {bookings.map(b => {
                      const startMin = parseInt(b.startTime.split(':')[0]) * 60 + parseInt(b.startTime.split(':')[1]);
                      const endMin = parseInt(b.endTime.split(':')[0]) * 60 + parseInt(b.endTime.split(':')[1]);
                      const totalMin = (18 - 8) * 60;
                      const left = ((startMin - 480) / totalMin) * 100;
                      const width = ((endMin - startMin) / totalMin) * 100;
                      return (
                        <div key={b.id} title={`${b.title} (${b.startTime}-${b.endTime})`} style={{ position: 'absolute', left: `${left}%`, width: `${width}%`, height: '100%', background: 'var(--brand)', borderRadius: 4, opacity: 0.8, display: 'flex', alignItems: 'center', paddingLeft: 4, overflow: 'hidden' }}>
                          <span style={{ fontSize: 9, color: '#fff', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{b.title}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
