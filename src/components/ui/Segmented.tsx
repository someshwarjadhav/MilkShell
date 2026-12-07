import type { ReactNode } from 'react';
import { useId } from 'react';
import { motion } from 'framer-motion';
import { cn } from '../../lib/cn';

interface Option<T extends string | number> {
  value: T;
  label: ReactNode;
}

interface Props<T extends string | number> {
  value: T;
  options: Option<T>[];
  onChange: (value: T) => void;
  label?: string;
  className?: string;
  fill?: boolean;
  disabled?: boolean;
}

/**
 * Boxed tabs: one clearly outlined box per field (Milk Type, Shift ...), tabs split by divider lines.
 * All tabs share one width (the widest name) and one height; the chosen tab is tinted with a gradient bar that slides along the bottom.
 */
export function Segmented<T extends string | number>({ value, options, onChange, label, className, fill, disabled }: Props<T>) {
  const bar = `tab-${useId().replace(/:/g, '')}`;
  return (
    <div
      role={label ? 'radiogroup' : 'tablist'}
      aria-label={label}
      className={cn(
        'inline-grid auto-cols-fr grid-flow-col overflow-hidden rounded-xl border-2 border-brand/30 bg-panel',
        fill && 'grid w-full',
        disabled && 'pointer-events-none opacity-60',
        className,
      )}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role={label ? 'radio' : 'tab'}
            aria-checked={label ? active : undefined}
            aria-selected={label ? undefined : active}
            disabled={disabled}
            onClick={() => onChange(o.value)}
            className={cn(
              'relative inline-flex h-9 w-full min-w-0 select-none items-center justify-center whitespace-nowrap border-l-2 border-line px-1 text-[13px] font-bold transition-colors duration-200 first:border-l-0 sm:text-sm',
              active ? 'border-l-transparent bg-brand/10 text-brand' : 'text-mute hover:bg-brand/[0.05] hover:text-ink',
            )}
          >
            {active && <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-brand/20 to-transparent" />}
            <span className="relative">{o.label}</span>
            {active && (
              <motion.span
                layoutId={bar}
                aria-hidden
                className="absolute inset-x-0 bottom-0 h-[3px] bg-gradient-to-r from-brand to-glow"
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
