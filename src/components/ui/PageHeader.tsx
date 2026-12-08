import type * as React from 'react';
import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

export const PageHeader: React.FC<{ title: string; subtitle?: string; actions?: ReactNode; className?: string }> = ({ title, subtitle, actions, className }) => (
  <div className={cn('mb-5 flex flex-wrap items-end justify-between gap-3 sm:mb-6', className)}>
    <div className="flex min-w-0 items-stretch gap-3.5">
    <span className="w-1.5 shrink-0 rounded-full bg-gradient-to-b from-brand to-glow" aria-hidden />
    <div className="min-w-0">
      <h1 className="font-display text-2xl font-bold leading-tight sm:text-3xl">{title}</h1>
      {subtitle && <p className="mt-1 max-w-3xl text-sm text-mute sm:text-base">{subtitle}</p>}
    </div>
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);
