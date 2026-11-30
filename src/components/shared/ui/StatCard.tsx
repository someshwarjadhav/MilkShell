import type * as React from 'react';
import type { LucideIcon } from 'lucide-react';
import { motion } from 'framer-motion';
import { AnimatedNumber } from '../../ui/AnimatedNumber';
import { cn } from '../../../lib/cn';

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

const CHIP: Record<StatTone, string> = {
  brand: 'from-brand to-glow text-brand-ink',
  ok: 'from-ok to-ok/70 text-white',
  warn: 'from-warn to-warn/70 text-white',
  danger: 'from-danger to-danger/70 text-white',
};

const WASH: Record<StatTone, string> = {
  brand: 'from-brand/[0.09]',
  ok: 'from-ok/[0.09]',
  warn: 'from-warn/[0.10]',
  danger: 'from-danger/[0.09]',
};

const TEXT: Record<StatTone, string> = {
  brand: 'text-brand',
  ok: 'text-ok',
  warn: 'text-warn',
  danger: 'text-danger',
};

const RAIL: Record<StatTone, string> = {
  brand: 'bg-brand',
  ok: 'bg-ok',
  warn: 'bg-warn',
  danger: 'bg-danger',
};

export const StatCard: React.FC<Props> = ({ label, value, format, icon: Icon, tone = 'brand', note, index = 0 }) => (
  <motion.div
    initial={{ opacity: 0, y: 10 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.35, delay: index * 0.05 }}
    className="group relative min-w-0 overflow-hidden rounded-2xl border border-line bg-panel p-4 shadow-card transition-shadow hover:shadow-pop sm:p-5"
  >
    <span className={cn('pointer-events-none absolute inset-0 bg-gradient-to-br to-transparent', WASH[tone])} aria-hidden />
    <Icon
      size={92}
      strokeWidth={1.2}
      className={cn('pointer-events-none absolute -bottom-5 -right-4 opacity-[0.07] transition-transform duration-500 group-hover:scale-110 group-hover:-rotate-6', TEXT[tone])}
      aria-hidden
    />
    <div className="relative flex items-start justify-between gap-3">
      <p className="min-w-0 truncate text-[13px] font-semibold text-mute">{label}</p>
      <span className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br shadow-sm', CHIP[tone])}>
        <Icon size={20} strokeWidth={2} aria-hidden />
      </span>
    </div>
    <p className="tnum relative mt-3 truncate font-display text-[1.7rem] font-extrabold leading-none tracking-tight sm:text-[2rem]">
      <AnimatedNumber value={value} format={format} />
    </p>
    {note && (
      <p className="relative mt-3 flex items-center gap-2 truncate border-t border-line/70 pt-2.5 text-xs text-mute">
        <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', RAIL[tone])} aria-hidden />
        <span className="truncate">{note}</span>
      </p>
    )}
  </motion.div>
);
