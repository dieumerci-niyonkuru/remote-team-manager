import { useState, useEffect, useMemo } from 'react';
import * as tokens from '../styles/tokens';
import { useStore } from '../store';
import { task, ws, calendarEvents, unwrapData } from '../services/api';
import toast from 'react-hot-toast';
import { getT } from '../i18n';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, addMonths, subMonths, getDay, isToday, startOfWeek, endOfWeek, addDays, addWeeks, subWeeks, isBefore, isAfter, parseISO } from 'date-fns';
import {
  Calendar as CalIcon, ChevronLeft, ChevronRight, Clock, Plus, Video, Users,
  MapPin, X, Check, AlertTriangle, Eye, Layers, Grid, List
} from 'lucide-react';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { EmptyState } from '../components/common/EmptyState';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import { Modal } from '../components/common/Modal';

const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: tokens.radius.lg, padding: 'clamp(16px,2vw,20px)' };
const miniCard = { padding: '10px 14px', background: 'var(--bg3)', borderRadius: tokens.radius.md, border: '1px solid var(--border)' };
const inputStyle = { width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '9px 12px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' };
const labelStyle = { fontSize: 12, fontWeight: 700, color: 'var(--text2)', marginBottom: 6, display: 'block' };

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const HOURS = Array.from({ length: 14 }, (_, i) => i + 7);

// Backend CalendarEvent <-> local event-shape mappers (snake_case <-> camelCase)
function fromApi(e) {
  return {
    id: e.id,
    title: e.title,
    date: e.date,
    startTime: e.start_time ? e.start_time.slice(0, 5) : '',
    endTime: e.end_time ? e.end_time.slice(0, 5) : '',
    type: e.type,
    color: e.color,
    location: e.location || '',
    description: e.description || '',
    createdBy: e.created_by,
  };
}

function memberName(u) {
  if (!u) return 'Unknown';
  return [u.first_name, u.last_name].filter(Boolean).join(' ') || u.username || u.email || 'Unknown';
}
function memberInitials(u) {
  if (!u) return '?';
  const f = (u.first_name || '').trim();
  const l = (u.last_name || '').trim();
  if (f || l) return `${f[0] || ''}${l[0] || ''}`.toUpperCase() || '?';
  return (u.email || u.username || '?')[0].toUpperCase();
}
function toApi(form) {
  return {
    title: form.title,
    date: form.date,
    start_time: form.startTime || null,
    end_time: form.endTime || null,
    type: form.type,
    color: form.color,
    location: form.location,
    description: form.description,
  };
}

const EVENT_COLORS = ['#1976D2', '#8b5cf6', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#6366f1'];

function HoverCard({ children, style = {} }) {
  return (
    <div style={{ ...cardBase, ...style, transition: 'border-color 0.2s, box-shadow 0.2s' }}
      onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--brand)'; e.currentTarget.style.boxShadow = '0 6px 20px -6px rgba(0,0,0,0.2)'; }}
      onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.boxShadow = ''; }}>
      {children}
    </div>
  );
}

export default function Calendar() {
  const { activeWorkspace, lang = 'en' } = useStore();
  const t = getT(lang || 'en');
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [currentWeek, setCurrentWeek] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [viewMode, setViewMode] = useState('month');
  const [events, setEvents] = useState([]);
  const [members, setMembers] = useState([]);
  const [hiddenCreators, setHiddenCreators] = useState(new Set());
  const [showCreate, setShowCreate] = useState(false);
  const [showDetail, setShowDetail] = useState(null);
  const [form, setForm] = useState({ title: '', date: '', startTime: '09:00', endTime: '10:00', type: 'meeting', color: '#1976D2', description: '', location: '' });

  useEffect(() => { if (activeWorkspace) load(); }, [activeWorkspace]);

  const load = async () => {
    setLoading(true);
    try {
      const r = await task.list(activeWorkspace.id);
      const all = unwrapData(r);
      setTasks(Array.isArray(all) ? all.filter(t => t.due_date) : []);
    } catch {
      setTasks([
        { id: 1, title: 'Sprint review', status: 'in_progress', priority: 'high', due_date: new Date(Date.now() + 1*86400000).toISOString() },
        { id: 2, title: 'Design handoff', status: 'todo', priority: 'medium', due_date: new Date(Date.now() + 3*86400000).toISOString() },
        { id: 3, title: 'QA testing', status: 'todo', priority: 'high', due_date: new Date(Date.now() + 5*86400000).toISOString() },
        { id: 4, title: 'Deploy v2.0', status: 'todo', priority: 'urgent', due_date: new Date(Date.now() + 7*86400000).toISOString() },
        { id: 5, title: 'Code review', status: 'done', priority: 'medium', due_date: new Date(Date.now() - 1*86400000).toISOString() },
        { id: 6, title: 'Team standup', status: 'in_progress', priority: 'low', due_date: new Date().toISOString() },
      ]);
    }
    try {
      const er = await calendarEvents.list(activeWorkspace.id);
      const allE = unwrapData(er);
      setEvents(Array.isArray(allE) ? allE.map(fromApi) : []);
    } catch {
      setEvents([]);
    }
    try {
      const mr = await ws.members(activeWorkspace.id);
      const allM = unwrapData(mr);
      setMembers(Array.isArray(allM) ? allM : []);
    } catch {
      setMembers([]);
    }
    finally { setLoading(false); }
  };

  const toggleCreator = (userId) => {
    setHiddenCreators(prev => {
      const next = new Set(prev);
      if (next.has(userId)) next.delete(userId); else next.add(userId);
      return next;
    });
  };

  const creatorOf = (uid) => members.find(m => m.user?.id === uid)?.user;

  const statusColor = (s) => ({ todo: 'var(--text3)', in_progress: 'var(--brand)', review: '#f59e0b', done: '#10b981' }[s] || 'var(--text3)');

  const tasksForDay = (d) => tasks.filter(t => t.due_date && isSameDay(new Date(t.due_date), d));
  const visibleEvents = events.filter(e => !hiddenCreators.has(e.createdBy));
  const eventsForDay = (d) => visibleEvents.filter(e => e.date && isSameDay(new Date(e.date), d));

  const allItemsForDay = (d) => {
    const dayTasks = tasksForDay(d).map(t => ({ ...t, itemType: 'task' }));
    const dayEvents = eventsForDay(d).map(e => ({ ...e, itemType: 'event' }));
    return [...dayEvents, ...dayTasks].sort((a, b) => (a.startTime || '').localeCompare(b.startTime || ''));
  };

  const selectedItems = allItemsForDay(selectedDate);

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const days = eachDayOfInterval({ start: monthStart, end: monthEnd });
  const startPad = getDay(monthStart);

  const weekStart = startOfWeek(currentWeek);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  const stats = useMemo(() => {
    const today = new Date();
    const upcoming = tasks.filter(t => t.due_date && isAfter(new Date(t.due_date), today));
    const overdue = tasks.filter(t => t.due_date && isBefore(new Date(t.due_date), today) && t.status !== 'done');
    return { total: tasks.length, upcoming: upcoming.length, overdue: overdue.length, events: events.length };
  }, [tasks, events]);

  const openCreate = (date) => {
    const d = date || selectedDate;
    setForm({ title: '', date: format(d, 'yyyy-MM-dd'), startTime: '09:00', endTime: '10:00', type: 'meeting', color: '#1976D2', description: '', location: '' });
    setShowCreate(true);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.date) return;
    try {
      const r = await calendarEvents.create(activeWorkspace.id, toApi(form));
      const created = fromApi(unwrapData(r));
      setEvents(prev => [...prev, created]);
      setShowCreate(false);
      toast.success('Event created');
    } catch (err) {
      toast.error(err.friendlyMessage || 'Could not create event');
    }
  };

  const deleteEvent = async (id) => {
    try {
      await calendarEvents.delete(id);
      setEvents(prev => prev.filter(e => e.id !== id));
      setShowDetail(null);
      toast.success('Event deleted');
    } catch (err) {
      toast.error(err.friendlyMessage || 'Could not delete event');
    }
  };

  const EVENT_TYPES = [
    { value: 'meeting', label: 'Meeting', icon: <Video size={12} /> },
    { value: 'standup', label: 'Standup', icon: <Users size={12} /> },
    { value: 'deadline', label: 'Deadline', icon: <AlertTriangle size={12} /> },
    { value: 'reminder', label: 'Reminder', icon: <Clock size={12} /> },
  ];

  const VIEW_TABS = [
    { id: 'month', label: 'Month', icon: Grid },
    { id: 'week', label: 'Week', icon: Layers },
    { id: 'agenda', label: 'Agenda', icon: List },
  ];

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)' }}>{t('calendar.title', 'Calendar')}</h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>Task deadlines & scheduled events</p>
        </div>
        <Button variant="primary" leftIcon={<Plus size={14} />} onClick={() => openCreate()}>New Event</Button>
      </div>

      {/* Stats */}
      <div style={{ display: 'flex', gap: 10, overflowX: 'auto', paddingBottom: 4 }}>
        {[
          { label: 'Task Deadlines', value: stats.total, icon: <CalIcon size={12} />, color: 'var(--brand)' },
          { label: 'Upcoming', value: stats.upcoming, icon: <Clock size={12} />, color: '#10b981' },
          { label: 'Overdue', value: stats.overdue, icon: <AlertTriangle size={12} />, color: '#ef4444' },
          { label: 'Events', value: stats.events, icon: <Video size={12} />, color: '#8b5cf6' },
        ].map((s, i) => (
          <div key={i} style={{ ...miniCard, display: 'flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap', flex: '0 0 auto' }}>
            <span style={{ color: s.color }}>{s.icon}</span>
            <span style={{ fontSize: 11, color: 'var(--text3)' }}>{s.label}</span>
            <span style={{ fontSize: 14, fontWeight: 800, color: s.color }}>{s.value}</span>
          </div>
        ))}
      </div>

      {/* View Tabs */}
      <div style={{ display: 'flex', gap: 4 }}>
        {VIEW_TABS.map(tab => {
          const Icon = tab.icon;
          const active = viewMode === tab.id;
          return (
            <button key={tab.id} onClick={() => setViewMode(tab.id)}
              style={{
                display: 'flex', alignItems: 'center', gap: 6, padding: '8px 14px', borderRadius: 8,
                border: active ? '1px solid var(--brand)' : '1px solid var(--border)',
                background: active ? 'rgba(25,118,210,0.08)' : 'var(--bg2)',
                color: active ? 'var(--brand)' : 'var(--text3)',
                fontSize: 12, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap', transition: '0.2s',
              }}>
              <Icon size={14} /> {tab.label}
            </button>
          );
        })}
      </div>

      {/* Per-person calendar overlay toggles */}
      {members.length > 1 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)' }}>Show:</span>
          {members.map(m => {
            const u = m.user;
            if (!u) return null;
            const active = !hiddenCreators.has(u.id);
            return (
              <button key={m.id} onClick={() => toggleCreator(u.id)} title={memberName(u)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 6, padding: '3px 10px 3px 3px', borderRadius: 20,
                  border: active ? '1px solid rgba(25,118,210,0.3)' : '1px solid var(--border)',
                  background: active ? 'rgba(25,118,210,0.08)' : 'var(--bg3)',
                  color: active ? 'var(--brand)' : 'var(--text3)',
                  cursor: 'pointer', fontSize: 11, fontWeight: 600, opacity: active ? 1 : 0.55, transition: '0.15s',
                }}>
                <span style={{
                  width: 18, height: 18, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 9, fontWeight: 800, background: active ? 'var(--brand)' : 'var(--text3)', color: '#fff', flexShrink: 0,
                }}>{memberInitials(u)}</span>
                {memberName(u).split(' ')[0]}
              </button>
            );
          })}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-20"><LoadingSpinner size={28} /></div>
      ) : (
        <>
          {/* Month View */}
          {viewMode === 'month' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div style={{ ...cardBase, gridColumn: 'span 2' }}>
                <div className="flex items-center justify-between mb-4">
                  <button onClick={() => setCurrentMonth(subMonths(currentMonth, 1))} style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text3)', cursor: 'pointer', minHeight: 36, display: 'flex', alignItems: 'center' }}><ChevronLeft size={14} /></button>
                  <h2 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)', margin: 0 }}>{format(currentMonth, 'MMMM yyyy')}</h2>
                  <button onClick={() => setCurrentMonth(addMonths(currentMonth, 1))} style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text3)', cursor: 'pointer', minHeight: 36, display: 'flex', alignItems: 'center' }}><ChevronRight size={14} /></button>
                </div>
                <div className="grid grid-cols-7 gap-1">
                  {WEEKDAYS.map(d => (
                    <div key={d} style={{ textAlign: 'center', fontSize: 10, fontWeight: 700, color: 'var(--text3)', padding: '6px 0', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{d}</div>
                  ))}
                  {Array.from({ length: startPad }).map((_, i) => <div key={`pad-${i}`} />)}
                  {days.map(d => {
                    const dayTasks = tasksForDay(d);
                    const dayEvents = eventsForDay(d);
                    const total = dayTasks.length + dayEvents.length;
                    const isTodayDate = isToday(d);
                    const isSelected = isSameDay(d, selectedDate);
                    return (
                      <button key={d.toISOString()} onClick={() => setSelectedDate(d)}
                        style={{
                          background: isSelected ? 'var(--brand)' : isTodayDate ? 'rgba(25,118,210,0.08)' : 'transparent',
                          border: isSelected ? '1px solid var(--brand)' : '1px solid transparent',
                          borderRadius: 8, padding: '6px 4px', cursor: 'pointer', textAlign: 'center', transition: '0.15s', minHeight: 48,
                        }}>
                        <span style={{ fontSize: 12, fontWeight: isTodayDate ? 800 : 500, color: isSelected ? '#fff' : isTodayDate ? 'var(--brand)' : 'var(--text)' }}>{format(d, 'd')}</span>
                        {total > 0 && (
                          <div className="flex justify-center gap-0.5 mt-1">
                            {dayTasks.slice(0, 2).map((t, i) => (
                              <div key={`t${i}`} style={{ width: 4, height: 4, borderRadius: '50%', background: statusColor(t.status) }} />
                            ))}
                            {dayEvents.slice(0, 2).map((e, i) => (
                              <div key={`e${i}`} style={{ width: 4, height: 4, borderRadius: '50%', background: e.color || '#8b5cf6' }} />
                            ))}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Day Detail Sidebar */}
              <div style={cardBase}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                  <div>
                    <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: 0 }}>{format(selectedDate, 'EEEE, MMM d')}</h3>
                    <p style={{ fontSize: 11, color: 'var(--text3)', margin: '2px 0 0' }}>{selectedItems.length} item{selectedItems.length !== 1 ? 's' : ''}</p>
                  </div>
                  <button onClick={() => openCreate(selectedDate)} style={{ background: 'rgba(25,118,210,0.08)', border: '1px solid rgba(25,118,210,0.2)', borderRadius: 6, padding: '4px 8px', color: 'var(--brand)', cursor: 'pointer', fontSize: 11, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}>
                    <Plus size={11} /> Add
                  </button>
                </div>
                {selectedItems.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '32px 0', color: 'var(--text3)' }}>
                    <CalIcon size={24} style={{ opacity: 0.4, marginBottom: 6 }} />
                    <p style={{ fontSize: 12 }}>No items on this day</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {selectedItems.map((item, i) => (
                      <div key={item.id || i} onClick={() => item.itemType === 'event' && setShowDetail(item)}
                        style={{
                          padding: '10px 12px', background: 'var(--bg3)', borderRadius: 8,
                          borderLeft: `3px solid ${item.itemType === 'event' ? (item.color || '#8b5cf6') : statusColor(item.status)}`,
                          cursor: item.itemType === 'event' ? 'pointer' : 'default', transition: 'background 0.15s',
                        }}
                        onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg2)'; }}
                        onMouseLeave={e => { e.currentTarget.style.background = 'var(--bg3)'; }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          {item.itemType === 'event' ? <Video size={11} style={{ color: item.color || '#8b5cf6' }} /> : null}
                          <h4 style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', margin: 0, flex: 1 }}>{item.title}</h4>
                          {item.itemType === 'event' && creatorOf(item.createdBy) && (
                            <span title={memberName(creatorOf(item.createdBy))} style={{
                              width: 16, height: 16, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                              fontSize: 8, fontWeight: 800, background: 'var(--brand)', color: '#fff', flexShrink: 0,
                            }}>{memberInitials(creatorOf(item.createdBy))}</span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 mt-1" style={{ fontSize: 11, color: 'var(--text3)' }}>
                          {item.startTime && <span className="flex items-center gap-1"><Clock size={9} /> {item.startTime}{item.endTime ? ` - ${item.endTime}` : ''}</span>}
                          {item.due_date && <span className="flex items-center gap-1"><Clock size={9} /> {format(new Date(item.due_date), 'h:mm a')}</span>}
                          {item.itemType === 'task' && <span style={{ color: statusColor(item.status), fontWeight: 600 }}>{item.status?.replace('_', ' ')}</span>}
                          {item.itemType === 'event' && <Badge variant="info" style={{ fontSize: 9 }}>{item.type}</Badge>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Week View */}
          {viewMode === 'week' && (
            <div style={cardBase}>
              <div className="flex items-center justify-between mb-4">
                <button onClick={() => setCurrentWeek(subWeeks(currentWeek, 1))} style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text3)', cursor: 'pointer', display: 'flex', alignItems: 'center' }}><ChevronLeft size={14} /></button>
                <h2 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: 0 }}>
                  {format(weekDays[0], 'MMM d')} - {format(weekDays[6], 'MMM d, yyyy')}
                </h2>
                <button onClick={() => setCurrentWeek(addWeeks(currentWeek, 1))} style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text3)', cursor: 'pointer', display: 'flex', alignItems: 'center' }}><ChevronRight size={14} /></button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '50px repeat(7, minmax(80px, 1fr))', gap: 1, overflowX: 'auto' }}>
                {/* Header */}
                <div />
                {weekDays.map(d => (
                  <div key={d.toISOString()} style={{
                    textAlign: 'center', padding: '8px 4px',
                    background: isToday(d) ? 'rgba(25,118,210,0.08)' : 'var(--bg3)',
                    borderRadius: 6, border: isToday(d) ? '1px solid rgba(25,118,210,0.2)' : '1px solid transparent',
                  }}>
                    <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase' }}>{format(d, 'EEE')}</div>
                    <div style={{ fontSize: 16, fontWeight: 800, color: isToday(d) ? 'var(--brand)' : 'var(--text)' }}>{format(d, 'd')}</div>
                  </div>
                ))}
                {/* Time slots */}
                {HOURS.map(hour => (
                  <div key={hour} style={{ display: 'contents' }}>
                    <div style={{ fontSize: 10, color: 'var(--text3)', textAlign: 'right', paddingRight: 8, paddingTop: 2 }}>{hour}:00</div>
                    {weekDays.map(d => {
                      const dayItems = allItemsForDay(d).filter(item => {
                        const time = item.startTime || '';
                        const h = parseInt(time.split(':')[0]);
                        return h === hour;
                      });
                      return (
                        <div key={d.toISOString()} onClick={() => { setSelectedDate(d); openCreate(d); }}
                          style={{
                            minHeight: 36, borderTop: '1px solid var(--border)', cursor: 'pointer',
                            padding: '2px 3px', position: 'relative', transition: 'background 0.15s',
                          }}
                          onMouseEnter={e => { e.currentTarget.style.background = 'rgba(25,118,210,0.04)'; }}
                          onMouseLeave={e => { e.currentTarget.style.background = ''; }}>
                          {dayItems.map((item, i) => (
                            <div key={i} onClick={e => { e.stopPropagation(); if (item.itemType === 'event') setShowDetail(item); }}
                              style={{
                                fontSize: 10, fontWeight: 600, padding: '2px 4px', borderRadius: 4, marginBottom: 1,
                                background: item.itemType === 'event' ? `${item.color || '#8b5cf6'}20` : 'rgba(25,118,210,0.08)',
                                color: item.itemType === 'event' ? (item.color || '#8b5cf6') : 'var(--brand)',
                                whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                              }}>
                              {item.title}
                            </div>
                          ))}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Agenda View */}
          {viewMode === 'agenda' && (() => {
            const next14 = Array.from({ length: 14 }, (_, i) => addDays(new Date(), i));
            const daysWithItems = next14.filter(d => allItemsForDay(d).length > 0);
            return daysWithItems.length === 0 ? (
              <EmptyState icon={<CalIcon size={24} />} title="No upcoming items" description="Your next 2 weeks are clear." actionLabel="Add Event" onAction={() => openCreate()} />
            ) : (
              <div className="space-y-4">
                {daysWithItems.map(d => (
                  <HoverCard key={d.toISOString()}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                      <div style={{ width: 42, height: 42, borderRadius: 10, background: isToday(d) ? 'rgba(25,118,210,0.08)' : 'var(--bg3)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flexShrink: 0, border: isToday(d) ? '1px solid rgba(25,118,210,0.2)' : '1px solid var(--border)' }}>
                        <span style={{ fontSize: 9, fontWeight: 700, color: isToday(d) ? 'var(--brand)' : 'var(--text3)', textTransform: 'uppercase' }}>{format(d, 'EEE')}</span>
                        <span style={{ fontSize: 16, fontWeight: 800, color: isToday(d) ? 'var(--brand)' : 'var(--text)', lineHeight: 1 }}>{format(d, 'd')}</span>
                      </div>
                      <div>
                        <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{isToday(d) ? 'Today' : format(d, 'EEEE, MMM d')}</span>
                        <span style={{ fontSize: 11, color: 'var(--text3)', marginLeft: 8 }}>{allItemsForDay(d).length} item{allItemsForDay(d).length !== 1 ? 's' : ''}</span>
                      </div>
                    </div>
                    <div className="space-y-2">
                      {allItemsForDay(d).map((item, i) => (
                        <div key={item.id || i} onClick={() => item.itemType === 'event' && setShowDetail(item)}
                          style={{
                            padding: '8px 12px', background: 'var(--bg3)', borderRadius: 8,
                            borderLeft: `3px solid ${item.itemType === 'event' ? (item.color || '#8b5cf6') : statusColor(item.status)}`,
                            display: 'flex', alignItems: 'center', gap: 10, cursor: item.itemType === 'event' ? 'pointer' : 'default',
                          }}>
                          <div style={{ flex: 1 }}>
                            <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{item.title}</span>
                            <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 2 }}>
                              {item.startTime && <span><Clock size={9} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 3 }} />{item.startTime}{item.endTime ? ` - ${item.endTime}` : ''}</span>}
                              {item.location && <span style={{ marginLeft: 8 }}><MapPin size={9} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 3 }} />{item.location}</span>}
                            </div>
                          </div>
                          <Badge variant={item.itemType === 'event' ? 'info' : item.status === 'done' ? 'success' : 'ghost'}>{item.itemType === 'event' ? item.type : item.status?.replace('_', ' ')}</Badge>
                        </div>
                      ))}
                    </div>
                  </HoverCard>
                ))}
              </div>
            );
          })()}
        </>
      )}

      {/* Create Event Modal */}
      <Modal isOpen={showCreate} onClose={() => setShowCreate(false)} title="New Event"
        footer={<div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}><Button variant="ghost" onClick={() => setShowCreate(false)}>Cancel</Button><Button variant="primary" onClick={handleCreate}>Create Event</Button></div>}>
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label style={labelStyle}>Title *</label>
            <input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="e.g. Team Standup" required autoFocus style={inputStyle} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label style={labelStyle}>Date</label>
              <input type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>Start Time</label>
              <input type="time" value={form.startTime} onChange={e => setForm({ ...form, startTime: e.target.value })} style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>End Time</label>
              <input type="time" value={form.endTime} onChange={e => setForm({ ...form, endTime: e.target.value })} style={inputStyle} />
            </div>
          </div>
          <div>
            <label style={labelStyle}>Type</label>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {EVENT_TYPES.map(et => (
                <button key={et.value} type="button" onClick={() => setForm({ ...form, type: et.value })}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 6, padding: '6px 12px', borderRadius: 6,
                    border: form.type === et.value ? '1.5px solid var(--brand)' : '1px solid var(--border)',
                    background: form.type === et.value ? 'rgba(25,118,210,0.08)' : 'var(--bg3)',
                    color: form.type === et.value ? 'var(--brand)' : 'var(--text3)',
                    fontSize: 12, fontWeight: 600, cursor: 'pointer', transition: '0.15s',
                  }}>
                  {et.icon} {et.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label style={labelStyle}>Color</label>
            <div style={{ display: 'flex', gap: 6 }}>
              {EVENT_COLORS.map(c => (
                <button key={c} type="button" onClick={() => setForm({ ...form, color: c })}
                  style={{ width: 24, height: 24, borderRadius: '50%', background: c, border: form.color === c ? '2px solid var(--text)' : '2px solid transparent', cursor: 'pointer', transition: '0.15s' }} />
              ))}
            </div>
          </div>
          <div>
            <label style={labelStyle}>Location</label>
            <input value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} placeholder="e.g. Zoom, Room A" style={inputStyle} />
          </div>
          <div>
            <label style={labelStyle}>Description</label>
            <textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} rows={2} style={{ ...inputStyle, resize: 'vertical' }} />
          </div>
        </form>
      </Modal>

      {/* Event Detail Modal */}
      <Modal isOpen={!!showDetail} onClose={() => setShowDetail(null)} title={showDetail?.title || 'Event'}
        footer={<div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}><Button variant="danger" onClick={() => deleteEvent(showDetail?.id)}>Delete</Button><Button variant="ghost" onClick={() => setShowDetail(null)}>Close</Button></div>}>
        {showDetail && (
          <div className="space-y-3">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ width: 10, height: 10, borderRadius: '50%', background: showDetail.color || '#8b5cf6' }} />
              <Badge variant="info">{showDetail.type}</Badge>
            </div>
            {showDetail.date && <p style={{ fontSize: 13, color: 'var(--text)' }}><CalIcon size={12} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 6 }} />{format(new Date(showDetail.date), 'EEEE, MMMM d, yyyy')}</p>}
            {showDetail.startTime && <p style={{ fontSize: 13, color: 'var(--text)' }}><Clock size={12} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 6 }} />{showDetail.startTime}{showDetail.endTime ? ` - ${showDetail.endTime}` : ''}</p>}
            {showDetail.location && <p style={{ fontSize: 13, color: 'var(--text)' }}><MapPin size={12} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 6 }} />{showDetail.location}</p>}
            {creatorOf(showDetail.createdBy) && <p style={{ fontSize: 13, color: 'var(--text)' }}><Users size={12} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 6 }} />Created by {memberName(creatorOf(showDetail.createdBy))}</p>}
            {showDetail.description && <p style={{ fontSize: 13, color: 'var(--text3)', lineHeight: 1.6, marginTop: 8 }}>{showDetail.description}</p>}
          </div>
        )}
      </Modal>
    </div>
  );
}
