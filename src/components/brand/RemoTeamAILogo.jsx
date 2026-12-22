// The RemoTeam AI mark: the RemoTeam network ring with its four nodes, and a
// spark at the centre where the RT letters sit in the main logo.
import { useId } from 'react';

export default function RemoTeamAILogo({ size = 28, white = false, title = 'RemoTeam AI', style }) {
  const raw = useId().replace(/:/g, '');
  const g = `rtai-${raw}`;
  const fill = white ? '#fff' : `url(#${g})`;
  const ring = white ? 'rgba(255,255,255,0.95)' : `url(#${g})`;
  const nodeEdge = white ? '#1565C0' : '#fff';
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" role="img" aria-label={title} style={{ display: 'block', flexShrink: 0, ...style }}>
      <title>{title}</title>
      <defs>
        <linearGradient id={g} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#42A5F5" />
          <stop offset="0.55" stopColor="#1976D2" />
          <stop offset="1" stopColor="#0D47A1" />
        </linearGradient>
      </defs>
      <circle cx="16" cy="16" r="11.4" fill="none" stroke={ring} strokeWidth="2.4" />
      {[[16, 4.6], [27.4, 16], [16, 27.4], [4.6, 16]].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="3.1" fill={fill} stroke={nodeEdge} strokeWidth="1.3" />
      ))}
      <path d="M16 8.8c.62 4.02 2.58 6 6.6 6.6v1.2c-4.02.62-5.98 2.58-6.6 6.6h-.02c-.62-4.02-2.58-5.98-6.6-6.6v-1.2c4.02-.6 5.98-2.58 6.6-6.6z" fill={fill} />
      <circle cx="21.6" cy="10.4" r="1.25" fill={fill} />
    </svg>
  );
}
