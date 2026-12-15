import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Square, Timer } from 'lucide-react';
import { useStore } from '../../store';
import { timeTracker } from '../../services/api';
import errorText from '../../utils/errorText';
import {
  TIMER_CHANGED, announceTimerChanged, entryLabel, formatClock, secondsSince,
} from '../../utils/timeTracking';

const REMINDER_CHECK_MS = 5 * 60 * 1000;

// The timer in the top bar: start one from any page, see it running, stop it.
// While the app is open it also asks the server every few minutes whether a
// time reminder is due (they arrive as normal notifications).
export default function TimerChip() {
  const { activeWorkspace } = useStore();
  const wid = activeWorkspace?.id;
  const canTrack = !!activeWorkspace && activeWorkspace.role !== 'viewer';
  const navigate = useNavigate();
  const [running, setRunning] = useState(null);
  const [busy, setBusy] = useState(false);
  const [, setTick] = useState(0);

  const load = useCallback(async () => {
    try {
      const res = await timeTracker.current();
      setRunning(res.data || null);
    } catch { /* keep what we had */ }
  }, []);

  useEffect(() => {
    load();
    const every = setInterval(load, 60000);
    window.addEventListener(TIMER_CHANGED, load);
    window.addEventListener('focus', load);
    return () => {
      clearInterval(every);
      window.removeEventListener(TIMER_CHANGED, load);
      window.removeEventListener('focus', load);
    };
  }, [load]);

  useEffect(() => {
    if (!running) return undefined;
    const t = setInterval(() => setTick(n => n + 1), 1000);
    return () => clearInterval(t);
  }, [running]);

  useEffect(() => {
    if (!wid) return undefined;
    const check = () => timeTracker.reminders(wid).catch(() => {});
    const first = setTimeout(check, 8000);
    const every = setInterval(check, REMINDER_CHECK_MS);
    return () => { clearTimeout(first); clearInterval(every); };
  }, [wid]);

  const stop = async () => {
    setBusy(true);
    try {
      const res = await timeTracker.stop();
      setRunning(null);
      toast.success(res.message || 'Timer stopped.');
      announceTimerChanged();
    } catch (err) {
      toast.error(errorText(err));
      load();
    } finally {
      setBusy(false);
    }
  };

  const start = async () => {
    if (!wid) return;
    setBusy(true);
    try {
      const res = await timeTracker.start({ workspace: wid });
      setRunning(res.data);
      toast.success('Timer started. Add what you’re working on in Time Tracker.');
      announceTimerChanged();
    } catch (err) {
      toast.error(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  if (running) {
    const what = entryLabel(running);
    return (
      <div data-timer-chip="running" role="group" aria-label="Running timer"
        style={{ display: 'flex', alignItems: 'center', height: 34, borderRadius: 10, border: '1px solid rgba(25,118,210,0.35)', background: 'rgba(25,118,210,0.08)', overflow: 'hidden' }}>
        <style>{`@keyframes ttChipPulse{0%,100%{opacity:1}50%{opacity:.35}}@media (prefers-reduced-motion: reduce){[data-timer-dot]{animation:none!important}}`}</style>
        <button onClick={() => navigate('/time-tracker')} title={`${what} · open Time Tracker`}
          style={{ display: 'flex', alignItems: 'center', gap: 7, height: '100%', padding: '0 8px 0 10px', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text)', fontFamily: 'inherit' }}>
          <span data-timer-dot style={{ width: 7, height: 7, borderRadius: '50%', background: '#1976D2', animation: 'ttChipPulse 1.6s ease-in-out infinite' }} />
          <span style={{ fontSize: 13, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: 'var(--brand)' }}>{formatClock(secondsSince(running.start_time))}</span>
          <span className="topbar-hide-mobile" style={{ fontSize: 12, color: 'var(--text2)', maxWidth: 150, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{what}</span>
        </button>
        <button onClick={stop} disabled={busy} aria-label="Stop timer" title="Stop timer"
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 32, height: '100%', border: 'none', borderLeft: '1px solid rgba(25,118,210,0.25)', background: 'none', cursor: busy ? 'default' : 'pointer', color: '#0D47A1' }}>
          <Square size={11} fill="currentColor" />
        </button>
      </div>
    );
  }

  if (!canTrack) return null;
  return (
    <button onClick={start} disabled={busy} data-timer-chip="idle" aria-label="Start a timer" title="Start a timer"
      style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 34, height: 34, borderRadius: 10, border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--text2)', cursor: busy ? 'default' : 'pointer' }}>
      <Timer size={16} />
    </button>
  );
}
