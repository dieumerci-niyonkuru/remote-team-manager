import { useEffect, useMemo, useRef, useState } from 'react';
import { BLUE, SOFT, beep, shuffle, useGameClock } from './gameKit';
import TimeBar from './TimeBar';

const TOTAL = 30;
const SENTENCES = [
  'Good teams write things down, share what they learn and ask for help early.',
  'Before the meeting ends, agree on who does what and by when.',
  'A short break can make a long afternoon feel lighter and more focused.',
  'Clear goals turn a busy week into a productive one.',
  'Send the draft today; feedback will make it better tomorrow.',
  'Remote work runs on trust, clear notes and kind messages.',
  'Plan the day around the three tasks that matter most.',
  'Celebrate small wins with the team, because they add up quickly.',
  'Every great project starts with a simple question and a blank page.',
  'Reply with the next step, not just a thumbs up.',
  'Keep meetings short, keep notes shared and keep promises small.',
  'The best time to update the plan is before it surprises anyone.',
  'Write the summary first, then fill in the details.',
  'A quiet hour of focus beats a whole day of switching tasks.',
];

export default function TypingSprint({ onFinish }) {
  const target = useMemo(() => shuffle(SENTENCES).join(' '), []);
  const [typed, setTyped] = useState('');
  const typedRef = useRef('');
  const finished = useRef(false);
  const inputRef = useRef(null);
  const boxRef = useRef(null);
  const startedAt = useRef(performance.now());

  const correctCount = (text) => {
    let n = 0;
    for (let i = 0; i < text.length; i++) if (text[i] === target[i]) n++;
    return n;
  };

  const left = useGameClock(TOTAL, () => {
    if (finished.current) return;
    finished.current = true;
    const text = typedRef.current;
    const right = correctCount(text);
    beep('done');
    onFinish({
      wpm: Math.round((right / 5) / (TOTAL / 60)),
      accuracy: text.length ? Math.round((right / text.length) * 100) : 0,
      chars: text.length,
    });
  });

  useEffect(() => { inputRef.current?.focus(); }, []);
  useEffect(() => {
    const caret = boxRef.current?.querySelector('[data-caret]');
    caret?.scrollIntoView({ block: 'nearest' });
  }, [typed]);

  const right = correctCount(typed);
  const elapsed = Math.max(1, (performance.now() - startedAt.current) / 1000);
  const liveWpm = Math.round((right / 5) / (elapsed / 60));
  const accuracy = typed.length ? Math.round((right / typed.length) * 100) : 100;

  return (
    <div style={{ display: 'grid', gap: 16, width: '100%', maxWidth: 760, margin: '0 auto' }} data-game="typing">
      <TimeBar left={left} total={TOTAL} />
      <div ref={boxRef} onClick={() => inputRef.current?.focus()} aria-hidden="true"
        style={{ height: 150, overflowY: 'auto', padding: '16px 18px', borderRadius: 16, background: SOFT, fontSize: 21, lineHeight: 1.75, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace', cursor: 'text', wordBreak: 'break-word' }}>
        {target.split('').map((ch, i) => {
          let style = { color: 'var(--text3)' };
          if (i < typed.length) {
            style = typed[i] === ch
              ? { color: 'var(--text)' }
              : { color: '#C62828', background: 'rgba(198,40,40,0.12)', borderRadius: 3, textDecoration: ch === ' ' ? 'none' : 'underline' };
          }
          const caret = i === typed.length;
          return (
            <span key={i} data-caret={caret ? '' : undefined}
              style={{ ...style, ...(caret ? { boxShadow: `inset 0 -3px 0 ${BLUE}`, color: 'var(--text)' } : null) }}>
              {ch}
            </span>
          );
        })}
      </div>
      <input ref={inputRef} value={typed} id="game-typing" aria-label="Type the text shown above" disabled={left <= 0}
        autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
        onPaste={e => e.preventDefault()} onDrop={e => e.preventDefault()}
        onChange={e => {
          if (left <= 0) return;
          const value = e.target.value.slice(0, target.length);
          if (value.length > typedRef.current.length) beep(value[value.length - 1] === target[value.length - 1] ? 'tick' : 'bad');
          typedRef.current = value;
          setTyped(value);
        }}
        placeholder="Start typing here…"
        style={{ width: '100%', fontSize: 17, padding: '12px 14px', borderRadius: 12, border: `2px solid ${BLUE}`, outline: 'none', background: 'var(--bg2)', color: 'var(--text)', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace', boxSizing: 'border-box' }} />
      <div aria-live="polite" style={{ display: 'flex', gap: 24, justifyContent: 'center', fontSize: 14, color: 'var(--text2)' }}>
        <span>Speed: <strong style={{ color: BLUE, fontSize: 18 }}>{typed ? liveWpm : 0}</strong> WPM</span>
        <span>Accuracy: <strong style={{ color: 'var(--text)', fontSize: 18 }}>{accuracy}%</strong></span>
      </div>
    </div>
  );
}
