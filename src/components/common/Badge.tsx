import React from 'react';
import { radiusClass } from '../../styles/utils';

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'primary' | 'secondary' | 'success' | 'warning' | 'danger' | 'ghost' | 'info';
  size?: 'xs' | 'sm' | 'md';
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({ children, variant = 'primary', size = 'sm', className = '' }) => {
  // Brand blues only: done is the strongest blue, needs-a-look a light blue,
  // and the one red is kept for problems. The words say the rest.
  const variants = {
    primary: 'bg-[#1976D2]/10 text-[#1565C0] dark:text-[#90CAF9] border-[#1976D2]/25',
    info: 'bg-[#1976D2]/10 text-[#1565C0] dark:text-[#90CAF9] border-[#1976D2]/25',
    secondary: 'bg-[var(--bg3)] text-[var(--text2)] border-[var(--border)]',
    success: 'bg-[#1565C0] text-white border-transparent',
    warning: 'bg-[#42A5F5]/15 text-[#1565C0] dark:text-[#90CAF9] border-[#42A5F5]/40',
    danger: 'bg-[#C62828]/[0.08] text-[#C62828] dark:text-[#EF9A9A] border-[#C62828]/25',
    ghost: 'bg-transparent text-[var(--text3)] border-[var(--border)]',
  };

  const sizes = {
    xs: 'px-1.5 py-0.5 text-[10px]',
    sm: 'px-2.5 py-1 text-[10px]',
    md: 'px-3 py-1.5 text-xs',
  };

  const radiusCls = radiusClass('full');

  return (
    <span className={`inline-flex items-center justify-center font-black uppercase tracking-widest ${radiusCls} border ${variants[variant]} ${sizes[size]} ${className}`}>
      {children}
    </span>
  );
};
export default Badge;
