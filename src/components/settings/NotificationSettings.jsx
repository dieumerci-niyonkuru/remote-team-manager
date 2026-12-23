// Settings > Notifications: pause them now, who can ring you for calls, set
// working hours (and pause outside them), and choose what you're told about. Everything here is saved
// on the server, so it applies on every device you use.
import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import { Bell, BellOff, Briefcase, Clock, Gamepad2, MessageSquare, Palmtree, PhoneCall, PhoneMissed, PhoneOff, UserPlus } from 'lucide-react';
import { presence as presenceApi } from '../../services/api';
import { usePresenceStore } from '../../store/presenceStore';
import { DAY_NAMES, PAUSE_FOR, browserTimeZone, clockText, untilFor, whenText } from '../../utils/status';

const BLUE = '#1976D2';
const DARK = '#0D47A1';
const SOFT = 'rgba(25,118,210,0.10)';

// What people can switch off. Invitations and notices about your account
// always arrive.
const KINDS = [
  { key: 'messages', cats: ['message', 'mention'], Icon: MessageSquare, title: 'Messages and mentions', desc: 'Direct messages, replies to your threads, and when someone mentions you.' },
  { key: 'work', cats: ['task', 'project', 'comment'], Icon: Briefcase, title: 'Tasks', desc: 'New tasks, tasks given to you or finished, and comments on them.' },
  { key: 'time', cats: ['time_off', 'time'], Icon: Palmtree, title: 'Time off and time tracking', desc: 'Leave requests and answers, and Time Tracker reminders.' },
  { key: 'games', cats: ['game'], Icon: Gamepad2, title: 'Game Room', desc: 'When someone takes first place from you.' },
  { key: 'hiring', cats: ['hiring'], Icon: UserPlus, title: 'Hiring', desc: 'Interviews you’re part of.' },
  { key: 'calls', cats: ['call'], Icon: PhoneMissed, title: 'Calls that didn’t ring', desc: 'When someone tried to call you while your settings kept the call quiet, with the link to join.' },
];

// Who a call or meeting may ring. A call that can't ring you leaves a quiet
// notification with the link instead, so you can still join.
const CALL_CHOICES = [
  { key: 'everyone', Icon: PhoneCall, title: 'Anyone in my workspaces', desc: 'People you work with can ring you for a call or a meeting.', saved: 'Anyone in your workspaces can ring you.' },
  { key: 'working', Icon: Clock, title: 'Only during my working hours', desc: 'Outside your working hours, calls don’t ring you.', saved: 'Calls will ring you only during your working hours.' },
  { key: 'nobody', Icon: PhoneOff, title: 'No one', desc: 'Calls never ring you. You can still join from a link or from your notifications.', saved: 'Calls won’t ring you. You’ll find them in your notifications.' },
];

const card = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px, 2vw, 24px)' };
const h = { display: 'flex', alignItems: 'center', gap: 8, margin: '0 0 6px', fontSize: 15, fontWeight: 800, color: 'var(--text)' };
const p = { margin: '0 0 14px', fontSize: 13, color: 'var(--text2)', lineHeight: 1.5 };
const btn = { display: 'inline-flex', alignItems: 'center', gap: 6, height: 36, padding: '0 14px', borderRadius: 9, border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text)', fontSize: 13, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' };
const primary = { ...btn, border: 'none', background: BLUE, color: '#fff' };
const field = { height: 38, borderRadius: 8, border: '1.5px solid var(--border)', background: 'var(--bg3)', color: 'var(--text)', padding: '0 10px', fontSize: 13.5, fontFamily: 'inherit' };

function Toggle({ on, onChange, label, disabled }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)}
      style={{ width: 42, height: 24, borderRadius: 12, border: 'none', padding: 2, cursor: disabled ? 'default' : 'pointer', background: on ? BLUE : 'var(--bg3)', transition: 'background 0.15s', flexShrink: 0, boxShadow: 'inset 0 0 0 1px var(--border)' }}>
      <span style={{ display: 'block', width: 20, height: 20, borderRadius: '50%', background: '#fff', transform: on ? 'translateX(18px)' : 'none', transition: 'transform 0.15s', boxShadow: '0 1px 3px rgba(0,0,0,0.25)' }} />
    </button>
  );
}

export default function NotificationSettings({ zones = [] }) {
  const me = usePresenceStore(s => s.me);
  const setMe = usePresenceStore(s => s.setMe);
  const [busy, setBusy] = useState(false);
  const [hasHours, setHasHours] = useState(false);
  const [start, setStart] = useState('09:00');
  const [end, setEnd] = useState('17:00');
  const [days, setDays] = useState('12345');
  const [zone, setZone] = useState('');
  const [pauseOutside, setPauseOutside] = useState(false);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => { presenceApi.me().then(res => setMe(res.data)).catch(() => {}); }, [setMe]);
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 30000); return () => clearInterval(t); }, []);

  // Fill the working-hours form from what's saved, once it arrives.
  const savedKey = JSON.stringify(me?.work || null);
  useEffect(() => {
    const w = me?.work;
    if (!w) return;
    setHasHours(!!(w.start && w.end));
    setStart(w.start || '09:00');
    setEnd(w.end || '17:00');
    setDays(w.days || '12345');
    setZone(w.timezone || browserTimeZone());
    setPauseOutside(!!w.pause_outside_hours);
  }, [savedKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async (body, message) => {
    setBusy(true);
    try {
      const res = await presenceApi.updateMe(body);
      setMe(res.data);
      if (message) toast.success(message);
      return true;
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'Couldn’t save that. Try again.');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const off = useMemo(() => new Set(me?.notify_off || []), [me?.notify_off]);
  const kindOn = kind => kind.cats.every(c => !off.has(c));
  const setKind = (kind, on) => {
    const next = new Set(off);
    kind.cats.forEach(c => (on ? next.delete(c) : next.add(c)));
    save({ notify_off: [...next] }, on ? `${kind.title}: on.` : `${kind.title}: off.`);
  };

  const toggleDay = (n) => {
    const set = new Set(days.split(''));
    const k = String(n);
    if (set.has(k)) set.delete(k); else set.add(k);
    setDays([...set].sort().join(''));
  };

  const saveHours = () => {
    if (!hasHours) {
      save({ work: { start: null, end: null, pause_outside_hours: false } }, 'Working hours removed.');
      return;
    }
    if (!days) { toast.error('Choose at least one working day.'); return; }
    if (start === end) { toast.error('Working hours need a different start and end.'); return; }
    save({ work: { start, end, days, timezone: zone || browserTimeZone(), pause_outside_hours: pauseOutside } }, 'Working hours saved.');
  };

  const nowThere = useMemo(() => {
    try { return new Intl.DateTimeFormat(undefined, { weekday: 'long', hour: 'numeric', minute: '2-digit', timeZone: zone || undefined }).format(now); } catch { return ''; }
  }, [zone, now]);
  const zoneList = useMemo(() => {
    const list = zones.length ? zones : [browserTimeZone()].filter(Boolean);
    return zone && !list.includes(zone) ? [zone, ...list] : list;
  }, [zones, zone]);

  const pausedByHand = !!me?.notifications_paused_until;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }} data-notification-settings>
      {/* Pause */}
      <section style={card} aria-labelledby="ns-pause">
        <h2 id="ns-pause" style={h}>{me?.paused ? <BellOff size={17} style={{ color: DARK }} /> : <Bell size={17} style={{ color: DARK }} />} Pause notifications</h2>
        <p style={p}>
          {me?.paused
            ? (pausedByHand ? `Paused until ${whenText(me.notifications_paused_until, now)}.` : 'Paused now: it’s outside your working hours.')
            : 'Need to focus? While notifications are paused they still arrive in your list, without pop-ups, and calls don’t ring.'}
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {pausedByHand && (
            <button type="button" style={primary} disabled={busy} onClick={() => save({ notifications_paused_until: null }, 'Notifications are on again.')} data-ns-resume>
              <Bell size={14} /> Resume now
            </button>
          )}
          {PAUSE_FOR.map(x => (
            <button key={x.key} type="button" style={btn} disabled={busy} data-ns-pause={x.key}
              onClick={() => { const until = untilFor(x.key, { startTime: me?.work?.start || '09:00' }); save({ notifications_paused_until: until.toISOString() }, `Paused until ${whenText(until)}.`); }}>
              {x.label}
            </button>
          ))}
        </div>
      </section>

      {/* Calls */}
      <section style={card} aria-labelledby="ns-calls">
        <h2 id="ns-calls" style={h}><PhoneCall size={17} style={{ color: DARK }} /> Who can ring you</h2>
        <p style={p}>Choose when calls and meetings can ring you. A call that can’t ring you waits in your notifications with the link, so you can still join.</p>
        <div role="radiogroup" aria-labelledby="ns-calls" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {CALL_CHOICES.map(c => {
            const on = (me?.calls_from || 'everyone') === c.key;
            const needsHours = c.key === 'working' && !(me?.work?.start && me?.work?.end);
            return (
              <button key={c.key} type="button" role="radio" aria-checked={on} disabled={busy || !me} data-ns-calls={c.key}
                onClick={() => { if (!on) save({ calls_from: c.key }, c.saved); }}
                style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '12px 14px', borderRadius: 10, textAlign: 'left', cursor: busy ? 'default' : 'pointer', fontFamily: 'inherit',
                  border: `1.5px solid ${on ? BLUE : 'var(--border)'}`, background: on ? SOFT : 'var(--bg)', transition: 'border-color 0.15s, background 0.15s' }}>
                <span aria-hidden="true" style={{ width: 18, height: 18, borderRadius: '50%', border: `2px solid ${on ? BLUE : 'var(--text3)'}`, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 1, boxSizing: 'border-box' }}>
                  {on && <span style={{ width: 8, height: 8, borderRadius: '50%', background: BLUE }} />}
                </span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13.5, fontWeight: 700, color: 'var(--text)' }}><c.Icon size={14} style={{ color: DARK }} /> {c.title}</span>
                  <span style={{ display: 'block', fontSize: 12.5, color: 'var(--text3)', marginTop: 2, lineHeight: 1.45 }}>
                    {c.desc}{needsHours && ' Set your working hours below first; until then calls ring as usual.'}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
        <p style={{ ...p, margin: '12px 0 0', fontSize: 12.5, color: 'var(--text3)' }}>Calls also don’t ring while your notifications are paused.</p>
      </section>

      {/* Working hours */}
      <section style={card} aria-labelledby="ns-hours">
        <h2 id="ns-hours" style={h}><Clock size={17} style={{ color: DARK }} /> Working hours</h2>
        <p style={p}>People in your workspaces see when you work, so they know when to expect an answer. You can also pause notifications outside these hours. (The Time Tracker keeps its own workday for goals and reminders: <Link to="/time-tracker" style={{ color: BLUE, fontWeight: 700 }}>Time Tracker settings</Link>.)</p>

        <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13.5, fontWeight: 700, color: 'var(--text)', cursor: 'pointer' }}>
          <Toggle on={hasHours} onChange={setHasHours} label="I have set working hours" />
          I have set working hours
        </label>

        {hasHours && (
          <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 14 }} data-ns-hours-form>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-end' }}>
              <label style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text2)' }}>
                From
                <input type="time" value={start} onChange={e => setStart(e.target.value)} style={{ ...field, display: 'block', marginTop: 6 }} data-ns-start />
              </label>
              <label style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text2)' }}>
                To
                <input type="time" value={end} onChange={e => setEnd(e.target.value)} style={{ ...field, display: 'block', marginTop: 6 }} data-ns-end />
              </label>
              <label style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text2)', flex: '1 1 220px' }}>
                Time zone
                <select value={zone} onChange={e => setZone(e.target.value)} style={{ ...field, display: 'block', width: '100%', marginTop: 6 }} data-ns-zone>
                  {zoneList.map(z => <option key={z} value={z}>{z.replace(/_/g, ' ')}</option>)}
                </select>
              </label>
            </div>

            <div role="group" aria-label="Working days" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {DAY_NAMES.map((d, i) => {
                const on = days.includes(String(i + 1));
                return (
                  <button key={d} type="button" aria-pressed={on} onClick={() => toggleDay(i + 1)} data-ns-day={i + 1}
                    style={{ minWidth: 48, height: 34, borderRadius: 8, border: `1px solid ${on ? BLUE : 'var(--border)'}`, background: on ? SOFT : 'var(--bg)', color: on ? DARK : 'var(--text2)', fontSize: 13, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}>
                    {d}
                  </button>
                );
              })}
            </div>

            <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer' }}>
              <Toggle on={pauseOutside} onChange={setPauseOutside} label="Pause notifications outside working hours" />
              <span>
                <span style={{ display: 'block', fontSize: 13.5, fontWeight: 700, color: 'var(--text)' }}>Pause notifications outside working hours</span>
                <span style={{ display: 'block', fontSize: 12.5, color: 'var(--text3)', marginTop: 2 }}>No pop-ups in the evening or on days off. They wait in your list.</span>
              </span>
            </label>

            {nowThere && (
              <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text3)' }}>
                It’s {nowThere} in {(zone || 'your time zone').replace(/_/g, ' ')}. {start && end ? `Your day: ${clockText(start)} – ${clockText(end)}.` : ''}
              </p>
            )}
          </div>
        )}

        <div style={{ marginTop: 16 }}>
          <button type="button" style={primary} disabled={busy} onClick={saveHours} data-ns-save-hours>Save working hours</button>
        </div>
      </section>

      {/* What you're told about */}
      <section style={card} aria-labelledby="ns-kinds">
        <h2 id="ns-kinds" style={h}><Bell size={17} style={{ color: DARK }} /> What you’re notified about</h2>
        <p style={p}>Turn off what you don’t need. Invitations and notices about your account always arrive.</p>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {KINDS.map((k, i) => (
            <div key={k.key} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 0', borderTop: i ? '1px solid var(--border)' : 'none' }} data-ns-kind={k.key}>
              <span style={{ width: 34, height: 34, borderRadius: 9, background: SOFT, color: DARK, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><k.Icon size={16} /></span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'block', fontSize: 13.5, fontWeight: 700, color: 'var(--text)' }}>{k.title}</span>
                <span style={{ display: 'block', fontSize: 12.5, color: 'var(--text3)', marginTop: 1 }}>{k.desc}</span>
              </span>
              <Toggle on={kindOn(k)} onChange={on => setKind(k, on)} label={k.title} disabled={busy || !me} />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
