import React, { useState, useEffect, useCallback } from 'react';
import { Bell, PhoneCall, X } from 'lucide-react';
import toast from 'react-hot-toast';
import * as tokens from '../../styles/tokens';
import api from '../../services/api';
import { useStore } from '../../store';
import { Link, useNavigate } from 'react-router-dom';
import useWebSocket from '../../hooks/useWebSocket';

function IncomingCallToast({ t, callerName, roomId, onDismiss }) {
  const navigate = useNavigate();
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 12, background: 'var(--bg2)', border: '1px solid var(--border)',
      borderRadius: 10, padding: '12px 14px', minWidth: 300, opacity: t.visible ? 1 : 0, transition: 'opacity 0.15s',
    }}>
      <div style={{ width: 36, height: 36, borderRadius: '50%', background: 'rgba(25,118,210,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        <PhoneCall size={16} style={{ color: 'var(--brand)' }} />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{callerName || 'Someone'} started a SyncUp</div>
        <div style={{ fontSize: 11, color: 'var(--text3)' }}>Incoming call</div>
      </div>
      <button onClick={() => { onDismiss(); navigate(`/call/${roomId}`); }}
        style={{ background: 'var(--brand)', color: '#fff', border: 'none', borderRadius: 6, padding: '6px 12px', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap' }}>
        Join
      </button>
      <button onClick={onDismiss} style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer', padding: 4, display: 'flex' }}>
        <X size={14} />
      </button>
    </div>
  );
}

export default function NotificationBadge() {
  const { user } = useStore();
  const [unreadCount, setUnreadCount] = useState(0);

  const fetchUnreadCount = useCallback(async () => {
    try {
      const res = await api.get('/notifications/');
      const data = res.data?.data || res.data || [];
      const unread = Array.isArray(data) ? data.filter(n => n.unread).length : 0;
      setUnreadCount(unread);
    } catch (err) {
      // Silently fail — badge will just show 0
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    fetchUnreadCount();
    const interval = setInterval(fetchUnreadCount, 30000);
    return () => clearInterval(interval);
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
            onDismiss={() => toast.dismiss(t.id)} />
        ), { duration: 25000 });
        return;
      }
      setUnreadCount(prev => prev + 1);
    },
  });

  return (
    <Link
      to="/notifications"
      title="Notifications"
      data-tour="notifications"
      style={{ position:'relative', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center',
        padding:8, background:'rgba(255,255,255,0.05)', border:'1px solid var(--border)',
        borderRadius: tokens.radius?.md || 10, transition:'0.2s', textDecoration:'none',
        color:'var(--text2)'
      }}
    >
      <Bell size={19} />
      {unreadCount > 0 && (
        <span style={{
          position:'absolute', top:-4, right:-4, minWidth:18, height:18,
          background:'#e11d48', color:'#fff', fontSize:10, fontWeight:900,
          display:'flex', alignItems:'center', justifyContent:'center',
          borderRadius:999, border:'2px solid var(--bg)', padding:'0 4px',
          boxShadow:'0 2px 8px rgba(225,29,72,0.4)'
        }}>
          {unreadCount > 9 ? '9+' : unreadCount}
        </span>
      )}
    </Link>
  );
}
