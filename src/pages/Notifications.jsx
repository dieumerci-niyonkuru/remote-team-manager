import { useState, useEffect, useMemo } from 'react';
import * as tokens from '../styles/tokens';
import { useStore } from '../store';
import { notifications, unwrapData } from '../services/api';
import toast from 'react-hot-toast';
import { getT } from '../i18n';
import { format, isToday, isYesterday, isThisWeek } from 'date-fns';
import {
  Bell, CheckCheck, Trash2, CheckSquare, MessageSquare, Users, Mail,
  GitBranch, AlertTriangle, Clock, Filter, Search, RefreshCw, Zap
} from 'lucide-react';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { EmptyState } from '../components/common/EmptyState';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';

const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: tokens.radius.lg, padding: 'clamp(16px,2vw,20px)' };
const miniCard = { padding: '10px 14px', background: 'var(--bg3)', borderRadius: tokens.radius.md, border: '1px solid var(--border)' };

const NOTIF_CONFIG = {
  task_assigned: { icon: <CheckSquare size={14} />, color: 'var(--brand)', label: 'Task' },
  task_completed: { icon: <CheckSquare size={14} />, color: '#10b981', label: 'Task' },
  task_updated: { icon: <CheckSquare size={14} />, color: '#f59e0b', label: 'Task' },
  comment: { icon: <MessageSquare size={14} />, color: '#8b5cf6', label: 'Comment' },
  mention: { icon: <MessageSquare size={14} />, color: '#ec4899', label: 'Mention' },
  invitation: { icon: <Mail size={14} />, color: 'var(--brand)', label: 'Invite' },
  project_update: { icon: <GitBranch size={14} />, color: '#f59e0b', label: 'Project' },
  message: { icon: <MessageSquare size={14} />, color: '#2196F3', label: 'Message' },
  member_joined: { icon: <Users size={14} />, color: '#10b981', label: 'Team' },
  deadline: { icon: <AlertTriangle size={14} />, color: '#ef4444', label: 'Deadline' },
};

function getConfig(type) {
  return NOTIF_CONFIG[type] || { icon: <Bell size={14} />, color: 'var(--text3)', label: 'Other' };
}

function groupByDate(items) {
  const groups = {};
  items.forEach(n => {
    const date = n.created_at;
    if (!date) { (groups['Other'] = groups['Other'] || []).push(n); return; }
    const d = new Date(date);
    let label;
    if (isToday(d)) label = 'Today';
    else if (isYesterday(d)) label = 'Yesterday';
    else if (isThisWeek(d)) label = 'This Week';
    else label = format(d, 'MMMM d, yyyy');
    (groups[label] = groups[label] || []).push(n);
  });
  return groups;
}

const FILTER_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'unread', label: 'Unread' },
  { value: 'task', label: 'Tasks' },
  { value: 'comment', label: 'Comments' },
  { value: 'mention', label: 'Mentions' },
  { value: 'message', label: 'Messages' },
];

export default function Notifications() {
  const { lang = 'en' } = useStore();
  const t = getT(lang || 'en');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');

  useEffect(() => { load(); }, []);

  const load = async () => {
    setLoading(true);
    try { const r = await notifications.list(); setItems(unwrapData(r)); }
    catch {
      setItems([
        { id: 1, type: 'task_assigned', title: 'New task assigned', message: 'You have been assigned "Dashboard redesign"', is_read: false, created_at: new Date(Date.now() - 1800000).toISOString() },
        { id: 2, type: 'comment', title: 'New comment', message: 'Sarah commented on "API documentation"', is_read: false, created_at: new Date(Date.now() - 3600000).toISOString() },
        { id: 3, type: 'mention', title: 'You were mentioned', message: 'James mentioned you in #engineering', is_read: false, created_at: new Date(Date.now() - 7200000).toISOString() },
        { id: 4, type: 'task_completed', title: 'Task completed', message: '"Setup CI/CD" was marked as done', is_read: true, created_at: new Date(Date.now() - 14400000).toISOString() },
        { id: 5, type: 'deadline', title: 'Deadline approaching', message: '"Security audit" is due tomorrow', is_read: false, created_at: new Date(Date.now() - 28800000).toISOString() },
        { id: 6, type: 'member_joined', title: 'New team member', message: 'Alex Kim joined the workspace', is_read: true, created_at: new Date(Date.now() - 86400000).toISOString() },
        { id: 7, type: 'project_update', title: 'Project updated', message: '"Platform" project status changed to Active', is_read: true, created_at: new Date(Date.now() - 86400000*2).toISOString() },
      ]);
    }
    finally { setLoading(false); }
  };

  const markRead = async (id) => {
    setItems(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
    try { await notifications.markRead(id); } catch {}
  };

  const markAllRead = async () => {
    setItems(prev => prev.map(n => ({ ...n, is_read: true })));
    toast.success('All marked as read');
    try { await notifications.markAllRead(); } catch {}
  };

  const remove = async (id) => {
    setItems(prev => prev.filter(n => n.id !== id));
    toast.success('Deleted');
    try { await notifications.delete(id); } catch {}
  };

  const unreadCount = items.filter(n => !n.is_read).length;

  const filtered = useMemo(() => {
    let list = items;
    if (filter === 'unread') list = list.filter(n => !n.is_read);
    else if (filter !== 'all') list = list.filter(n => (n.type || '').includes(filter));
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(n => (n.message || n.title || '').toLowerCase().includes(q));
    }
    return list;
  }, [items, filter, search]);

  const grouped = useMemo(() => groupByDate(filtered), [filtered]);

  const stats = useMemo(() => ({
    total: items.length,
    unread: unreadCount,
    tasks: items.filter(n => (n.type || '').includes('task')).length,
    messages: items.filter(n => n.type === 'message' || n.type === 'comment').length,
  }), [items, unreadCount]);

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)' }}>{t('notifications.title', 'Notifications')}</h1>
            {unreadCount > 0 && <Badge variant="primary">{unreadCount} new</Badge>}
          </div>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>Stay up to date with your team</p>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" leftIcon={<RefreshCw size={12} />} onClick={load}>Refresh</Button>
          {unreadCount > 0 && <Button variant="primary" size="sm" leftIcon={<CheckCheck size={12} />} onClick={markAllRead}>Mark All Read</Button>}
        </div>
      </div>

      {/* Stats */}
      <div style={{ display: 'flex', gap: 10, overflowX: 'auto', paddingBottom: 4 }}>
        {[
          { label: 'Total', value: stats.total, icon: <Bell size={12} />, color: 'var(--brand)' },
          { label: 'Unread', value: stats.unread, icon: <Zap size={12} />, color: '#ef4444' },
          { label: 'Tasks', value: stats.tasks, icon: <CheckSquare size={12} />, color: '#f59e0b' },
          { label: 'Messages', value: stats.messages, icon: <MessageSquare size={12} />, color: '#8b5cf6' },
        ].map((s, i) => (
          <div key={i} style={{ ...miniCard, display: 'flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap', flex: '0 0 auto' }}>
            <span style={{ color: s.color }}>{s.icon}</span>
            <span style={{ fontSize: 11, color: 'var(--text3)' }}>{s.label}</span>
            <span style={{ fontSize: 14, fontWeight: 800, color: s.color }}>{s.value}</span>
          </div>
        ))}
      </div>

      {/* Search + Filters */}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', flex: '1 1 200px', maxWidth: 280 }}>
          <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search notifications..."
            style={{ width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px 8px 30px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
        </div>
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
          {FILTER_OPTIONS.map(opt => (
            <button key={opt.value} onClick={() => setFilter(opt.value)}
              style={{
                padding: '6px 12px', borderRadius: 6,
                border: filter === opt.value ? '1px solid var(--brand)' : '1px solid var(--border)',
                background: filter === opt.value ? 'rgba(25,118,210,0.08)' : 'var(--bg2)',
                color: filter === opt.value ? 'var(--brand)' : 'var(--text3)',
                fontSize: 11, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap', transition: '0.15s',
              }}>
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20"><LoadingSpinner size={28} /></div>
      ) : filtered.length === 0 ? (
        <EmptyState icon={<Bell size={24} />} title={search || filter !== 'all' ? 'No matching notifications' : 'No notifications'} description={search || filter !== 'all' ? 'Try adjusting your filter.' : 'You\'re all caught up!'} />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {Object.entries(grouped).map(([dateLabel, group]) => (
            <div key={dateLabel}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--brand)', whiteSpace: 'nowrap' }}>{dateLabel}</span>
                <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
                <span style={{ fontSize: 10, color: 'var(--text3)', background: 'var(--bg3)', padding: '2px 8px', borderRadius: 10 }}>{group.length}</span>
              </div>
              <div className="space-y-2">
                {group.map((n, i) => {
                  const config = getConfig(n.type);
                  return (
                    <div key={n.id || i}
                      style={{
                        ...cardBase, padding: '12px 16px', display: 'flex', alignItems: 'flex-start', gap: 12,
                        opacity: n.is_read ? 0.65 : 1, cursor: 'pointer',
                        borderLeft: n.is_read ? '3px solid transparent' : `3px solid ${config.color}`,
                        transition: 'opacity 0.2s, border-color 0.2s, box-shadow 0.2s, transform 0.2s',
                      }}
                      onClick={() => !n.is_read && markRead(n.id)}
                      onMouseEnter={e => { e.currentTarget.style.borderColor = config.color; e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.boxShadow = '0 4px 16px -4px rgba(0,0,0,0.15)'; }}
                      onMouseLeave={e => { e.currentTarget.style.borderColor = n.is_read ? 'var(--border)' : config.color; e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = ''; }}>
                      <div style={{ width: 34, height: 34, borderRadius: 8, background: `${config.color}12`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: config.color, flexShrink: 0 }}>
                        {config.icon}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p style={{ fontSize: 13, fontWeight: n.is_read ? 500 : 700, color: 'var(--text)', margin: 0, lineHeight: 1.4 }}>
                          {n.message || n.title || 'Notification'}
                        </p>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, padding: '1px 6px', borderRadius: 10, fontSize: 9, fontWeight: 600, color: config.color, background: `${config.color}12` }}>
                            {config.label}
                          </span>
                          {n.created_at && (
                            <span style={{ fontSize: 10, color: 'var(--text3)' }}>
                              <Clock size={9} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 2 }} />
                              {format(new Date(n.created_at), 'h:mm a')}
                            </span>
                          )}
                        </div>
                      </div>
                      {!n.is_read && <div style={{ width: 8, height: 8, borderRadius: '50%', background: config.color, flexShrink: 0, marginTop: 5 }} />}
                      <button onClick={(e) => { e.stopPropagation(); remove(n.id); }}
                        style={{ background: 'transparent', border: 'none', color: 'var(--text3)', cursor: 'pointer', padding: 4, flexShrink: 0, borderRadius: 4, transition: 'color 0.15s' }}
                        onMouseEnter={e => { e.currentTarget.style.color = '#ef4444'; }}
                        onMouseLeave={e => { e.currentTarget.style.color = 'var(--text3)'; }}>
                        <Trash2 size={13} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
