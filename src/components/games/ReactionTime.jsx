import { useEffect, useRef, useState } from 'react';
import { BLUE, BLUE_DARK, SOFT, SOFT_BORDER, beep, randInt } from './gameKit';

const ROUNDS = 5;

export default function ReactionTime({ onFinish }) {
  const [phase, setPhase] = useState('ready'); // ready | waiting | go | early | shown | done
  const [rounds, setRounds] = useState([]);
  const timer = useRef(null);
  const goAt = useRef(0);
  const panelRef = useRef(null);

  useEffect(() => { panelRef.current?.focus(); return () => clearTimeout(timer.current); }, []);

  const startRound = () => {
    setPhase('waiting');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      goAt.current = performance.now();
      setPhase('go');
    }, randInt(1200, 3600));
  };

  const press = () => {
    if (phase === 'done') return;
    if (phase === 'waiting') {
      clearTimeout(timer.current);
      setPhase('early');
      beep('bad');
      return;
    }
    if (phase === 'go') {
      const ms = Math.max(80, Math.round(performance.now() - goAt.current));
      const next = [...rounds, ms];
      setRounds(next);
      beep('good');
      if (next.length === ROUNDS) {
        setPhase('done');
        setTimeout(() => onFinish({ rounds: next }), 900);
      } else {
        setPhase('shown');
      }
      return;
    }
    startRound();
  };

  const last = rounds[rounds.length - 1];
  const average = rounds.length ? Math.round(rounds.reduce((a, b) => a + b, 0) / rounds.length) : null;
  const look = {
    ready: { bg: SOFT, color: 'var(--text)', big: 'Ready?', small: 'Click here or press Space to start round 1.' },
    waiting: { bg: 'var(--bg3)', color: 'var(--text2)', big: 'Wait for blue…', small: 'Don’t click yet.' },
    go: { bg: BLUE, color: '#fff', big: 'Click!', small: '' },
    early: { bg: SOFT, color: BLUE_DARK, big: 'Too soon!', small: 'Wait for the blue. Click to try this round again.' },
    shown: { bg: SOFT, color: 'var(--text)', big: `${last} ms`, small: `Round ${rounds.length} of ${ROUNDS} done. Click for the next round.` },
    done: { bg: SOFT, color: 'var(--text)', big: `${average} ms`, small: 'Average of five rounds.' },
  }[phase];

  return (
    <div style={{ display: 'grid', gap: 18, width: '100%', maxWidth: 640, margin: '0 auto' }} data-game="reaction">
      <button ref={panelRef} type="button" data-phase={phase}
        onPointerDown={e => { if (e.button === 0) { e.preventDefault(); press(); } }}
        onKeyDown={e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) press(); } }}
        aria-live="assertive" aria-label={`${look.big} ${look.small}`}
        style={{
          width: '100%', height: 'clamp(240px, 42vh, 360px)', borderRadius: 22, border: `2px solid ${phase === 'go' ? BLUE_DARK : SOFT_BORDER}`,
          background: look.bg, color: look.color, cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          gap: 10, fontFamily: 'inherit', userSelect: 'none', touchAction: 'manipulation', transition: 'none',
        }}>
        <span style={{ fontSize: 'clamp(34px, 7vw, 56px)', fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>{look.big}</span>
        {look.small && <span style={{ fontSize: 14, opacity: 0.85 }}>{look.small}</span>}
      </button>
      <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
        {Array.from({ length: ROUNDS }, (_, i) => (
          <span key={i} style={{ minWidth: 76, padding: '8px 10px', borderRadius: 10, textAlign: 'center', fontSize: 13, fontWeight: 700, fontVariantNumeric: 'tabular-nums', background: rounds[i] ? SOFT : 'var(--bg3)', color: rounds[i] ? BLUE_DARK : 'var(--text3)', border: `1px solid ${rounds[i] ? SOFT_BORDER : 'var(--border)'}` }}>
            {rounds[i] ? `${rounds[i]} ms` : `Round ${i + 1}`}
          </span>
        ))}
      </div>
      {average && phase !== 'done' && <div style={{ textAlign: 'center', fontSize: 13, color: 'var(--text3)' }}>Average so far: <strong style={{ color: 'var(--text)' }}>{average} ms</strong></div>}
    </div>
  );
}
