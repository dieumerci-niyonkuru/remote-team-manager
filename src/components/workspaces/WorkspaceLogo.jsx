import { useEffect, useState } from 'react';

// A workspace's picture, or its initials on a blue tile when it has none.
export default function WorkspaceLogo({ workspace, size = 28, radius, style }) {
  const [broken, setBroken] = useState(false);
  const src = workspace?.logo_url;
  useEffect(() => { setBroken(false); }, [src]);
  const name = (workspace?.name || 'W').trim();
  const letters = name.split(/\s+/).filter(Boolean).map(w => w[0]).join('').slice(0, size >= 40 ? 2 : 1).toUpperCase() || 'W';
  const r = radius ?? Math.round(size * 0.28);
  return (
    <span aria-hidden="true" style={{
      width: size, height: size, borderRadius: r, flexShrink: 0, overflow: 'hidden', display: 'inline-flex',
      alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 800, fontSize: Math.max(10, Math.round(size * 0.4)),
      background: 'linear-gradient(135deg, #0D47A1, #42A5F5)', ...style,
    }}>
      {src && !broken
        ? <img src={src} alt="" onError={() => setBroken(true)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        : letters}
    </span>
  );
}
