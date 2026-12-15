import { useEffect, useRef, useState } from 'react';
import { BLUE, BLUE_DARK, SOFT, beep, randInt, useGameClock } from './gameKit';
import TimeBar from './TimeBar';

const TOTAL = 60;

function makeProblem(level) {
  const ops = level < 2 ? ['+', '−'] : level < 4 ? ['+', '−', '×'] : ['+', '−', '×', '÷'];
  const op = ops[randInt(0, ops.length - 1)];
  const span = 10 + level * 6;
  let a; let b; let answer;
  if (op === '+') { a = randInt(2, span); b = randInt(2, span); answer = a + b; }
  else if (op === '−') { a = randInt(5, span + 5); b = randInt(1, a); answer = a - b; }
  else if (op === '×') { a = randInt(2, Math.min(12, 4 + level)); b = randInt(2, 12); answer = a * b; }
  else { b = randInt(2, 9); answer = randInt(2, Math.min(12, 3 + level)); a = b * answer; }
  return { text: `${a} ${op} ${b}`, answer, id: Math.random() };
}

export default function QuickMath({ onFinish }) {
  const tally = useRef({ correct: 0, wrong: 0 });
  const finished = useRef(false);
  const [problem, setProblem] = useState(() => makeProblem(0));
  const [answer, setAnswer] = useState('');
  const [correct, setCorrect] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [streak, setStreak] = useState(0);
  const [flash, setFlash] = useState(null);
  const [missed, setMissed] = useState(null);
  const inputRef = useRef(null);
  const left = useGameClock(TOTAL, () => {
    if (finished.current) return;
    finished.current = true;
    beep('done');
    onFinish({ ...tally.current });
  });

  useEffect(() => { inputRef.current?.focus(); }, []);
  useEffect(() => {
    if (!flash) return undefined;
    const t = setTimeout(() => setFlash(null), 260);
    return () => clearTimeout(t);
  }, [flash]);

  const nextProblem = (solved) => setProblem(makeProblem(Math.floor(solved / 4)));

  const onChange = (value) => {
    if (left <= 0) return;
    const clean = value.replace(/[^0-9]/g, '').slice(0, 5);
    setAnswer(clean);
    if (clean !== '' && Number(clean) === problem.answer) {
      tally.current.correct += 1;
      setCorrect(tally.current.correct);
      setStreak(s => s + 1);
      setFlash('good');
      setMissed(null);
      beep('good');
      setAnswer('');
      nextProblem(tally.current.correct);
    }
  };

  const giveUp = () => {
    if (left <= 0) return;
    tally.current.wrong += 1;
    setWrong(tally.current.wrong);
    setStreak(0);
    setFlash('bad');
    setMissed(`${problem.text} = ${problem.answer}`);
    beep('bad');
    setAnswer('');
    nextProblem(tally.current.correct);
  };

  return (
    <div style={{ display: 'grid', gap: 22, justifyItems: 'center', width: '100%', maxWidth: 520, margin: '0 auto' }} data-game="math">
      <TimeBar left={left} total={TOTAL} />
      <div aria-live="polite" style={{
        width: '100%', padding: '28px 16px', borderRadius: 18, textAlign: 'center', transition: 'background .2s',
        background: flash === 'good' ? 'rgba(25,118,210,0.16)' : flash === 'bad' ? 'rgba(13,71,161,0.10)' : SOFT,
      }}>
        <div data-problem style={{ fontSize: 'clamp(36px, 8vw, 54px)', fontWeight: 800, color: 'var(--text)', letterSpacing: '0.02em', fontVariantNumeric: 'tabular-nums' }}>
          {problem.text} = ?
        </div>
        <div style={{ minHeight: 20, marginTop: 6, fontSize: 13, color: 'var(--text3)' }}>
          {missed ? <>Missed: <strong style={{ color: BLUE_DARK }}>{missed}</strong></> : streak >= 3 ? `${streak} in a row!` : ''}
        </div>
      </div>
      <input ref={inputRef} value={answer} onChange={e => onChange(e.target.value)} inputMode="numeric" pattern="[0-9]*" autoComplete="off"
        aria-label="Your answer" id="game-answer" disabled={left <= 0}
        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); giveUp(); } }}
        style={{ width: 200, textAlign: 'center', fontSize: 32, fontWeight: 800, padding: '10px 12px', borderRadius: 14, border: `2px solid ${BLUE}`, outline: 'none', background: 'var(--bg2)', color: 'var(--text)', fontFamily: 'inherit', boxSizing: 'border-box' }} />
      <div style={{ display: 'flex', gap: 24, fontSize: 14, color: 'var(--text2)' }}>
        <span>Right: <strong style={{ color: BLUE, fontSize: 18 }}>{correct}</strong></span>
        <span>Missed: <strong style={{ color: 'var(--text)', fontSize: 18 }}>{wrong}</strong></span>
      </div>
      <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text3)' }}>Right answers go through on their own. Enter skips and shows the answer.</p>
    </div>
  );
}
