import type * as React from 'react';
import { useId } from 'react';

export const LogoMark: React.FC<{ size?: number; className?: string }> = ({ size = 40, className }) => {
  const id = useId().replace(/:/g, '');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden>
      <defs>
        <linearGradient id={`lg-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="rgb(var(--glow))" />
          <stop offset="1" stopColor="rgb(var(--brand))" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="18" fill={`url(#lg-${id})`} />
      <path d="M32 55 12.5 33.5C9.8 25 17 13.5 32 13.5S54.2 25 51.5 33.5Z" fill="#fff" />
      <path d="M32 55 17 29M32 55 24.5 19M32 55V13.5M32 55l7.5-36M32 55l15-26" stroke="rgb(var(--brand))" strokeOpacity=".28" strokeWidth="2.4" strokeLinecap="round" fill="none" />
      <path d="M32 24c4.2 5.2 6.8 8.2 6.8 11.8a6.8 6.8 0 0 1-13.6 0c0-3.6 2.6-6.6 6.8-11.8z" fill={`url(#lg-${id})`} />
      <path d="M29.4 36.2a3.2 3.2 0 0 0 2.4 3" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" fill="none" opacity=".75" />
    </svg>
  );
};

export const Wordmark: React.FC<{ className?: string; tone?: 'light' | 'default' }> = ({ className = '', tone = 'default' }) => (
  <span className={`font-display text-xl font-extrabold tracking-tight ${tone === 'light' ? 'text-white' : 'text-ink'} ${className}`}>
    Milk<span className={tone === 'light' ? 'text-glow' : 'text-brand'}>Shell</span>
  </span>
);
