import type * as React from 'react';
import { cn } from '../../lib/cn';

interface Props {
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  children: React.ReactNode;
}

export const Panel: React.FC<Props> = ({ title, subtitle, action, className, bodyClassName, children }) => (
  <section className={cn('relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-panel shadow-card before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:h-[3px] before:bg-gradient-to-r before:from-brand before:via-glow/70 before:to-transparent', className)}>
    {(title || action) && (
      <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 px-4 pt-5 sm:px-5">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-0.5 h-8 w-1 shrink-0 rounded-full bg-gradient-to-b from-brand to-glow" aria-hidden />
          <div className="min-w-0">
            {title && <h2 className="font-display text-base font-bold leading-tight">{title}</h2>}
            {subtitle && <p className="mt-1 text-xs text-mute sm:text-sm">{subtitle}</p>}
          </div>
        </div>
        {action}
      </header>
    )}
    <div className={cn('flex-1 px-4 pb-4 pt-4 sm:px-5 sm:pb-5', bodyClassName)}>{children}</div>
  </section>
);
