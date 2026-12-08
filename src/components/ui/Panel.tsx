import type * as React from 'react';
import { cn } from '../../lib/cn';

interface Props {
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  children: React.ReactNode;
}

export const Panel: React.FC<Props> = ({ title, subtitle, action, icon, className, bodyClassName, children }) => (
  <section className={cn('relative flex min-w-0 flex-col overflow-hidden rounded-3xl border border-line bg-panel shadow-card', className)}>
    {(title || action) && (
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 pt-4 sm:px-5 sm:pt-5">
        <div className="flex min-w-0 items-center gap-3">
          {icon && <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-brand/12 text-brand ring-1 ring-inset ring-brand/20">{icon}</span>}
          <div className="min-w-0">
            {title && <h2 className="font-display text-[15px] font-bold leading-tight sm:text-base">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-xs text-mute sm:text-[13px]">{subtitle}</p>}
          </div>
        </div>
        {action}
      </header>
    )}
    <div className={cn('flex-1 px-4 pb-4 pt-4 sm:px-5 sm:pb-5', bodyClassName)}>{children}</div>
  </section>
);
