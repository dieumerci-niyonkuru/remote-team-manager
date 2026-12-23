import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Bell, BellOff, CheckCheck, PhoneCall, X } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import toast from 'react-hot-toast';
import * as tokens from '../../styles/tokens';
import api from '../../services/api';
import { useStore } from '../../store';
import { usePresenceStore } from '../../store/presenceStore';
import { whenText } from '../../utils/status';
import { Link, useNavigate } from 'react-router-dom';
import useWebSocket from '../../hooks/useWebSocket';
import Avatar from '../common/Avatar';
import { kindOf, notificationHref, notificationText, announceNotificationsChanged, NOTIFICATIONS_CHANGED } from '../../utils/notifications';

// Toasts render in <Toaster>, outside the router, so they can't call
// useNavigate themselves: the bell (inside the router) passes it in.
function IncomingCallToast({ t, callerName, roomId, onDismiss, navigate }) {
  return (
    <div role="alertdialog" aria-label={`${callerName || 'Someone'} is calling you`} data-incoming-call={roomId} style={{
      display: 'flex', alignItems: 'center', gap: 12, background: 'var(--bg2)', border: '1px solid var(--border)',
      borderLeft: '4px solid var(--brand)', borderRadius: 10, padding: '12px 14px', minWidth: 300, maxWidth: 'calc(100vw - 32px)',
      boxShadow: '0 10px 30px -10px rgba(13,71,161,0.35)', opacity: t.visible ? 1 : 0, transition: 'opacity 0.15s',
    }}>
      <div style={{ width: 36, height: 36, borderRadius: '50%', background: 'rgba(25,118,210,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        <PhoneCall size={16} style={{ color: 'var(--brand)' }} />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{callerName || 'Someone'} is calling you</div>
        <div style={{ fontSize: 11.5, color: 'var(--text3)' }}>Incoming call</div>
      </div>
      <button type="button" onClick={() => { onDismiss(); navigate(`/call/${roomId}`); }} data-incoming-join
        style={{ background: 'var(--brand)', color: '#fff', border: 'none', borderRadius: 6, padding: '6px 12px', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap' }}>
        Join
      </button>
      <button type="button" onClick={onDismiss} aria-label="Dismiss" title="Dismiss" style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer', padding: 4, display: 'flex' }}>
        <X size={14} />
      </button>
    </div>
  );
}

// Pops up when a notification arrives; clicking it opens where it happened.
function LiveNotificationToast({ t, notification, onDismiss, navigate }) {
  const kind = kindOf(notification.category);
  const href = notificationHref(notification);
  const openIt = async () => {
    onDismiss();
    try { await api.post(`/notifications/${notification.id}/mark_read/`); } catch { /* opened anyway */ }
    announceNotificationsChanged();
    if (href) navigate(href);
  };
  return (
    <div role="button" tabIndex={0} onClick={openIt} onKeyDown={e => { if (e.key === 'Enter') openIt(); }}
      style={{
        display: 'flex', alignItems: 'flex-start', gap: 12, background: 'var(--bg2)', border: '1px solid var(--border)',
        borderLeft: '4px solid var(--brand)', borderRadius: 10, padding: '12px 14px', width: 340, maxWidth: 'calc(100vw - 32px)',
        boxShadow: '0 10px 30px -10px rgba(13,71,161,0.35)', cursor: 'pointer',
        opacity: t.visible ? 1 : 0, transition: 'opacity 0.15s',
      }}>
      {notification.actor_name
        ? <Avatar user={{ full_name: notification.actor_name }} size={34} />
        : <div style={{ width: 34, height: 34, borderRadius: 8, background: 'rgba(25,118,210,0.1)', color: 'var(--brand)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><kind.Icon size={16} /></div>}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', lineHeight: 1.4 }}>{notificationText(notification)}</div>
        {notification.description && <div style={{ fontSize: 12, color: 'var(--text3)', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{notification.description}</div>}
        <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--brand)', marginTop: 4 }}>{href ? `${kind.label} · Click to open` : kind.label}</div>
      </div>
      <button aria-label="Dismiss" onClick={(e) => { e.stopPropagation(); onDismiss(); }}
        style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer', padding: 2, display: 'flex' }}>
        <X size={14} />
      </button>
    </div>
  );
}

export default function NotificationBadge() {
  const { user } = useStore();
  const navigate = useNavigate();
  const [unreadCount, setUnreadCount] = useState(0);
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const me = usePresenceStore(s => s.me);
  const paused = !!me?.paused;
  const pausedText = paused ? (me.notifications_paused_until ? `Paused until ${whenText(me.notifications_paused_until)}` : 'Paused outside your working hours') : '';
  const [onlyUnread, setOnlyUnread] = useState(false);
  const boxRef = useRef(null);

  const fetchUnreadCount = useCallback(async () => {
    try {
      const res = await api.get('/notifications/');
      const data = res.data?.data || res.data || [];
      const list = Array.isArray(data) ? data : [];
      setItems(list.slice(0, 40));
      setUnreadCount(list.filter(n => n.unread).length);
    } catch (err) {
      // Silently fail — badge will just show 0
    }
  }, []);

  // The menu closes on a click elsewhere or Escape.
  useEffect(() => {
    if (!open) return undefined;
    const onDown = e => { if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false); };
    const onKey = e => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  // Clicking a notification opens where it happened (or the full list).
  const openItem = async n => {
    setOpen(false);
    if (n.unread) {
      setItems(list => list.map(x => (x.id === n.id ? { ...x, unread: false } : x)));
      setUnreadCount(c => Math.max(0, c - 1));
      try { await api.post(`/notifications/${n.id}/mark_read/`); } catch { /* opened anyway */ }
      announceNotificationsChanged();
    }
    navigate(notificationHref(n) || '/notifications');
  };
  const markAll = async () => {
    setItems(list => list.map(x => ({ ...x, unread: false })));
    setUnreadCount(0);
    try { await api.post('/notifications/mark_all_read/'); } catch { /* the next refresh corrects it */ }
    announceNotificationsChanged();
  };
  const shown = (onlyUnread ? items.filter(n => n.unread) : items).slice(0, 12);

  useEffect(() => {
    if (!user) return;
    fetchUnreadCount();
    const interval = setInterval(fetchUnreadCount, 30000);
    // Reading or removing notifications elsewhere updates the count at once.
    window.addEventListener(NOTIFICATIONS_CHANGED, fetchUnreadCount);
    return () => { clearInterval(interval); window.removeEventListener(NOTIFICATIONS_CHANGED, fetchUnreadCount); };
  }, [user, fetchUnreadCount]);

  const wsUrl = user ? `/ws/notifications/` : null;
  useWebSocket(wsUrl, {
    enabled: !!user,
    onMessage: (data) => {
      if (data.type !== 'notification_message' && data.type !== 'send_notification') return;
      const notification = data.notification || data.data?.notification || {};
      if (notification.type === 'incoming_call') {
        toast.custom(t => (
          <IncomingCallToast t={t} callerName={notification.caller_name} roomId={notification.room_id}
            onDismiss={() => toast.dismiss(t.id)} navigate={navigate} />
        ), { id: `call-${notification.room_id}`, duration: 25000 });
        return;
      }
      setUnreadCount(prev => prev + 1);
      if (notification.id) setItems(list => [{ unread: true, ...notification }, ...list.filter(x => x.id !== notification.id)].slice(0, 40));
      // quiet: the person paused notifications (or it's outside their working
      // hours), so it goes in the list without popping up.
      if (notification.id && !notification.quiet) {
        toast.custom(t => (
          <LiveNotificationToast t={t} notification={notification} onDismiss={() => toast.dismiss(t.id)} navigate={navigate} />
        ), { id: `notification-${notification.id}`, duration: 7000, position: 'top-right' });
      }
    },
  });

  return (
    <div ref={boxRef} style={{ position: 'relative' }}>
    <button
      type="button"
      onClick={() => { setOpen(o => !o); if (!open) fetchUnreadCount(); }}
      title={paused ? `Notifications: ${pausedText.toLowerCase()}` : 'Notifications'}
      aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}${paused ? `, ${pausedText.toLowerCase()}` : ''}`}
      aria-expanded={open}
      data-tour="notifications"
      data-bell
      style={{ position:'relative', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center',
        padding:8, background: open ? 'var(--bg3)' : 'rgba(255,255,255,0.05)', border:'1px solid var(--border)',
        borderRadius: tokens.radius?.md || 10, transition:'0.2s', textDecoration:'none',
        color:'var(--text2)', fontFamily: 'inherit'
      }}
    >
      {paused ? <BellOff size={19} /> : <Bell size={19} />}
      {unreadCount > 0 && (
        <span style={{
          position:'absolute', top:-4, right:-4, minWidth:18, height:18,
          background:'#C62828', color:'#fff', fontSize:10, fontWeight:900,
          display:'flex', alignItems:'center', justifyContent:'center',
          borderRadius:999, border:'2px solid var(--bg)', padding:'0 4px',
          boxShadow:'0 2px 8px rgba(198,40,40,0.35)'
        }}>
          {unreadCount > 9 ? '9+' : unreadCount}
        </span>
      )}
    </button>
    {open && (
      <div role="dialog" aria-label="Notifications" data-bell-menu className="bell-menu no-sheet"
        style={{ position: 'absolute', top: 'calc(100% + 8px)', right: -60, width: 380, maxWidth: 'calc(100vw - 16px)', background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 14, boxShadow: '0 18px 48px rgba(13,71,161,0.2)', zIndex: 300, overflow: 'hidden' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '12px 14px 8px' }}>
          <span style={{ fontWeight: 800, fontSize: 15, color: 'var(--text)', flex: 1 }}>
            Notifications
            {paused && <span data-bell-paused style={{ display: 'block', fontSize: 11.5, fontWeight: 600, color: 'var(--text3)', marginTop: 1 }}>{pausedText}. No pop-ups.</span>}
          </span>
          {unreadCount > 0 && (
            <button type="button" onClick={markAll} data-bell-read-all
              style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: 'none', border: 'none', color: '#1976D2', fontSize: 12.5, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
              <CheckCheck size={14} /> Mark all as read
            </button>
          )}
        </div>
        <div style={{ display: 'flex', gap: 4, padding: '0 14px 8px' }}>
          {[[false, 'All'], [true, `Unread${unreadCount ? ` (${unreadCount})` : ''}`]].map(([v, label]) => (
            <button key={label} type="button" onClick={() => setOnlyUnread(v)} aria-pressed={onlyUnread === v}
              style={{ padding: '5px 11px', borderRadius: 20, border: '1px solid var(--border)', background: onlyUnread === v ? 'rgba(25,118,210,0.12)' : 'transparent', color: onlyUnread === v ? '#0D47A1' : 'var(--text2)', fontSize: 12.5, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
              {label}
            </button>
          ))}
        </div>
        <div style={{ maxHeight: 420, overflowY: 'auto', borderTop: '1px solid var(--border)' }}>
          {!shown.length ? (
            <div style={{ padding: '30px 16px', textAlign: 'center', color: 'var(--text3)', fontSize: 13.5 }} data-bell-empty>
              {onlyUnread ? "You're all caught up." : 'No notifications yet.'}
            </div>
          ) : shown.map(n => {
            const { Icon } = kindOf(n.category);
            return (
              <button key={n.id} type="button" onClick={() => openItem(n)} data-bell-item={n.id}
                style={{ display: 'flex', gap: 10, width: '100%', textAlign: 'left', padding: '11px 14px', border: 'none', borderBottom: '1px solid var(--border)', background: n.unread ? 'rgba(25,118,210,0.06)' : 'transparent', cursor: 'pointer', fontFamily: 'inherit' }}
                onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg3)'; }}
                onMouseLeave={e => { e.currentTarget.style.background = n.unread ? 'rgba(25,118,210,0.06)' : 'transparent'; }}>
                <span style={{ width: 32, height: 32, borderRadius: 9, flexShrink: 0, background: 'rgba(25,118,210,0.12)', color: '#0D47A1', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><Icon size={16} /></span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'block', fontSize: 13.5, fontWeight: n.unread ? 700 : 500, color: 'var(--text)', lineHeight: 1.4 }}>{notificationText(n)}</span>
                  {n.description && <span style={{ display: 'block', fontSize: 12.5, color: 'var(--text2)', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{n.description}</span>}
                  {n.timestamp && <span style={{ display: 'block', fontSize: 11.5, color: 'var(--text3)', marginTop: 3 }}>{formatDistanceToNow(new Date(n.timestamp), { addSuffix: true })}</span>}
                </span>
                {n.unread && <span aria-label="Unread" style={{ width: 8, height: 8, borderRadius: '50%', background: '#1976D2', marginTop: 6, flexShrink: 0 }} />}
              </button>
            );
          })}
        </div>
        <Link to="/notifications" onClick={() => setOpen(false)} data-bell-all
          style={{ display: 'block', textAlign: 'center', padding: '11px 14px', fontSize: 13, fontWeight: 700, color: '#1976D2', textDecoration: 'none', background: 'var(--bg2)' }}>
          See all notifications
        </Link>
      </div>
    )}
    </div>
  );
}
