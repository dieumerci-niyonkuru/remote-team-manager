import { BLUE, BLUE_DARK } from './gameKit';

// Time left in a timed game: a thin bar plus the seconds.
export default function TimeBar({ left, total }) {
  const pct = Math.max(0, Math.min(100, (left / total) * 100));
  const low = left <= 10;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%' }}>
      <div role="progressbar" aria-label="Time left" aria-valuemin={0} aria-valuemax={total} aria-valuenow={Math.ceil(left)}
        style={{ flex: 1, height: 8, borderRadius: 8, background: 'rgba(25,118,210,0.16)', overflow: 'hidden' }}>
        <div style={{ width: `${pct}%`, height: '100%', borderRadius: 8, background: low ? BLUE_DARK : BLUE, transition: 'width .1s linear' }} />
      </div>
      <span style={{ fontSize: 15, fontWeight: 800, color: low ? BLUE_DARK : 'var(--text)', fontVariantNumeric: 'tabular-nums', minWidth: 42, textAlign: 'right' }}>
        {Math.ceil(left)}s
      </span>
    </div>
  );
}
