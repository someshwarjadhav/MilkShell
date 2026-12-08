import type * as React from 'react';
import type { LucideIcon } from 'lucide-react';
import { motion } from 'framer-motion';
import { AnimatedNumber } from './AnimatedNumber';
import { cn } from '../../lib/cn';

export type StatTone = 'brand' | 'ok' | 'warn' | 'danger';

interface Props {
  label: string;
  value: number;
  format: (n: number) => string;
  icon: LucideIcon;
  tone?: StatTone;
  note?: string;
  index?: number;
}

const TILE: Record<StatTone, string> = {
  brand: 'bg-brand/12 text-brand ring-brand/25',
  ok: 'bg-ok/12 text-ok ring-ok/25',
  warn: 'bg-warn/14 text-warn ring-warn/30',
  danger: 'bg-danger/12 text-danger ring-danger/25',
};
const DOT: Record<StatTone, string> = { brand: 'bg-brand', ok: 'bg-ok', warn: 'bg-warn', danger: 'bg-danger' };
const HOVER: Record<StatTone, string> = {
  brand: 'hover:border-brand/50',
  ok: 'hover:border-ok/50',
  warn: 'hover:border-warn/50',
  danger: 'hover:border-danger/50',
};
const ARC: Record<StatTone, string> = { brand: 'text-brand', ok: 'text-ok', warn: 'text-warn', danger: 'text-danger' };

export const StatCard: React.FC<Props> = ({ label, value, format, icon: Icon, tone = 'brand', note, index = 0 }) => (
  <motion.div
    initial={{ opacity: 0, y: 10 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.35, delay: index * 0.05 }}
    className={cn('group relative min-w-0 overflow-hidden rounded-3xl border border-line bg-panel p-4 shadow-card transition-all hover:-translate-y-0.5 hover:shadow-lift sm:p-5', HOVER[tone])}
  >
    <svg className={cn('pointer-events-none absolute -right-8 -top-8 h-28 w-28 opacity-[0.06] transition-transform duration-700 group-hover:rotate-45', ARC[tone])} viewBox="0 0 100 100" fill="none" aria-hidden>
      <circle cx="50" cy="50" r="44" stroke="currentColor" strokeWidth="10" strokeDasharray="190 90" strokeLinecap="round" />
      <circle cx="50" cy="50" r="26" stroke="currentColor" strokeWidth="6" strokeDasharray="60 110" strokeLinecap="round" />
    </svg>
    <div className="relative flex items-center gap-3.5">
      <span className={cn('grid h-12 w-12 shrink-0 place-items-center rounded-2xl ring-1 ring-inset', TILE[tone])}>
        <Icon size={22} strokeWidth={2} aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="truncate text-[12.5px] font-semibold text-mute">{label}</p>
        <p className="tnum mt-0.5 truncate font-display text-[1.45rem] font-bold leading-tight tracking-tight sm:text-[1.7rem]">
          <AnimatedNumber value={value} format={format} />
        </p>
      </div>
    </div>
    {note && (
      <p className="relative mt-3.5 inline-flex max-w-full items-center gap-1.5 rounded-full bg-soft px-2.5 py-1 text-[11.5px] font-semibold text-mute">
        <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', DOT[tone])} aria-hidden />
        <span className="truncate">{note}</span>
      </p>
    )}
  </motion.div>
);
