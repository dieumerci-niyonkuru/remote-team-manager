import React, { useEffect, useState } from 'react';
import { radiusClass } from '../../styles/utils';

interface AvatarProps {
  user?: {
    username?: string;
    email?: string;
    first_name?: string;
    last_name?: string;
    full_name?: string;
    avatar?: string;
    avatar_url?: string;
    initials?: string;
  };
  size?: number;
  status?: 'online' | 'offline' | 'away' | 'busy' | 'none';
  // A circle instead of a rounded square, e.g. for a row of overlapping faces.
  round?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

// Initials sit on a gradient picked from the brand blues, so every person
// gets a steady colour of their own without leaving the palette.
const BLUES = ['#0D47A1', '#1565C0', '#1976D2', '#1E88E5', '#2196F3', '#42A5F5', '#0B3C8C', '#1A6FD1'];

// Always a whole number from 0 to 2^32 - 1, so the index below is never negative.
function hash(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (Math.imul(h, 31) + str.charCodeAt(i)) >>> 0;
  return h;
}

function hashStringToColor(str: string): string {
  return BLUES[hash(str) % BLUES.length];
}

function hashStringToColor2(str: string): string {
  return BLUES[Math.floor(hash(str) / 8) % BLUES.length];
}

export const Avatar: React.FC<AvatarProps> = ({
  user,
  size = 40,
  status = 'none',
  round = false,
  className = '',
  style,
}) => {
  const name = user?.full_name || [user?.first_name, user?.last_name].filter(Boolean).join(' ') || '';
  const initials = user?.initials || name.split(' ').filter(Boolean).map(n => n[0]).join('').slice(0, 2).toUpperCase() || user?.username?.[0]?.toUpperCase() || '?';
  const avatarSrc = user?.avatar || user?.avatar_url || null;
  const [broken, setBroken] = useState(false);
  useEffect(() => { setBroken(false); }, [avatarSrc]);
  const key = user?.username || user?.email || name || 'user';
  
  const statusColors: Record<string, string> = {
    // The palette: green only for "online", red only for danger.
    online: '#2E7D32',
    offline: '#9E9E9E',
    away: '#90CAF9',
    busy: '#C62828',
  };

  const fontSize = Math.max(Math.round(size * 0.38), 9);
  const color1 = hashStringToColor(key);
  const color2 = hashStringToColor2(key);

  return (
    <div 
      className={`relative flex-shrink-0 ${radiusClass('md')} overflow-visible ${className}`}
      style={{ width: size, height: size, ...style }}
    >
      {avatarSrc && !broken ? (
        <img 
          src={avatarSrc} 
          alt={name || user?.username || 'User'} 
          style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: round ? '50%' : 8, border: '1px solid rgba(255,255,255,0.1)' }}
          onError={() => setBroken(true)}
        />
      ) : (
        <div 
          style={{ 
            width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: `linear-gradient(135deg, ${color1}, ${color2})`,
            color: '#fff', fontWeight: 800, fontSize, borderRadius: round ? '50%' : 8,
            border: '1px solid rgba(255,255,255,0.1)', boxShadow: '0 2px 8px rgba(13,71,161,0.18)',
          }}
        >
          {initials}
        </div>
      )}      
      {status !== 'none' && (
        <span 
          style={{
            position: 'absolute', bottom: -1, right: -1,
            width: size > 24 ? 12 : 8, height: size > 24 ? 12 : 8,
            borderRadius: '50%', background: statusColors[status] || '#6b7280',
            border: `2px solid var(--bg2, #0d1425)`,
            boxShadow: status === 'online' ? '0 0 6px rgba(46,125,50,0.5)' : 'none',
          }}
          title={status}
        />
      )}
    </div>
  );
};

export default Avatar;
