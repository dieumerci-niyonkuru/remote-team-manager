import { useEffect, useRef, useState } from 'react';
import { Brain, Calculator, Keyboard, Shuffle, Zap } from 'lucide-react';

export const BLUE = '#1976D2';
export const BLUE_DARK = '#0D47A1';
export const BLUE_LIGHT = '#42A5F5';
export const SOFT = 'rgba(25,118,210,0.08)';
export const SOFT_BORDER = 'rgba(25,118,210,0.22)';

// The five games. The server works out the score from `detail`; `points`
// here only shows the same number straight away.
export const GAMES = [
  {
    key: 'memory', name: 'Memory Match', Icon: Brain, better: 'higher', unit: 'pts',
    tagline: 'Flip cards and find all eight pairs.',
    how: ['Turn over two cards at a time.', 'Matching pairs stay face up.', 'Fewer moves and less time give more points.'],
    length: 'About a minute',
  },
  {
    key: 'math', name: 'Quick Math', Icon: Calculator, better: 'higher', unit: 'correct',
    tagline: 'Answer as many sums as you can in 60 seconds.',
    how: ['Type the answer. Right answers go through on their own.', 'Press Enter to give up on one and see the answer.', 'Sums get harder as you go.'],
    length: '60 seconds',
  },
  {
    key: 'words', name: 'Word Scramble', Icon: Shuffle, better: 'higher', unit: 'words',
    tagline: 'Unscramble work words before the clock runs out.',
    how: ['Type the word the letters make.', 'Right answers go through on their own.', 'Stuck? Skip it, or ask for the first letter.'],
    length: '60 seconds',
  },
  {
    key: 'reaction', name: 'Reaction Time', Icon: Zap, better: 'lower', unit: 'ms',
    tagline: 'Click the moment the panel turns blue.',
    how: ['Wait for the panel to turn blue, then click or press Space.', 'Clicking too early restarts that round.', 'Your score is the average of five rounds. Lower is better.'],
    length: 'Five rounds',
  },
  {
    key: 'typing', name: 'Typing Sprint', Icon: Keyboard, better: 'higher', unit: 'WPM',
    tagline: 'Type the sentences as fast and accurately as you can.',
    how: ['Type the text shown. Mistakes turn red; fix them with Backspace.', 'You have 30 seconds.', 'Only correct letters count toward your speed.'],
    length: '30 seconds',
  },
];
export const GAME_BY_KEY = Object.fromEntries(GAMES.map(g => [g.key, g]));

export function scoreText(key, score) {
  if (score === null || score === undefined) return '—';
  const unit = GAME_BY_KEY[key]?.unit;
  if (unit === 'correct') return `${score} correct`;
  if (unit === 'words') return `${score} word${score === 1 ? '' : 's'}`;
  return `${score} ${unit}`;
}

export function detailText(key, detail = {}) {
  switch (key) {
    case 'memory': return `${detail.moves} moves · ${clock(detail.seconds)}`;
    case 'math': return `${detail.correct} right · ${detail.wrong} missed`;
    case 'words': return `${detail.correct} solved · ${detail.skipped} skipped`;
    case 'reaction': return `best ${detail.best_ms} ms`;
    case 'typing': return `${detail.accuracy}% accurate`;
    default: return '';
  }
}

export const memoryPoints = (moves, seconds) => Math.max(50, 1000 - (moves - 8) * 20 - seconds * 4);
export const clock = (s) => `${Math.floor((s || 0) / 60)}:${String(Math.floor((s || 0) % 60)).padStart(2, '0')}`;

export function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const randInt = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));

// Small sounds made in the browser (no files). Off unless turned on.
const SOUND_KEY = 'rtm-games-sound';
export const soundOn = () => { try { return localStorage.getItem(SOUND_KEY) === 'on'; } catch { return false; } };
export const setSound = (on) => { try { localStorage.setItem(SOUND_KEY, on ? 'on' : 'off'); } catch { /* ignore */ } };
let audio = null;
export function beep(kind = 'good') {
  if (!soundOn()) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    const tones = { good: [660, 0.09], bad: [220, 0.14], tick: [880, 0.04], done: [523, 0.25] };
    const [freq, length] = tones[kind] || tones.good;
    osc.frequency.value = freq;
    osc.type = 'sine';
    gain.gain.setValueAtTime(0.06, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + length);
    osc.connect(gain).connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + length);
  } catch { /* no sound available */ }
}

// Seconds left in a timed game; starts when the game appears and calls
// onEnd once at zero.
export function useGameClock(total, onEnd) {
  const [left, setLeft] = useState(total);
  const endRef = useRef(onEnd);
  endRef.current = onEnd;
  useEffect(() => {
    const started = performance.now();
    const timer = setInterval(() => {
      const remaining = Math.max(0, total - (performance.now() - started) / 1000);
      setLeft(remaining);
      if (remaining <= 0) { clearInterval(timer); endRef.current?.(); }
    }, 100);
    return () => clearInterval(timer);
  }, [total]);
  return left;
}
