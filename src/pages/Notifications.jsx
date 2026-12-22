import { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { format, formatDistanceToNow, isToday, isYesterday, isThisWeek } from 'date-fns';
import { Bell, CheckCheck, Trash2, Search, RefreshCw, ChevronRight } from 'lucide-react';
import { useStore } from '../store';
import { notifications, unwrapData } from '../services/api';
import useWebSocket from '../hooks/useWebSocket';
import { getT } from '../i18n';
import Avatar from '../components/common/Avatar';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { Button } from '../components/common/Button';
import {
  kindOf, notificationHref, notificationText, announceNotificationsChanged, NOTIFICATIONS_CHANGED,
} from '../utils/notifications';

// Real notifications from the server. Clicking one marks it read and opens
// the place where it happened (the task, the time off request, the chat…).
// New ones arrive live.

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'unread', label: 'Unread' },
  { key: 'task', label: 'Tasks', match: ['task', 'comment'] },
  { key: 'time_off', label: 'Time off', match: ['time_off'] },
  { key: 'time', label: 'Time tracking', match: ['time'] },
  { key: 'game', label: 'Game Room', match: ['game'] },
  { key: 'hiring', label: 'Hiring', match: ['hiring'] },
  { key: 'poll', label: 'Polls', match: ['poll'] },
  { key: 'survey', label: 'Surveys', match: ['survey'] },
  { key: 'chat', label: 'Mentions & messages', match: ['mention', 'message', 'reaction'] },
  { key: 'team', label: 'Team', match: ['invite', 'project', 'system'] },
];

function dayLabel(iso) {
  const d = new Date(iso);
  if (isToday(d)) return 'Today';
  if (isYesterday(d)) return 'Yesterday';
  if (isThisWeek(d)) return 'Earlier this week';
  return format(d, 'MMMM d, yyyy');
}

const card = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12 };

export default function Notifications() {
  const { user, lang = 'en' } = useStore();
  const t = getT(lang || 'en');
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    try {
      const d = unwrapData(await notifications.list());
      setItems(Array.isArray(d) ? d : []);
      setLoadError(false);
    } catch {
      if (!quiet) setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // New notifications arrive live; reload so they come with names and pictures.
  useWebSocket(user ? '/ws/notifications/' : null, {
    enabled: !!user,
    onMessage: (data) => {
      if (data?.type === 'send_notification' || data?.type === 'notification_message') load(true);
    },
  });
  useEffect(() => {
    const onChange = () => load(true);
    window.addEventListener(NOTIFICATIONS_CHANGED, onChange);
    window.addEventListener('focus', onChange);
    return () => { window.removeEventListener(NOTIFICATIONS_CHANGED, onChange); window.removeEventListener('focus', onChange); };
  }, [load]);

  const markRead = async (id) => {
    setItems(prev => prev.map(n => (n.id === id ? { ...n, unread: false } : n)));
    try { await notifications.markRead(id); } catch { /* shown as read anyway; next load corrects it */ }
    announceNotificationsChanged();
  };

  const open = (n) => {
    if (n.unread) markRead(n.id);
    const href = notificationHref(n);
    if (href) navigate(href);
  };

  const markAllRead = async () => {
    setItems(prev => prev.map(n => ({ ...n, unread: false })));
    try {
      await notifications.markAllRead();
      toast.success('All caught up');
    } catch {
      toast.error("Couldn't mark them as read. Try again.");
      load(true);
    }
    announceNotificationsChanged();
  };

  const remove = async (id) => {
    const before = items;
    setItems(prev => prev.filter(n => n.id !== id));
    try {
      await notifications.delete(id);
    } catch {
      setItems(before);
      toast.error("Couldn't remove it. Try again.");
    }
    announceNotificationsChanged();
  };

  const unreadCount = items.filter(n => n.unread).length;

  const filtered = useMemo(() => {
    let list = items;
    const f = FILTERS.find(x => x.key === filter);
    if (filter === 'unread') list = list.filter(n => n.unread);
    else if (f?.match) list = list.filter(n => f.match.includes(n.category));
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(n => `${notificationText(n)} ${n.description || ''}`.toLowerCase().includes(q));
    }
    return list;
  }, [items, filter, search]);

  const grouped = useMemo(() => {
    const groups = [];
    filtered.forEach(n => {
      const label = n.timestamp ? dayLabel(n.timestamp) : 'Earlier';
      const g = groups.find(x => x.label === label);
      if (g) g.items.push(n); else groups.push({ label, items: [n] });
    });
    return groups;
  }, [filtered]);

  const countFor = (f) => (f.key === 'all' ? items.length
    : f.key === 'unread' ? unreadCount
      : items.filter(n => f.match.includes(n.category)).length);

  return (
    <div className="p-4 md:p-6" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ maxWidth: 860, margin: '0 auto' }} className="space-y-5">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
              <Bell size={21} style={{ color: 'var(--brand)' }} /> {t('notifications.title', 'Notifications')}
              {unreadCount > 0 && (
                <span style={{ fontSize: 11, fontWeight: 800, padding: '2px 9px', borderRadius: 20, background: 'var(--brand)', color: '#fff' }}>{unreadCount} new</span>
              )}
            </h1>
            <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>What your team did that involves you. Click one to open it.</p>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <Button variant="ghost" size="sm" leftIcon={<RefreshCw size={13} />} onClick={() => load()}>Refresh</Button>
            {unreadCount > 0 && <Button variant="primary" size="sm" leftIcon={<CheckCheck size={13} />} onClick={markAllRead}>Mark all as read</Button>}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
            {FILTERS.map(f => {
              const on = filter === f.key;
              const n = countFor(f);
              return (
                <button key={f.key} onClick={() => setFilter(f.key)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 6, padding: '6px 12px', borderRadius: 8, fontSize: 12, fontWeight: 700,
                    cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
                    border: `1px solid ${on ? 'var(--brand)' : 'var(--border)'}`,
                    background: on ? 'rgba(25,118,210,0.08)' : 'var(--bg2)', color: on ? 'var(--brand)' : 'var(--text3)',
                  }}>
                  {f.label}
                  {n > 0 && <span style={{ fontSize: 10, color: on ? 'var(--brand)' : 'var(--text3)', opacity: 0.85 }}>{n}</span>}
                </button>
              );
            })}
          </div>
          <div style={{ flex: '1 1 200px', maxWidth: 280, marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8, background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '0 12px' }}>
            <Search size={14} style={{ color: 'var(--text3)' }} />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search notifications…" aria-label="Search notifications"
              style={{ flex: 1, background: 'transparent', border: 'none', padding: '8px 0', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit' }} />
          </div>
        </div>

        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}><LoadingSpinner size={28} /></div>
        ) : loadError ? (
          <div style={{ ...card, padding: 36, textAlign: 'center' }}>
            <p style={{ color: 'var(--text2)', fontSize: 13, margin: '0 0 12px' }}>Couldn't load your notifications.</p>
            <Button variant="primary" size="sm" onClick={() => load()}>Try again</Button>
          </div>
        ) : filtered.length === 0 ? (
          <div style={{ ...card, padding: 48, textAlign: 'center' }}>
            <div style={{ width: 52, height: 52, borderRadius: 14, background: 'rgba(25,118,210,0.1)', color: 'var(--brand)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px' }}>
              <Bell size={24} />
            </div>
            <p style={{ fontSize: 15, fontWeight: 800, color: 'var(--text)', margin: 0 }}>
              {items.length === 0 ? 'No notifications yet' : filter === 'unread' ? "You're all caught up" : 'Nothing matches'}
            </p>
            <p style={{ fontSize: 12, color: 'var(--text3)', margin: '6px 0 0' }}>
              {items.length === 0
                ? "You'll hear here when someone gives you a task, comments on your work, mentions you or answers a time off request."
                : 'Try another filter or search.'}
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {grouped.map(group => (
              <section key={group.label}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                  <span style={{ fontSize: 12, fontWeight: 800, color: 'var(--brand)', whiteSpace: 'nowrap' }}>{group.label}</span>
                  <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
                </div>
                <div style={{ ...card, overflow: 'hidden' }}>
                  {group.items.map((n, i) => {
                    const kind = kindOf(n.category);
                    const href = notificationHref(n);
                    return (
                      <div key={n.id} role="button" tabIndex={0} data-notification-id={n.id}
                        onClick={() => open(n)}
                        onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(n); } }}
                        title={href ? 'Open' : undefined}
                        style={{
                          display: 'flex', alignItems: 'flex-start', gap: 12, padding: '14px 16px', cursor: 'pointer',
                          borderTop: i ? '1px solid var(--border)' : 'none',
                          background: n.unread ? 'rgba(25,118,210,0.05)' : 'transparent', transition: 'background 0.15s',
                        }}
                        onMouseEnter={e => { e.currentTarget.style.background = 'rgba(25,118,210,0.09)'; }}
                        onMouseLeave={e => { e.currentTarget.style.background = n.unread ? 'rgba(25,118,210,0.05)' : 'transparent'; }}>
                        <div style={{ position: 'relative', flexShrink: 0 }}>
                          {n.actor_name
                            ? <Avatar user={{ full_name: n.actor_name, avatar_url: n.actor_avatar_url }} size={38} />
                            : (
                              <div style={{ width: 38, height: 38, borderRadius: 8, background: 'rgba(25,118,210,0.1)', color: 'var(--brand)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                <kind.Icon size={17} />
                              </div>
                            )}
                          {n.actor_name && (
                            <span style={{ position: 'absolute', right: -4, bottom: -4, width: 18, height: 18, borderRadius: 6, background: 'var(--brand)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid var(--bg2)' }}>
                              <kind.Icon size={10} />
                            </span>
                          )}
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <p style={{ fontSize: 13, fontWeight: n.unread ? 700 : 500, color: 'var(--text)', margin: 0, lineHeight: 1.45 }}>{notificationText(n)}</p>
                          {n.description && <p style={{ fontSize: 12, color: 'var(--text3)', margin: '3px 0 0', lineHeight: 1.45 }}>{n.description}</p>}
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6, fontSize: 11, color: 'var(--text3)' }}>
                            <span style={{ fontWeight: 700, color: 'var(--brand)' }}>{kind.label}</span>
                            {n.timestamp && <span title={format(new Date(n.timestamp), 'PPpp')}>{formatDistanceToNow(new Date(n.timestamp), { addSuffix: true })}</span>}
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                          {n.unread && <span aria-label="Unread" style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--brand)' }} />}
                          <button aria-label="Remove notification" title="Remove"
                            onClick={(e) => { e.stopPropagation(); remove(n.id); }}
                            style={{ background: 'transparent', border: 'none', color: 'var(--text3)', cursor: 'pointer', padding: 6, borderRadius: 6, display: 'flex' }}
                            onMouseEnter={e => { e.currentTarget.style.color = 'var(--brand)'; }}
                            onMouseLeave={e => { e.currentTarget.style.color = 'var(--text3)'; }}>
                            <Trash2 size={14} />
                          </button>
                          {href && <ChevronRight size={16} style={{ color: 'var(--text3)' }} />}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
