// How people say they're available: a status ("In a meeting", "On holiday")
// that can clear itself, being away, paused notifications and working hours.
// The words and icons here are used wherever a person is shown. Icons, not
// emoji, so statuses look like the rest of RemoTeam.
import { Bus, CalendarClock, Coffee, Headphones, House, MessageCircle, Thermometer, TreePalm } from 'lucide-react';

export const STATUS_ICONS = {
  meeting: { Icon: CalendarClock, label: 'In a meeting' },
  commuting: { Icon: Bus, label: 'Commuting' },
  lunch: { Icon: Coffee, label: 'At lunch' },
  focus: { Icon: Headphones, label: 'Focusing' },
  sick: { Icon: Thermometer, label: 'Out sick' },
  holiday: { Icon: TreePalm, label: 'On holiday' },
  remote: { Icon: House, label: 'Working remotely' },
};
export const StatusIconFallback = MessageCircle;
export const statusIcon = key => STATUS_ICONS[key]?.Icon || StatusIconFallback;

export const STATUS_PRESETS = [
  { icon: 'meeting', text: 'In a meeting', clear: '1h' },
  { icon: 'commuting', text: 'Commuting', clear: '30m' },
  { icon: 'lunch', text: 'At lunch', clear: '1h' },
  { icon: 'focus', text: 'Focusing', clear: '2h' },
  { icon: 'sick', text: 'Out sick', clear: 'today' },
  { icon: 'holiday', text: 'On holiday', clear: 'never' },
  { icon: 'remote', text: 'Working remotely', clear: 'today' },
];

export const CLEAR_AFTER = [
  { key: 'never', label: 'Don’t clear' },
  { key: '30m', label: '30 minutes' },
  { key: '1h', label: '1 hour' },
  { key: '2h', label: '2 hours' },
  { key: '4h', label: '4 hours' },
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'This week' },
];

export const PAUSE_FOR = [
  { key: '30m', label: 'For 30 minutes' },
  { key: '1h', label: 'For 1 hour' },
  { key: '2h', label: 'For 2 hours' },
  { key: 'tomorrow', label: 'Until tomorrow' },
  { key: 'next_week', label: 'Until next week' },
];

const MIN = 60000;

// The moment a "clear after" or "pause for" choice ends, in this browser's
// time: 'today' ends at midnight, 'week' at the start of Monday, 'tomorrow'
// and 'next_week' at the start of the working day (9:00, or the person's own
// start time). null for 'never'.
export function untilFor(key, { startTime = '09:00', now = new Date() } = {}) {
  const at = new Date(now);
  const [h, m] = String(startTime || '09:00').split(':').map(Number);
  const dayStart = d => { d.setHours(Number.isFinite(h) ? h : 9, Number.isFinite(m) ? m : 0, 0, 0); return d; };
  const nextMonday = d => { const add = ((8 - d.getDay()) % 7) || 7; d.setDate(d.getDate() + add); return d; };
  switch (key) {
    case '30m': return new Date(now.getTime() + 30 * MIN);
    case '1h': return new Date(now.getTime() + 60 * MIN);
    case '2h': return new Date(now.getTime() + 120 * MIN);
    case '4h': return new Date(now.getTime() + 240 * MIN);
    case 'today': at.setHours(24, 0, 0, 0); return at;
    case 'week': { const d = nextMonday(at); d.setHours(0, 0, 0, 0); return d; }
    case 'tomorrow': at.setDate(at.getDate() + 1); return dayStart(at);
    case 'next_week': return dayStart(nextMonday(at));
    default: return null;
  }
}

const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

// "3:30 PM", "tomorrow at 9:00 AM", "Monday at 9:00 AM", "Jan 4 at 9:00 AM".
export function whenText(value, now = new Date()) {
  if (!value) return '';
  const d = new Date(value);
  const time = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  if (sameDay(d, now)) return time;
  const tomorrow = new Date(now); tomorrow.setDate(now.getDate() + 1);
  if (sameDay(d, tomorrow)) return `tomorrow at ${time}`;
  if (d - now < 6 * 86400000) return `${d.toLocaleDateString(undefined, { weekday: 'long' })} at ${time}`;
  return `${d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} at ${time}`;
}

// '09:00' → '9:00 AM' (or '09:00' where the browser uses a 24-hour clock).
export function clockText(hhmm) {
  if (!hhmm) return '';
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date(2000, 0, 1, h, m);
  return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

export const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']; // ISO 1-7

// '12345' → 'Mon–Fri'; '1234567' → 'Every day'; '135' → 'Mon, Wed, Fri'.
export function daysText(days = '') {
  const list = [...new Set(String(days).split(''))].map(Number).filter(n => n >= 1 && n <= 7).sort();
  if (!list.length) return 'No days';
  if (list.length === 7) return 'Every day';
  const run = list.every((n, i) => i === 0 || n === list[i - 1] + 1);
  if (run && list.length >= 3) return `${DAY_NAMES[list[0] - 1]}–${DAY_NAMES[list[list.length - 1] - 1]}`;
  return list.map(n => DAY_NAMES[n - 1]).join(', ');
}

export function hoursText(work) {
  if (!work?.start || !work?.end) return '';
  return `${daysText(work.days)}, ${clockText(work.start)} – ${clockText(work.end)}`;
}

export const PRESENCE_LABEL = { online: 'Active', away: 'Away', offline: 'Offline' };

// A workspace member's presence: what the member list said when it loaded
// (status line, working hours), with who is here now from the live roster.
// `live` maps user id to roster entry; once it has arrived it always includes
// you, so anyone missing from it is offline.
export function mergePresence(member, live) {
  const base = member?.presence || { status: member?.is_online ? 'online' : 'offline' };
  const now = live?.get(member?.user?.id);
  if (now) {
    return { ...base, status: now.status, status_text: now.status_text ?? base.status_text, status_icon: now.status_icon ?? base.status_icon, paused: now.paused ?? base.paused };
  }
  return { ...base, status: live?.size ? 'offline' : (base.status || 'offline') };
}

// The line under a name: what they're doing and whether they'll see messages.
export function availabilityText(p, now = new Date()) {
  if (!p) return '';
  const bits = [PRESENCE_LABEL[p.status] || 'Offline'];
  if (p.paused) bits.push(p.notifications_paused_until ? `notifications paused until ${whenText(p.notifications_paused_until, now)}` : 'notifications paused');
  if (p.working_now === false) bits.push('outside working hours');
  return bits.join(' · ');
}

export const browserTimeZone = () => {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch { return ''; }
};
