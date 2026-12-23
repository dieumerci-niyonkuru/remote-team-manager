import React from 'react';
import { Loader2 } from 'lucide-react';
import * as tokens from '../../styles/tokens';
import { radiusStyle, shadowStyle } from '../../styles/utils';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'outline';
  size?: 'sm' | 'md' | 'lg' | 'icon';
  loading?: boolean;
  fullWidth?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className = '',
      variant = 'primary',
      size = 'md',
      loading = false,
      fullWidth = false,
      leftIcon,
      rightIcon,
      children,
      disabled,
      ...props
    },
    ref
  ) => {
    // One look for every button in RemoTeam: the brand blues, the theme's own
    // surfaces (so light and dark both work) and the one red for danger.
    const baseStyles = `inline-flex items-center justify-center font-semibold rounded-lg transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)] active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100`;

    const variants = {
      primary: 'bg-[#1565C0] hover:bg-[#0D47A1] text-white border border-transparent shadow-sm focus-visible:ring-[#42A5F5]',
      secondary: 'bg-[var(--bg2)] hover:bg-[var(--bg3)] text-[var(--text)] border border-[var(--border)] hover:border-[#1976D2] focus-visible:ring-[#42A5F5]',
      danger: 'bg-[#C62828]/[0.08] hover:bg-[#C62828]/[0.14] text-[#C62828] dark:text-[#EF9A9A] border border-[#C62828]/30 focus-visible:ring-[#C62828]',
      outline: 'bg-transparent text-[var(--text)] border border-[var(--border)] hover:border-[#1565C0] hover:text-[#1565C0] dark:hover:text-[#90CAF9] hover:bg-[#1976D2]/[0.06] focus-visible:ring-[#42A5F5]',
      ghost: 'bg-transparent text-[var(--text2)] border border-transparent hover:bg-[#1976D2]/[0.08] hover:text-[#1565C0] dark:hover:text-[#90CAF9] focus-visible:ring-[#42A5F5]',
    };

    const sizes = {
      sm: 'px-3 py-1.5 text-xs',
      md: 'px-4 py-2 text-sm',
      lg: 'px-6 py-3 text-base',
      icon: 'p-2',
    };

    const combinedClasses = [
      baseStyles,
      variants[variant],
      sizes[size],
      fullWidth ? 'w-full' : '',
      className,
    ].filter(Boolean).join(' ');

    return (
      <button
        ref={ref}
        className={combinedClasses}
        disabled={disabled || loading}
        aria-busy={loading}
        aria-live={loading ? 'polite' : 'off'}
        {...props}
      >
        {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
        {!loading && leftIcon && <span className="mr-2">{leftIcon}</span>}
        {children}
        {!loading && rightIcon && <span className="ml-2">{rightIcon}</span>}
      </button>
    );
  }
);

Button.displayName = 'Button';

export default Button;
