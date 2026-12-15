import { useEffect, useRef, useState } from 'react';
import { Lightbulb, SkipForward } from 'lucide-react';
import { BLUE, BLUE_DARK, SOFT, SOFT_BORDER, beep, shuffle, useGameClock } from './gameKit';
import TimeBar from './TimeBar';

const TOTAL = 60;
const WORDS = {
  'At work': ['meeting', 'deadline', 'project', 'budget', 'report', 'agenda', 'invoice', 'contract', 'office', 'desk',
    'coffee', 'payroll', 'holiday', 'client', 'vendor', 'policy', 'ticket', 'summary', 'minutes', 'proposal'],
  Planning: ['sprint', 'roadmap', 'backlog', 'milestone', 'priority', 'schedule', 'workflow', 'calendar', 'strategy',
    'goal', 'launch', 'release', 'review', 'planning', 'forecast', 'timeline', 'estimate', 'checklist'],
  Tech: ['laptop', 'browser', 'password', 'database', 'server', 'network', 'keyboard', 'monitor', 'update', 'upload',
    'download', 'security', 'backup', 'website', 'software', 'printer', 'wireless', 'settings'],
  People: ['teamwork', 'mentor', 'manager', 'partner', 'intern', 'feedback', 'training', 'hiring', 'interview',
    'onboarding', 'standup', 'kudos', 'leader', 'support', 'customer', 'colleague', 'workshop'],
};
const ALL = Object.entries(WORDS).flatMap(([hint, words]) => words.map(word => ({ word, hint })));

function scramble(word) {
  for (let i = 0; i < 12; i++) {
    const s = shuffle(word.split('')).join('');
    if (s !== word) return s;
  }
  return word.split('').reverse().join('');
}

export default function WordScramble({ onFinish }) {
  const [deck] = useState(() => shuffle(ALL));
  const [index, setIndex] = useState(0);
  const [letters, setLetters] = useState(() => scramble(deck[0].word));
  const [guess, setGuess] = useState('');
  const [hint, setHint] = useState(false);
  const [solved, setSolved] = useState(0);
  const [skipped, setSkipped] = useState(0);
  const [last, setLast] = useState(null);
  const tally = useRef({ correct: 0, skipped: 0 });
  const finished = useRef(false);
  const inputRef = useRef(null);
  const left = useGameClock(TOTAL, () => {
    if (finished.current) return;
    finished.current = true;
    beep('done');
    onFinish({ ...tally.current });
  });
  const current = deck[index % deck.length];

  useEffect(() => { inputRef.current?.focus(); }, []);

  const advance = () => {
    const next = index + 1;
    setIndex(next);
    setLetters(scramble(deck[next % deck.length].word));
    setGuess('');
    setHint(false);
    inputRef.current?.focus();
  };

  const onChange = (value) => {
    if (left <= 0) return;
    const clean = value.replace(/[^a-zA-Z]/g, '').slice(0, 14);
    setGuess(clean);
    if (clean.toLowerCase() === current.word) {
      tally.current.correct += 1;
      setSolved(tally.current.correct);
      setLast({ word: current.word, solved: true });
      beep('good');
      advance();
    }
  };

  const skip = () => {
    if (left <= 0) return;
    tally.current.skipped += 1;
    setSkipped(tally.current.skipped);
    setLast({ word: current.word, solved: false });
    beep('bad');
    advance();
  };

  return (
    <div style={{ display: 'grid', gap: 20, justifyItems: 'center', width: '100%', maxWidth: 560, margin: '0 auto' }} data-game="words">
      <TimeBar left={left} total={TOTAL} />
      <div style={{ fontSize: 12, fontWeight: 700, color: BLUE, textTransform: 'uppercase', letterSpacing: '0.08em' }}>{current.hint}</div>
      <div aria-label={`Scrambled letters: ${letters.toUpperCase().split('').join(' ')}`} data-scrambled={letters}
        style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
        {letters.toUpperCase().split('').map((ch, i) => (
          <span key={`${index}-${i}`} style={{ width: 44, height: 50, borderRadius: 10, background: `linear-gradient(180deg, ${BLUE} 0%, ${BLUE_DARK} 100%)`, color: '#fff', fontSize: 24, fontWeight: 800, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 3px 8px rgba(13,71,161,0.25)' }}>
            {ch}
          </span>
        ))}
      </div>
      <div style={{ fontSize: 13, color: 'var(--text3)', minHeight: 18 }}>
        {hint ? <>Starts with <strong style={{ color: 'var(--text)' }}>{current.word[0].toUpperCase()}</strong> · {current.word.length} letters</> : `${current.word.length} letters`}
      </div>
      <input ref={inputRef} value={guess} onChange={e => onChange(e.target.value)} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
        aria-label="Your word" id="game-word" disabled={left <= 0}
        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); skip(); } }}
        style={{ width: 'min(100%, 320px)', textAlign: 'center', fontSize: 26, fontWeight: 800, letterSpacing: '0.12em', textTransform: 'uppercase', padding: '10px 12px', borderRadius: 14, border: `2px solid ${BLUE}`, outline: 'none', background: 'var(--bg2)', color: 'var(--text)', fontFamily: 'inherit', boxSizing: 'border-box' }} />
      <div style={{ display: 'flex', gap: 8 }}>
        <button type="button" onClick={() => { setHint(true); inputRef.current?.focus(); }} disabled={hint}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 14px', borderRadius: 10, border: `1px solid ${SOFT_BORDER}`, background: SOFT, color: BLUE_DARK, fontWeight: 600, fontSize: 13, cursor: hint ? 'default' : 'pointer', opacity: hint ? 0.55 : 1, fontFamily: 'inherit' }}>
          <Lightbulb size={14} /> First letter
        </button>
        <button type="button" onClick={skip} data-skip
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 14px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--text2)', fontWeight: 600, fontSize: 13, cursor: 'pointer', fontFamily: 'inherit' }}>
          <SkipForward size={14} /> Skip
        </button>
      </div>
      <div aria-live="polite" style={{ display: 'flex', gap: 22, fontSize: 14, color: 'var(--text2)' }}>
        <span>Solved: <strong style={{ color: BLUE, fontSize: 18 }}>{solved}</strong></span>
        <span>Skipped: <strong style={{ color: 'var(--text)', fontSize: 18 }}>{skipped}</strong></span>
      </div>
      {last && (
        <div style={{ fontSize: 12.5, color: 'var(--text3)' }}>
          {last.solved ? 'Got it: ' : 'The word was '}<strong style={{ color: 'var(--text)' }}>{last.word}</strong>
        </div>
      )}
    </div>
  );
}
