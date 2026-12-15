// Shared by the Time Tracker page and the timer in the top bar.

// Fired when a timer starts, stops or changes, so the other one refreshes.
export const TIMER_CHANGED = 'rtm:timer-changed';
export const announceTimerChanged = () => window.dispatchEvent(new Event(TIMER_CHANGED));

export const secondsSince = (iso) =>
  (iso ? Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000)) : 0);

const pad = (n) => String(n).padStart(2, '0');

// 3725 -> "1:02:05"
export function formatClock(secs) {
  const s = Math.max(0, Math.floor(secs || 0));
  return `${Math.floor(s / 3600)}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}

// 3725 -> "1h 2m", 2700 -> "45m", 30 -> "30s", 0 -> "0m"
export function formatDuration(secs) {
  const s = Math.max(0, Math.floor(secs || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h && m) return `${h}h ${m}m`;
  if (h) return `${h}h`;
  if (m) return `${m}m`;
  return s ? `${s}s` : '0m';
}

// Seconds an entry counts right now; a running timer keeps growing.
export const entrySeconds = (e) => (e?.is_running ? secondsSince(e.start_time) : (e?.duration || 0));

// What to call an entry when it has no description.
export const entryLabel = (e) => e?.description || e?.task_title || e?.project_name || 'No description';
