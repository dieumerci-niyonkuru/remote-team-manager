import React from 'react';

type Status = 'online' | 'away' | 'busy' | 'offline';

interface StatusDotProps {
  status: Status;
  size?: 'xs' | 'sm' | 'md';
  className?: string;
}

const STATUS_COLORS: Record<Status, string> = {
  online: 'bg-[#2E7D32] shadow-[0_0_6px_rgba(46,125,50,0.5)]',
  away: 'bg-[#90CAF9]',
  busy: 'bg-[#C62828]',
  offline: 'bg-[#9E9E9E]',
};

const SIZES = {
  xs: 'w-2 h-2',
  sm: 'w-2.5 h-2.5',
  md: 'w-3 h-3',
};

export const StatusDot: React.FC<StatusDotProps> = ({ status, size = 'sm', className = '' }) => {
  return (
    <span
      className={`inline-block rounded-full border-2 border-[var(--bg-card,rgba(17,30,59,0.4))] ${SIZES[size]} ${STATUS_COLORS[status]} ${className}`}
      aria-label={status}
    />
  );
};

export default StatusDot;
