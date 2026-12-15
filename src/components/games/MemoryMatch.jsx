import { useEffect, useRef, useState } from 'react';
import { Briefcase, Calendar, Check, Coffee, Headphones, Laptop, Lightbulb, Plane, Rocket } from 'lucide-react';
import { BLUE, BLUE_DARK, SOFT, SOFT_BORDER, beep, clock, memoryPoints, shuffle } from './gameKit';

const PICTURES = [
  { key: 'coffee', Icon: Coffee, label: 'coffee cup' },
  { key: 'rocket', Icon: Rocket, label: 'rocket' },
  { key: 'laptop', Icon: Laptop, label: 'laptop' },
  { key: 'calendar', Icon: Calendar, label: 'calendar' },
  { key: 'idea', Icon: Lightbulb, label: 'light bulb' },
  { key: 'briefcase', Icon: Briefcase, label: 'briefcase' },
  { key: 'headphones', Icon: Headphones, label: 'headphones' },
  { key: 'plane', Icon: Plane, label: 'plane' },
];

export default function MemoryMatch({ onFinish }) {
  const [cards] = useState(() => shuffle([...PICTURES, ...PICTURES]).map((c, i) => ({ ...c, id: i })));
  const [open, setOpen] = useState([]);
  const [matched, setMatched] = useState(() => new Set());
  const [moves, setMoves] = useState(0);
  const [startedAt, setStartedAt] = useState(null);
  const [endedAt, setEndedAt] = useState(null);
  const [now, setNow] = useState(Date.now());
  const busy = useRef(false);

  useEffect(() => {
    if (!startedAt || endedAt) return undefined;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [startedAt, endedAt]);

  const seconds = startedAt ? Math.floor(((endedAt || now) - startedAt) / 1000) : 0;

  const flip = (card) => {
    if (busy.current || endedAt || matched.has(card.key) || open.includes(card.id)) return;
    const start = startedAt || Date.now();
    if (!startedAt) setStartedAt(start);
    const next = [...open, card.id];
    setOpen(next);
    if (next.length < 2) { beep('tick'); return; }
    const totalMoves = moves + 1;
    setMoves(totalMoves);
    const [a, b] = next.map(id => cards[id]);
    if (a.key === b.key) {
      const found = new Set(matched);
      found.add(a.key);
      setMatched(found);
      setOpen([]);
      beep('good');
      if (found.size === PICTURES.length) {
        const end = Date.now();
        setEndedAt(end);
        beep('done');
        const secs = Math.max(4, Math.round((end - start) / 1000));
        setTimeout(() => onFinish({ moves: totalMoves, seconds: secs }), 700);
      }
    } else {
      busy.current = true;
      setTimeout(() => { setOpen([]); busy.current = false; }, 750);
    }
  };

  const stat = (label, value) => (
    <div style={{ textAlign: 'center', minWidth: 70 }}>
      <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{label}</div>
      <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', fontVariantNumeric: 'tabular-nums' }}>{value}</div>
    </div>
  );

  return (
    <div style={{ display: 'grid', gap: 18, justifyItems: 'center' }} data-game="memory">
      <style>{`
        .mm-card{perspective:700px}
        .mm-inner{display:block;position:relative;width:100%;height:100%;transition:transform .35s ease;transform-style:preserve-3d}
        .mm-up .mm-inner{transform:rotateY(180deg)}
        .mm-face{position:absolute;inset:0;border-radius:14px;display:flex;align-items:center;justify-content:center;backface-visibility:hidden;-webkit-backface-visibility:hidden}
        .mm-front{transform:rotateY(180deg)}
        @media (prefers-reduced-motion: reduce){.mm-inner{transition:none}}
      `}</style>
      <div style={{ display: 'flex', gap: 22, flexWrap: 'wrap', justifyContent: 'center' }} aria-live="polite">
        {stat('Pairs', `${matched.size}/8`)}
        {stat('Moves', moves)}
        {stat('Time', clock(seconds))}
        {stat('Points', startedAt ? memoryPoints(Math.max(8, moves), seconds) : '—')}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 10, width: 'min(100%, 440px)' }}>
        {cards.map((card, i) => {
          const isMatched = matched.has(card.key);
          const up = isMatched || open.includes(card.id);
          return (
            <button key={card.id} type="button" onClick={() => flip(card)} className={`mm-card${up ? ' mm-up' : ''}`}
              aria-label={isMatched ? `${card.label}, matched` : up ? `Card ${i + 1}, ${card.label}` : `Card ${i + 1}, face down`}
              disabled={isMatched}
              style={{ aspectRatio: '1 / 1', padding: 0, border: 'none', background: 'none', cursor: isMatched ? 'default' : 'pointer', minHeight: 0 }}>
              <span className="mm-inner">
                <span className="mm-face" style={{ background: `linear-gradient(135deg, ${BLUE} 0%, ${BLUE_DARK} 100%)`, boxShadow: '0 4px 12px rgba(13,71,161,0.25)' }}>
                  <span style={{ width: '38%', height: '38%', borderRadius: '50%', border: '2px solid rgba(255,255,255,0.35)' }} />
                </span>
                <span className="mm-face mm-front" style={{ background: isMatched ? SOFT : 'var(--bg2)', border: `2px solid ${isMatched ? SOFT_BORDER : BLUE}` }}>
                  <card.Icon size={34} style={{ color: isMatched ? BLUE : BLUE_DARK }} />
                  {isMatched && <Check size={14} style={{ position: 'absolute', top: 6, right: 6, color: BLUE }} />}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text3)' }}>{startedAt ? 'Find every pair.' : 'Flip any card to start the clock.'}</p>
    </div>
  );
}
