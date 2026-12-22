// The menu behind your name in the top bar: your status, away, pausing
// notifications, working hours, then your profile, settings and sign out.
// What you choose here is saved on the server, so the people in your
// workspaces see it beside your name.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Bell, BellOff, ChevronDown, ChevronRight, Clock, Keyboard, LogOut, Moon, Settings, Shield, Smile, Sparkles, Sun, User, X,
} from 'lucide-react';
import Avatar from '../common/Avatar';
import StatusDialog from './StatusDialog';
import { openShortcuts } from './Shortcuts';
import { presence as presenceApi } from '../../services/api';
import { usePresenceStore } from '../../store/presenceStore';
import { PAUSE_FOR, availabilityText, statusIcon, untilFor, whenText } from '../../utils/status';

const BLUE = '#1976D2';
const DARK = '#0D47A1';
const RED = '#C62828';
const REFRESH_MS = 60000;

const item = {
  display: 'flex', alignItems: 'center', gap: 10, width: '100%', padding: '9px 12px', borderRadius: 8,
  background: 'transparent', border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 500, color: 'var(--text2)',
  fontFamily: 'inherit', transition: 'background 0.15s, color 0.15s', textAlign: 'left',
};
const hoverOn = e => { e.currentTarget.style.background = 'var(--bg2)'; e.currentTarget.style.color = 'var(--text)'; };
const hoverOff = e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text2)'; };
const divider = { borderTop: '1px solid var(--border)', margin: '4px 0' };

export default function UserMenu({ user, displayName, roleLabel, isSuperAdmin, onLogout, onReplayTour }) {
  const navigate = useNavigate();
  const me = usePresenceStore(s => s.me);
  const setMe = usePresenceStore(s => s.setMe);
  const [open, setOpen] = useState(false);
  const [pauseOpen, setPauseOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const boxRef = useRef(null);
  const buttonRef = useRef(null);

  const refresh = useCallback(() => {
    if (!user) return;
    presenceApi.me().then(res => setMe(res.data)).catch(() => { /* the menu still works without it */ });
  }, [user, setMe]);

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, REFRESH_MS);
    return () => clearInterval(t);
  }, [refresh]);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = e => { if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false); };
    const onKey = e => { if (e.key === 'Escape') { setOpen(false); buttonRef.current?.focus(); } };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  const go = to => { setOpen(false); navigate(to); };

  const update = async (body, message) => {
    setBusy(true);
    try {
      const res = await presenceApi.updateMe(body);
      setMe(res.data);
      if (message) toast.success(message);
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'Couldn’t save that. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const pauseFor = (key) => {
    const until = untilFor(key, { startTime: me?.work?.start || '09:00' });
    setPauseOpen(false);
    update({ notifications_paused_until: until.toISOString() }, `Notifications paused until ${whenText(until)}.`);
  };

  const status = me?.status === 'away' ? 'away' : 'online';
  const StatusIcon = statusIcon(me?.status_icon);
  const pausedByHand = !!me?.notifications_paused_until;
  const line = me ? availabilityText({ ...me, status }) : 'Active';

  return (
    <div ref={boxRef} data-tour="account" style={{ position: 'relative' }}>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => { setOpen(v => !v); if (!open) refresh(); }}
        className="topbar-user-btn"
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={`Your menu: ${displayName}, ${line}`}
        data-user-menu-button
        style={{ background: open ? 'var(--bg3)' : 'transparent' }}
      >
        <span style={{ position: 'relative', display: 'inline-flex' }}>
          <Avatar user={user} size={30} status={status} />
          {me?.paused && (
            <span title="Notifications paused" style={{ position: 'absolute', left: -3, bottom: -3, width: 15, height: 15, borderRadius: '50%', background: 'var(--bg)', border: '1px solid var(--border)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: DARK }}>
              <BellOff size={9} />
            </span>
          )}
        </span>
        <div className="topbar-user-info">
          <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text)', lineHeight: 1.2 }}>{displayName}</span>
          <span style={{ fontSize: 10, fontWeight: 600, color: 'var(--text3)' }}>{roleLabel}</span>
        </div>
        <ChevronDown size={12} style={{ color: 'var(--text3)', transition: '0.2s', transform: open ? 'rotate(180deg)' : 'none' }} />
      </button>

      {open && (
        <div className="topbar-user-menu" role="menu" aria-label="Your menu" data-user-menu style={{ width: 300 }}>
          {/* Who you are and how you're shown */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px 12px' }}>
            <Avatar user={user} size={40} status={status} />
            <div style={{ minWidth: 0 }}>
              <p style={{ fontSize: 14, fontWeight: 800, color: 'var(--text)', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{displayName}</p>
              <p style={{ fontSize: 12, color: 'var(--text3)', margin: '2px 0 0', lineHeight: 1.35 }} data-user-availability>{line}</p>
            </div>
          </div>

          {/* Status */}
          <div style={{ padding: '0 8px 8px' }}>
            {me?.status_text ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, border: '1px solid var(--border)', borderRadius: 10, padding: 2 }}>
                <button type="button" role="menuitem" onClick={() => { setOpen(false); setStatusOpen(true); }} data-user-status
                  style={{ ...item, flex: 1, minWidth: 0, padding: '7px 10px', color: 'var(--text)' }} onMouseEnter={hoverOn} onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}>
                  <StatusIcon size={15} style={{ color: DARK, flexShrink: 0 }} />
                  <span style={{ minWidth: 0 }}>
                    <span style={{ display: 'block', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{me.status_text}</span>
                    {me.status_expires_at && <span style={{ display: 'block', fontSize: 11.5, color: 'var(--text3)' }}>Clears {whenText(me.status_expires_at)}</span>}
                  </span>
                </button>
                <button type="button" aria-label="Clear your status" title="Clear status" disabled={busy}
                  onClick={() => update({ status_text: '', status_icon: '', status_expires_at: null }, 'Status cleared.')}
                  style={{ border: 'none', background: 'none', color: 'var(--text3)', cursor: 'pointer', padding: 8, display: 'flex', borderRadius: 8 }}>
                  <X size={14} />
                </button>
              </div>
            ) : (
              <button type="button" role="menuitem" onClick={() => { setOpen(false); setStatusOpen(true); }} data-user-status
                style={{ ...item, border: '1px solid var(--border)', borderRadius: 10, color: 'var(--text3)' }} onMouseEnter={hoverOn} onMouseLeave={hoverOff}>
                <Smile size={15} /> Update your status
              </button>
            )}
          </div>

          <div style={divider} />

          {/* Away / active */}
          <button type="button" role="menuitem" style={item} onMouseEnter={hoverOn} onMouseLeave={hoverOff} disabled={busy} data-user-away
            onClick={() => update({ away: status !== 'away' }, status === 'away' ? 'You’re shown as active.' : 'You’re shown as away until you change it.')}>
            {status === 'away' ? <Sun size={15} /> : <Moon size={15} />}
            {status === 'away' ? 'Set yourself as active' : 'Set yourself as away'}
          </button>

          {/* Pause notifications */}
          <button type="button" role="menuitem" style={item} onMouseEnter={hoverOn} onMouseLeave={hoverOff} aria-expanded={pauseOpen}
            onClick={() => setPauseOpen(v => !v)} data-user-pause>
            {me?.paused ? <BellOff size={15} style={{ color: DARK }} /> : <Bell size={15} />}
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: 'block' }}>{me?.paused ? 'Notifications paused' : 'Pause notifications'}</span>
              {me?.paused && (
                <span style={{ display: 'block', fontSize: 11.5, color: 'var(--text3)' }}>
                  {pausedByHand ? `Until ${whenText(me.notifications_paused_until)}` : 'Outside your working hours'}
                </span>
              )}
            </span>
            <ChevronRight size={14} style={{ transition: '0.15s', transform: pauseOpen ? 'rotate(90deg)' : 'none' }} />
          </button>
          {pauseOpen && (
            <div style={{ margin: '0 8px 6px 34px', borderLeft: '2px solid rgba(25,118,210,0.25)', paddingLeft: 6 }} data-user-pause-options>
              {pausedByHand && (
                <button type="button" role="menuitem" style={{ ...item, color: BLUE, fontWeight: 700 }} disabled={busy} data-user-resume
                  onClick={() => { setPauseOpen(false); update({ notifications_paused_until: null }, 'Notifications are on again.'); }}>
                  Resume notifications
                </button>
              )}
              {PAUSE_FOR.map(p => (
                <button key={p.key} type="button" role="menuitem" style={item} onMouseEnter={hoverOn} onMouseLeave={hoverOff} disabled={busy}
                  onClick={() => pauseFor(p.key)} data-pause={p.key}>
                  {p.label}
                </button>
              ))}
              <button type="button" role="menuitem" style={item} onMouseEnter={hoverOn} onMouseLeave={hoverOff} onClick={() => go('/settings?tab=notifications')} data-user-hours>
                <Clock size={14} /> Working hours…
              </button>
              <p style={{ margin: '2px 12px 6px', fontSize: 11.5, color: 'var(--text3)', lineHeight: 1.4 }}>
                While paused, notifications still arrive in the list, without pop-ups. Calls still ring.
              </p>
            </div>
          )}

          <div style={divider} />

          {[
            { label: 'My profile', Icon: User, run: () => go('/settings?tab=profile') },
            { label: 'Settings', Icon: Settings, run: () => go('/settings') },
            { label: 'Notifications', Icon: Bell, run: () => go('/notifications') },
            { label: 'Keyboard shortcuts', Icon: Keyboard, hint: '?', run: () => { setOpen(false); openShortcuts(); } },
            { label: 'Take the tour', Icon: Sparkles, run: () => { setOpen(false); onReplayTour?.(); } },
            ...(isSuperAdmin ? [{ label: 'Super Admin', Icon: Shield, run: () => go('/super-admin') }] : []),
          ].map(({ label, Icon, hint, run }) => (
            <button key={label} type="button" role="menuitem" style={item} onMouseEnter={hoverOn} onMouseLeave={hoverOff} onClick={run}>
              <Icon size={15} />
              {label}
              {hint && <kbd style={{ marginLeft: 'auto', minWidth: 20, height: 20, padding: '0 5px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: 5, border: '1px solid var(--border)', borderBottomWidth: 2, background: 'var(--bg3)', fontSize: 11, fontWeight: 700, fontFamily: 'inherit', color: 'var(--text2)' }}>{hint}</kbd>}
            </button>
          ))}

          <div style={divider} />
          <button type="button" role="menuitem" onClick={() => { setOpen(false); onLogout(); }}
            style={{ ...item, fontWeight: 600, color: RED }}
            onMouseEnter={e => { e.currentTarget.style.background = 'rgba(198,40,40,0.06)'; }}
            onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}>
            <LogOut size={15} /> Sign out
          </button>
        </div>
      )}

      <StatusDialog open={statusOpen} onClose={() => setStatusOpen(false)} me={me} onSaved={setMe} />
    </div>
  );
}
