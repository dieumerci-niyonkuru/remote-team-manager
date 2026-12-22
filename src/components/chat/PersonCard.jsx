// The card that opens over a person's name or picture in chat: their
// picture, whether they're active, away or offline, their status ("In a
// meeting"), their headline and bio, where they are, their local time and
// working hours, and whether their notifications are paused, with buttons to
// message or call them. Email addresses are never shown (sign-in names are
// email addresses here).
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BellOff, CalendarDays, Clock, MapPin, MessageCircle, MessageSquare, UserRound, Video } from 'lucide-react';
import { Avatar } from '../common/Avatar';
import { AWAY, BLUE, DARK, GREEN, SOFT, nameOf } from './chatUtils';
import { PRESENCE_LABEL, hoursText, statusIcon, whenText } from '../../utils/status';

// What every card needs from the chat page: who's looking, who's online, the
// full profiles of the workspace's people (for bios), and what the buttons do.
export const PersonCardContext = createContext(null);

const OPEN_DELAY = 450;
const CLOSE_DELAY = 180;
const WIDTH = 300;

export function localTime(tz, now = new Date()) {
  if (!tz) return null;
  try {
    const time = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', timeZone: tz }).format(now);
    // How far ahead or behind the viewer, to the half hour.
    const there = new Date(now.toLocaleString('en-US', { timeZone: tz }));
    const here = new Date(now.toLocaleString('en-US'));
    const hours = Math.round(((there - here) / 36e5) * 2) / 2;
    const gap = !hours ? '' : `${Math.abs(hours)} ${Math.abs(hours) === 1 ? 'hour' : 'hours'} ${hours > 0 ? 'ahead' : 'behind'}`;
    return { time, gap };
  } catch {
    return null;
  }
}

function Card({ user: mini, profile, me, online, presence, rect, onEnter, onLeave, onMessage, onCall, onEditProfile, onClose }) {
  const ref = useRef(null);
  const [pos, setPos] = useState({ top: -9999, left: -9999 });
  const [now, setNow] = useState(() => new Date());
  // The full profile (from the workspace's people) has the bio; a message only
  // carries a short headline, which falls back to the bio's first line.
  const user = profile ? { ...mini, ...profile } : mini;
  const isMe = user.id === me?.id;
  const when = localTime(user.timezone, now);
  const name = nameOf(user);
  const bio = (profile?.bio || '').trim();
  const headline = (profile ? profile.headline : mini.headline) || '';
  const showHeadline = headline && !(bio && bio.startsWith(headline));
  const state = presence?.status || (online ? 'online' : 'offline');
  const statusText = presence?.status_text || '';
  const StatusIcon = statusIcon(presence?.status_icon);
  const hours = hoursText(presence?.work);

  // Below the name when there's room, above it otherwise; never off-screen.
  useLayoutEffect(() => {
    const h = ref.current?.offsetHeight || 220;
    const w = Math.min(WIDTH, window.innerWidth - 16);
    let top = rect.bottom + 6;
    if (top + h > window.innerHeight - 8) top = Math.max(8, rect.top - h - 6);
    let left = rect.left;
    if (left + w > window.innerWidth - 8) left = window.innerWidth - w - 8;
    setPos({ top, left: Math.max(8, left) });
  }, [rect]);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30000);
    const esc = e => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', esc);
    return () => { clearInterval(t); document.removeEventListener('keydown', esc); };
  }, [onClose]);

  const btn = solid => ({
    flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 7, height: 34, borderRadius: 8,
    border: solid ? 'none' : '1px solid var(--border)', background: solid ? BLUE : 'var(--bg2)', color: solid ? '#fff' : 'var(--text)',
    fontSize: 13, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer',
  });

  return createPortal(
    <div ref={ref} role="dialog" aria-label={`${name}'s profile`} data-person-card={user.id}
      onMouseEnter={onEnter} onMouseLeave={onLeave} onClick={e => e.stopPropagation()}
      style={{ position: 'fixed', top: pos.top, left: pos.left, width: Math.min(WIDTH, window.innerWidth - 16), zIndex: 9998, background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 14, boxShadow: '0 16px 44px rgba(13,71,161,0.2)', overflow: 'hidden' }}>
      <div style={{ height: 44, background: 'linear-gradient(135deg, #1565C0, #42A5F5)' }} aria-hidden="true" />
      <div style={{ padding: '0 16px 14px' }}>
        <div style={{ position: 'relative', width: 68, marginTop: -30 }}>
          <div style={{ borderRadius: 16, border: '3px solid var(--bg2)', overflow: 'hidden', width: 64, height: 64, background: 'var(--bg2)' }}>
            <Avatar user={user} size={64} />
          </div>
          <span title={PRESENCE_LABEL[state]} style={{ position: 'absolute', right: -1, bottom: 1, width: 14, height: 14, borderRadius: '50%', border: '3px solid var(--bg2)', background: state === 'online' ? GREEN : state === 'away' ? AWAY : 'var(--bg2)', boxShadow: state === 'offline' ? 'inset 0 0 0 2px var(--text3)' : 'none', boxSizing: 'border-box' }} />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8, minWidth: 0 }}>
          <span style={{ fontSize: 17, fontWeight: 800, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</span>
          {isMe && <span style={{ fontSize: 11, fontWeight: 700, color: DARK, background: 'rgba(25,118,210,0.12)', padding: '2px 7px', borderRadius: 10 }}>You</span>}
        </div>
        <div style={{ fontSize: 12.5, color: state === 'online' ? GREEN : state === 'away' ? 'var(--text2)' : 'var(--text3)', fontWeight: 600, marginTop: 1 }} data-card-presence={state}>{PRESENCE_LABEL[state]}</div>
        {statusText && (
          <div data-card-status style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10, padding: '7px 10px', borderRadius: 9, background: SOFT, color: 'var(--text)' }}>
            <StatusIcon size={16} style={{ flexShrink: 0, color: BLUE }} />
            <span style={{ minWidth: 0, fontSize: 13, fontWeight: 600, lineHeight: 1.4, wordBreak: 'break-word' }}>
              {statusText}
              {presence.status_expires_at && <span style={{ fontWeight: 500, color: 'var(--text3)' }}> · until {whenText(presence.status_expires_at, now)}</span>}
            </span>
          </div>
        )}

        <div style={{ display: 'grid', gap: 7, marginTop: 12, fontSize: 13, color: 'var(--text2)' }}>
          {showHeadline ? (
            <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }} data-card-headline>
              <MessageCircle size={15} style={{ flexShrink: 0, marginTop: 2, color: 'var(--text3)' }} />
              <span style={{ lineHeight: 1.45, color: 'var(--text)', fontWeight: 600, wordBreak: 'break-word' }}>{headline}</span>
            </div>
          ) : isMe && !bio ? (
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', color: 'var(--text3)' }}>
              <MessageCircle size={15} style={{ flexShrink: 0 }} /> Add a headline so people know what you do.
            </div>
          ) : null}
          {bio && (
            <div data-card-bio style={{ padding: '8px 10px', borderRadius: 9, background: 'var(--bg)', border: '1px solid var(--border)' }}>
              <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 0.4, textTransform: 'uppercase', color: 'var(--text3)', marginBottom: 3 }}>About</div>
              <div title={bio.length > 180 ? bio : undefined} style={{ lineHeight: 1.5, color: 'var(--text)', whiteSpace: 'pre-line', wordBreak: 'break-word', display: '-webkit-box', WebkitLineClamp: 4, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{bio}</div>
            </div>
          )}
          {user.location && (
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <MapPin size={15} style={{ flexShrink: 0, color: 'var(--text3)' }} /> {user.location}
            </div>
          )}
          {when && (
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }} data-card-time>
              <Clock size={15} style={{ flexShrink: 0, color: 'var(--text3)' }} />
              <span>{when.time} local time{when.gap && !isMe ? <span style={{ color: 'var(--text3)' }}> · {when.gap}</span> : null}</span>
            </div>
          )}
          {hours && (
            <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }} data-card-hours>
              <CalendarDays size={15} style={{ flexShrink: 0, marginTop: 2, color: 'var(--text3)' }} />
              <span style={{ lineHeight: 1.45 }}>
                Works {hours}{when?.gap && !isMe ? ' their time' : ''}
                {presence.working_now === false && <span style={{ color: 'var(--text3)' }} data-card-outside> · outside working hours now</span>}
              </span>
            </div>
          )}
          {presence?.paused && (
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }} data-card-paused>
              <BellOff size={15} style={{ flexShrink: 0, color: 'var(--text3)' }} />
              <span>Notifications paused{presence.notifications_paused_until ? ` until ${whenText(presence.notifications_paused_until, now)}` : ''}</span>
            </div>
          )}
        </div>

        <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
          {isMe ? (
            <button type="button" style={btn(false)} onClick={() => { onClose(); onEditProfile?.(); }} data-card-edit><UserRound size={15} /> Edit your profile</button>
          ) : (
            <>
              <button type="button" style={btn(true)} onClick={() => { onClose(); onMessage?.(user); }} data-card-message><MessageSquare size={15} /> Message</button>
              {onCall && <button type="button" style={btn(false)} onClick={() => { onClose(); onCall(user); }} data-card-call><Video size={15} /> Call</button>}
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

// Wraps a name or picture: pointing at it for a moment (or clicking it) opens
// the card; moving away closes it, unless the pointer moves onto the card.
export function PersonHover({ user, children, style, testId }) {
  const ctx = useContext(PersonCardContext);
  const [rect, setRect] = useState(null);
  const anchor = useRef(null);
  const openTimer = useRef(0);
  const closeTimer = useRef(0);

  const show = useCallback(() => {
    clearTimeout(closeTimer.current);
    const r = anchor.current?.getBoundingClientRect();
    if (r) setRect({ top: r.top, bottom: r.bottom, left: r.left, right: r.right });
  }, []);
  const close = useCallback(() => { clearTimeout(openTimer.current); clearTimeout(closeTimer.current); setRect(null); }, []);
  const later = useCallback(() => { clearTimeout(openTimer.current); closeTimer.current = setTimeout(() => setRect(null), CLOSE_DELAY); }, []);
  const stay = useCallback(() => clearTimeout(closeTimer.current), []);

  useEffect(() => () => { clearTimeout(openTimer.current); clearTimeout(closeTimer.current); }, []);

  // Scrolling the list the name is in moves it away, so the card goes too.
  // Other parts of the page scrolling (new messages arriving) leave it open.
  useEffect(() => {
    if (!rect) return undefined;
    const onScroll = e => {
      const t = e.target;
      if (!(t instanceof Node) || t === document || t.contains(anchor.current)) close();
    };
    window.addEventListener('scroll', onScroll, true);
    return () => window.removeEventListener('scroll', onScroll, true);
  }, [rect, close]);

  if (!ctx || !user?.id) return <span style={style}>{children}</span>;

  return (
    <>
      <span ref={anchor} role="button" tabIndex={0} aria-haspopup="dialog" aria-expanded={!!rect} data-person={testId || user.id}
        onMouseEnter={() => { clearTimeout(closeTimer.current); if (!rect) openTimer.current = setTimeout(show, OPEN_DELAY); }}
        onMouseLeave={later}
        onClick={e => { e.stopPropagation(); if (rect) close(); else show(); }}
        onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (rect) close(); else show(); } }}
        style={{ cursor: 'pointer', ...style }}>
        {children}
      </span>
      {rect && (
        <Card user={user} profile={ctx.profileOf?.(user.id)} me={ctx.me} online={ctx.onlineIds?.has(user.id)} presence={ctx.presenceOf?.(user.id)} rect={rect}
          onEnter={stay} onLeave={later} onClose={close}
          onMessage={ctx.onMessage} onCall={ctx.onCall} onEditProfile={ctx.onEditProfile} />
      )}
    </>
  );
}
