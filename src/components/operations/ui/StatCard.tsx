import type * as React from 'react';
import { cloneElement, isValidElement } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { useCountUp } from '../hooks';
import { cn } from '../../../lib/portal/cn';
import { nf } from '../../../lib/portal/format';
import { Skeleton } from '../Widget';

export const Sparkline: React.FC<{ values: number[]; color?: string; height?: number }> = ({ values, color = 'currentColor', height = 36 }) => {
  if (values.length < 2) return null;
  const max = Math.max(...values, 1);
  return (
    <div className="flex items-end gap-[3px]" style={{ height }} aria-hidden>
      {values.map((v, i) => (
        <span key={i} className="bar-grow min-w-0 flex-1 rounded-t-[3px]" style={{ height: `${Math.max(8, (v / max) * 100)}%`, background: color, opacity: i === values.length - 1 ? 1 : 0.3 + (i / values.length) * 0.4, animationDelay: `${i * 25}ms` }} />
      ))}
    </div>
  );
};

interface Props {
  label: string;
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  icon: ReactNode;
  tone?: string;
  delta?: number;
  spark?: number[];
  hint?: string;
  loading?: boolean;
  error?: string;
  onRetry?: () => void;

  idle?: boolean;

  compact?: boolean;
}

const toneOf = (tone?: string): { chip: string; text: string; dot: string; hover: string } => {
  if (tone?.includes('danger')) return { chip: 'bg-danger/12 text-danger ring-danger/25', text: 'text-danger', dot: 'bg-danger', hover: 'hover:border-danger/50' };
  if (tone?.includes('warn')) return { chip: 'bg-warn/14 text-warn ring-warn/30', text: 'text-warn', dot: 'bg-warn', hover: 'hover:border-warn/50' };
  if (tone?.includes('ok')) return { chip: 'bg-ok/12 text-ok ring-ok/25', text: 'text-ok', dot: 'bg-ok', hover: 'hover:border-ok/50' };
  return { chip: 'bg-brand/12 text-brand ring-brand/25', text: 'text-brand', dot: 'bg-brand', hover: 'hover:border-brand/50' };
};

const sized = (icon: ReactNode, size: number, strokeWidth: number) =>
  isValidElement(icon) ? cloneElement(icon as ReactElement<{ size?: number; strokeWidth?: number }>, { size, strokeWidth }) : icon;

export const StatCard: React.FC<Props> = ({ label, value, decimals = 0, prefix = '', suffix = '', icon, tone, delta, spark, hint, loading, error, onRetry, idle, compact }) => {
  const v = useCountUp(value);
  const up = (delta ?? 0) >= 0;
  const t = toneOf(tone);
  return (
    <div className={cn('group relative flex min-w-0 flex-col overflow-hidden rounded-3xl border border-line bg-panel shadow-card transition-all hover:-translate-y-0.5 hover:shadow-lift', t.hover, compact ? 'p-3.5' : 'p-4 sm:p-5')}>
      <div className="relative flex items-center gap-3.5">
        <span className={cn('grid h-12 w-12 shrink-0 place-items-center rounded-2xl ring-1 ring-inset', t.chip)}>{sized(icon, 22, 2)}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[12.5px] font-semibold text-mute">{label}</p>
          <div className="mt-0.5 flex min-h-8 items-end">
            {idle ? (
              <p className="font-display text-2xl font-bold leading-none text-mute/50">—</p>
            ) : loading ? <Skeleton className="h-7 w-28" /> : error ? (
              <p className="text-sm text-mute">{error} {onRetry && <button onClick={onRetry} className="font-semibold text-brand underline">Retry</button>}</p>
            ) : (
              <p className="tnum truncate font-display text-[1.45rem] font-bold leading-tight tracking-tight sm:text-[1.7rem]">{prefix}{nf(v, decimals)}<span className="ml-1 text-sm font-semibold text-mute">{suffix}</span></p>
            )}
          </div>
        </div>
        {delta !== undefined && !loading && !error && !idle && (
          <span className={cn('inline-flex shrink-0 items-center gap-0.5 self-start rounded-full px-2 py-0.5 text-xs font-bold', up ? 'bg-ok/15 text-ok' : 'bg-danger/15 text-danger')}>
            {up ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}{Math.abs(delta).toFixed(1)}%
          </span>
        )}
      </div>
      {(hint || idle) && (
        <p className="relative mt-3.5 inline-flex max-w-full items-center gap-1.5 self-start rounded-full bg-soft px-2.5 py-1 text-[11.5px] font-semibold text-mute">
          <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', t.dot)} aria-hidden />
          <span className="truncate">{idle ? 'Press Submit to load' : hint}</span>
        </p>
      )}
      {spark && !loading && !error && !idle && <div className={cn('relative mt-3', t.text)}><Sparkline values={spark} height={30} /></div>}
    </div>
  );
};
