import { useState, useEffect, useRef, useCallback } from 'react';
import { Timer, Play, Pause, RotateCcw, Coffee, Brain, Zap, Trophy, Volume2, VolumeX } from 'lucide-react';

const LS_KEY = 'rtm-focus-timer';

const PRESETS = [
  { label: 'Focus', minutes: 25, icon: <Brain size={12} />, color: '#ef4444' },
  { label: 'Short Break', minutes: 5, icon: <Coffee size={12} />, color: '#10b981' },
  { label: 'Long Break', minutes: 15, icon: <Coffee size={12} />, color: '#3b82f6' },
  { label: 'Deep Work', minutes: 50, icon: <Zap size={12} />, color: '#8b5cf6' },
];

const getSavedStats = () => {
  try {
    const data = JSON.parse(localStorage.getItem(LS_KEY) || '{}');
    const today = new Date().toISOString().split('T')[0];
    if (data.date !== today) return { date: today, sessions: 0, totalMinutes: 0 };
    return data;
  } catch { return { date: new Date().toISOString().split('T')[0], sessions: 0, totalMinutes: 0 }; }
};

export default function FocusTimer() {
  const [preset, setPreset] = useState(0);
  const [timeLeft, setTimeLeft] = useState(PRESETS[0].minutes * 60);
  const [running, setRunning] = useState(false);
  const [stats, setStats] = useState(getSavedStats);
  const [soundOn, setSoundOn] = useState(true);
  const intervalRef = useRef(null);
  const audioRef = useRef(null);

  useEffect(() => {
    if (!running) return;
    intervalRef.current = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          clearInterval(intervalRef.current);
          setRunning(false);
          handleComplete();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(intervalRef.current);
  }, [running]);

  const handleComplete = useCallback(() => {
    if (soundOn) {
      try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain); gain.connect(ctx.destination);
        osc.frequency.value = 800; gain.gain.value = 0.3;
        osc.start(); osc.stop(ctx.currentTime + 0.3);
        setTimeout(() => { const o2 = ctx.createOscillator(); const g2 = ctx.createGain(); o2.connect(g2); g2.connect(ctx.destination); o2.frequency.value = 1000; g2.gain.value = 0.3; o2.start(); o2.stop(ctx.currentTime + 0.3); }, 400);
      } catch {}
    }

    if (preset === 0 || preset === 3) {
      const updated = {
        ...stats,
        sessions: stats.sessions + 1,
        totalMinutes: stats.totalMinutes + PRESETS[preset].minutes,
      };
      setStats(updated);
      try { localStorage.setItem(LS_KEY, JSON.stringify(updated)); } catch {}
    }
  }, [soundOn, preset, stats]);

  const selectPreset = (i) => {
    setPreset(i);
    setTimeLeft(PRESETS[i].minutes * 60);
    setRunning(false);
    if (intervalRef.current) clearInterval(intervalRef.current);
  };

  const toggleTimer = () => setRunning(!running);

  const resetTimer = () => {
    setRunning(false);
    if (intervalRef.current) clearInterval(intervalRef.current);
    setTimeLeft(PRESETS[preset].minutes * 60);
  };

  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;
  const total = PRESETS[preset].minutes * 60;
  const progress = ((total - timeLeft) / total) * 100;
  const circumference = 2 * Math.PI * 54;
  const dashoffset = circumference - (progress / 100) * circumference;

  return (
    <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Timer size={16} style={{ color: 'var(--brand)' }} />
          <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>Focus Timer</span>
        </div>
        <button onClick={() => setSoundOn(!soundOn)}
          style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 4 }}>
          {soundOn ? <Volume2 size={13} /> : <VolumeX size={13} />}
        </button>
      </div>

      {/* Presets */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 16 }}>
        {PRESETS.map((p, i) => (
          <button key={i} onClick={() => selectPreset(i)}
            style={{
              flex: 1, padding: '6px 4px', borderRadius: 8, cursor: 'pointer', textAlign: 'center', transition: '0.15s',
              border: preset === i ? `1px solid ${p.color}` : '1px solid var(--border)',
              background: preset === i ? `${p.color}10` : 'var(--bg3)',
              color: preset === i ? p.color : 'var(--text3)',
            }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 3, fontSize: 10, fontWeight: 600 }}>
              {p.icon} {p.label}
            </div>
            <div style={{ fontSize: 9, marginTop: 2 }}>{p.minutes}m</div>
          </button>
        ))}
      </div>

      {/* Timer Ring */}
      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 16 }}>
        <div style={{ position: 'relative', width: 120, height: 120 }}>
          <svg width={120} height={120} style={{ transform: 'rotate(-90deg)' }}>
            <circle cx={60} cy={60} r={54} fill="none" stroke="var(--bg3)" strokeWidth={5} />
            <circle cx={60} cy={60} r={54} fill="none" stroke={PRESETS[preset].color} strokeWidth={5}
              strokeDasharray={circumference} strokeDashoffset={dashoffset} strokeLinecap="round"
              style={{ transition: 'stroke-dashoffset 0.5s ease' }} />
          </svg>
          <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
            <span style={{ fontSize: 28, fontWeight: 800, color: 'var(--text)', fontVariantNumeric: 'tabular-nums' }}>
              {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
            </span>
            <span style={{ fontSize: 10, color: PRESETS[preset].color, fontWeight: 600 }}>{PRESETS[preset].label}</span>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginBottom: 14 }}>
        <button onClick={toggleTimer}
          style={{
            width: 44, height: 44, borderRadius: 12, border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: running ? 'rgba(239,68,68,0.1)' : PRESETS[preset].color, color: running ? '#ef4444' : '#fff',
            transition: '0.15s', boxShadow: running ? 'none' : `0 4px 12px ${PRESETS[preset].color}40`,
          }}>
          {running ? <Pause size={18} /> : <Play size={18} style={{ marginLeft: 2 }} />}
        </button>
        <button onClick={resetTimer}
          style={{ width: 44, height: 44, borderRadius: 12, border: '1px solid var(--border)', background: 'var(--bg3)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text3)' }}>
          <RotateCcw size={16} />
        </button>
      </div>

      {/* Daily Stats */}
      <div style={{ display: 'flex', gap: 8 }}>
        <div style={{ flex: 1, padding: '8px 10px', background: 'var(--bg3)', borderRadius: 8, textAlign: 'center' }}>
          <div style={{ fontSize: 16, fontWeight: 800, color: '#f59e0b' }}>{stats.sessions}</div>
          <div style={{ fontSize: 9, color: 'var(--text3)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 3 }}>
            <Trophy size={9} /> Sessions today
          </div>
        </div>
        <div style={{ flex: 1, padding: '8px 10px', background: 'var(--bg3)', borderRadius: 8, textAlign: 'center' }}>
          <div style={{ fontSize: 16, fontWeight: 800, color: '#10b981' }}>{stats.totalMinutes}m</div>
          <div style={{ fontSize: 9, color: 'var(--text3)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 3 }}>
            <Zap size={9} /> Focus time
          </div>
        </div>
      </div>
    </div>
  );
}
