import type * as React from 'react';
import { cloneElement, isValidElement } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { useCountUp } from '../hooks';
import { cn } from '../../lib/cn';
import { nf } from '../../lib/format';
import { Skeleton } from '../Widget';

export const Sparkline: React.FC<{ values: number[]; color?: string; height?: number }> = ({ values, color = 'currentColor', height = 36 }) => {
  if (values.length < 2) return null;
  const w = 120;
  const min = Math.min(...values), max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * w},${height - 4 - ((v - min) / span) * (height - 8)}`);
  const d = 'M' + pts.join(' L');
  return (
    <svg viewBox={`0 0 ${w} ${height}`} className="h-9 w-full" preserveAspectRatio="none" aria-hidden>
      <path d={`${d} L${w},${height} L0,${height} Z`} fill={color} opacity=".12" />
      <path d={d} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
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

const toneOf = (tone?: string): { chip: string; wash: string; text: string; rail: string } => {
  if (tone?.includes('danger')) return { chip: 'from-danger to-danger/70 text-white', wash: 'from-danger/[0.09]', text: 'text-danger', rail: 'from-danger to-danger/30' };
  if (tone?.includes('warn')) return { chip: 'from-warn to-warn/70 text-white', wash: 'from-warn/[0.10]', text: 'text-warn', rail: 'from-warn to-warn/30' };
  if (tone?.includes('ok')) return { chip: 'from-ok to-ok/70 text-white', wash: 'from-ok/[0.09]', text: 'text-ok', rail: 'from-ok to-ok/30' };
  return { chip: 'from-brand to-glow text-brand-ink', wash: 'from-brand/[0.09]', text: 'text-brand', rail: 'from-brand to-glow' };
};

const sized = (icon: ReactNode, size: number, strokeWidth: number) =>
  isValidElement(icon) ? cloneElement(icon as ReactElement<{ size?: number; strokeWidth?: number }>, { size, strokeWidth }) : icon;

export const StatCard: React.FC<Props> = ({ label, value, decimals = 0, prefix = '', suffix = '', icon, tone, delta, spark, hint, loading, error, onRetry, idle, compact }) => {
  const v = useCountUp(value);
  const up = (delta ?? 0) >= 0;
  const t = toneOf(tone);
  return (
    <div className={cn('group relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-panel shadow-card transition hover:shadow-pop', compact ? 'p-3.5' : 'p-4 sm:p-5')}>
      <span className={cn('pointer-events-none absolute inset-0 bg-gradient-to-br to-transparent', t.wash)} aria-hidden />
      <span className={cn('pointer-events-none absolute -bottom-5 -right-4 opacity-[0.07] transition-transform duration-500 group-hover:scale-110 group-hover:-rotate-6', t.text)} aria-hidden>
        {sized(icon, 92, 1.2)}
      </span>
      <div className="relative flex items-start justify-between gap-3">
        <p className="min-w-0 truncate text-[13px] font-semibold text-mute">{label}</p>
        <span className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br shadow-sm', t.chip)}>{sized(icon, 20, 2)}</span>
      </div>
      <div className="relative mt-3 flex min-h-9 items-end">
        {idle ? (
          <p className="font-display text-3xl font-extrabold leading-none text-mute/50">—</p>
        ) : loading ? <Skeleton className="h-8 w-32" /> : error ? (
          <p className="text-sm text-mute">{error} {onRetry && <button onClick={onRetry} className="font-semibold text-brand underline">Retry</button>}</p>
        ) : (
          <div className="flex min-w-0 flex-wrap items-end gap-x-2 gap-y-1">
            <p className="tnum truncate font-display text-[1.7rem] font-extrabold leading-none tracking-tight sm:text-[2rem]">{prefix}{nf(v, decimals)}<span className="ml-1 text-base font-semibold text-mute">{suffix}</span></p>
            {delta !== undefined && (
              <span className={cn('inline-flex shrink-0 items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-bold', up ? 'bg-ok/15 text-ok' : 'bg-danger/15 text-danger')}>
                {up ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}{Math.abs(delta).toFixed(1)}%
              </span>
            )}
          </div>
        )}
      </div>
      {(hint || idle) && <p className="relative mt-2.5 min-h-4 truncate border-t border-line/70 pt-2.5 text-xs text-mute">{idle ? 'Press Submit to load' : hint}</p>}
      {spark && !loading && !error && !idle && <div className={cn('relative mt-1', t.text)}><Sparkline values={spark} /></div>}
      <span className={cn('absolute inset-x-0 bottom-0 h-[3px] bg-gradient-to-r', t.rail)} aria-hidden />
    </div>
  );
};
