import { isValidElement, useMemo, useState, type ReactNode } from 'react';
import { BarChart3, Grid3x3, LayoutGrid, ListTree, PieChart, Table2, Tags } from 'lucide-react';
import { cn } from '../../lib/cn';

export type ViewMode = 'table' | 'cards' | 'bars' | 'heat' | 'share' | 'tiles' | 'list';

export interface ViewCol<T> {
  key: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  mobile?: 'title' | 'action' | 'data' | 'hidden';
  mobileLabel?: string;
}

const textOf = (n: ReactNode): string => {
  if (n === null || n === undefined || typeof n === 'boolean') return '';
  if (typeof n === 'string' || typeof n === 'number') return String(n);
  if (Array.isArray(n)) return n.map(textOf).join('');
  if (isValidElement(n)) return textOf((n.props as { children?: ReactNode }).children);
  return '';
};

const numOf = (s: string): number | null => {
  const t = s.replace(/[,₹%\s]/g, '').replace(/[A-Za-z]+$/, '');
  if (t === '' || !/^-?\d+(\.\d+)?$/.test(t)) return null;
  return Number(t);
};

const labelOf = <T,>(c: ViewCol<T>): string => c.mobileLabel ?? (typeof c.header === 'string' ? c.header : textOf(c.header) || c.key);

export function useViewModel<T>(columns: ViewCol<T>[], rows: T[]) {
  return useMemo(() => {
    const sample = rows.slice(0, 40);
    const isNum = (c: ViewCol<T>) => {
      let seen = 0, hit = 0;
      for (const r of sample) {
        const s = textOf(c.cell(r)).trim();
        if (!s || s === '-' || s === '—') continue;
        seen += 1;
        if (numOf(s) !== null) hit += 1;
      }
      return seen > 0 && hit / seen >= 0.8;
    };
    const usable = columns.filter((c) => c.mobile !== 'hidden' && c.mobile !== 'action');
    const numeric = usable.filter(isNum);
    const label = columns.find((c) => c.mobile === 'title') ?? usable.find((c) => !numeric.includes(c)) ?? usable[0];
    return { label, numeric: numeric.filter((c) => c !== label), usable };
  }, [columns, rows]);
}

export const ViewSwitch: React.FC<{ value: ViewMode; onChange: (v: ViewMode) => void; canBars: boolean }> = ({ value, onChange, canBars }) => {
  const opts: Array<{ v: ViewMode; label: string; icon: ReactNode }> = [
    { v: 'table', label: 'Table', icon: <Table2 size={14} aria-hidden /> },
    { v: 'cards', label: 'Cards', icon: <LayoutGrid size={14} aria-hidden /> },
    ...(canBars
      ? [
          { v: 'bars' as ViewMode, label: 'Ranking', icon: <BarChart3 size={14} aria-hidden /> },
          { v: 'heat' as ViewMode, label: 'Heatmap', icon: <Grid3x3 size={14} aria-hidden /> },
          { v: 'share' as ViewMode, label: 'Share', icon: <PieChart size={14} aria-hidden /> },
          { v: 'tiles' as ViewMode, label: 'Tiles', icon: <Tags size={14} aria-hidden /> },
          { v: 'list' as ViewMode, label: 'Timeline', icon: <ListTree size={14} aria-hidden /> },
        ]
      : []),
  ];
  return (
    <div role="radiogroup" aria-label="Data view" className="inline-flex max-w-full flex-wrap rounded-xl border border-line bg-soft/70 p-1">
      {opts.map((o) => (
        <button
          key={o.v}
          type="button"
          role="radio"
          aria-checked={value === o.v}
          onClick={() => onChange(o.v)}
          className={cn('inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-semibold transition', value === o.v ? 'bg-panel text-brand shadow-card' : 'text-mute hover:text-ink')}
        >
          {o.icon}
          <span className="hidden sm:inline">{o.label}</span>
        </button>
      ))}
    </div>
  );
};

export function CardsView<T>({ columns, rows, rowKey, onRowClick }: { columns: ViewCol<T>[]; rows: T[]; rowKey: (r: T) => string; onRowClick?: (r: T) => void }) {
  const { label, numeric, usable } = useViewModel(columns, rows);
  const action = columns.find((c) => c.mobile === 'action');
  const hero = numeric[0];
  const heroMax = useMemo(() => (hero ? Math.max(1, ...rows.map((r) => Math.abs(numOf(textOf(hero.cell(r)).trim()) ?? 0))) : 1), [hero, rows]);
  const rest = usable.filter((c) => c !== label && c !== hero).slice(0, 8);
  return (
    <ul className="grid grid-cols-1 gap-3 p-3 sm:grid-cols-2 sm:p-4 xl:grid-cols-3 2xl:grid-cols-4">
      {rows.slice(0, 60).map((r) => {
        const hv = hero ? numOf(textOf(hero.cell(r)).trim()) : null;
        return (
          <li
            key={rowKey(r)}
            onClick={onRowClick ? () => onRowClick(r) : undefined}
            className={cn('relative min-w-0 overflow-hidden rounded-xl border border-line bg-panel p-4 transition hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-pop', onRowClick && 'cursor-pointer')}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 font-display text-[15px] font-bold leading-snug">{label?.cell(r)}</div>
              {action && <div className="flex shrink-0 items-center gap-1.5">{action.cell(r)}</div>}
            </div>
            {hero && (
              <div className="mt-3">
                <p className="text-[11px] font-semibold text-mute">{labelOf(hero)}</p>
                <p className="tnum font-display text-2xl font-extrabold leading-tight">{hero.cell(r)}</p>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-soft">
                  <div className="h-full rounded-full bg-gradient-to-r from-brand to-glow" style={{ width: `${Math.min(100, (Math.abs(hv ?? 0) / heroMax) * 100)}%` }} />
                </div>
              </div>
            )}
            <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
              {rest.map((c) => (
                <div key={c.key} className="min-w-0 rounded-lg bg-soft/60 px-2.5 py-1.5">
                  <dt className="truncate text-mute">{labelOf(c)}</dt>
                  <dd className="tnum mt-0.5 truncate text-[13px] font-semibold">{c.cell(r)}</dd>
                </div>
              ))}
            </dl>
          </li>
        );
      })}
    </ul>
  );
}

export function BarsView<T>({ columns, rows, rowKey }: { columns: ViewCol<T>[]; rows: T[]; rowKey: (r: T) => string }) {
  const { label, numeric } = useViewModel(columns, rows);
  const [pick, setPick] = useState<string>('');
  const col = numeric.find((c) => c.key === pick) ?? numeric[0];
  const ranked = useMemo(() => {
    if (!col) return [];
    return rows
      .map((r) => ({ r, v: numOf(textOf(col.cell(r)).trim()) ?? 0 }))
      .sort((a, b) => b.v - a.v)
      .slice(0, 15);
  }, [rows, col]);
  if (!col) return <p className="px-6 py-10 text-center text-sm text-mute">No numeric column to rank in this table.</p>;
  const max = Math.max(1, ...ranked.map((x) => Math.abs(x.v)));
  return (
    <div className="p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-mute">Top {ranked.length} on this page by</p>
        <select
          value={col.key}
          onChange={(e) => setPick(e.target.value)}
          aria-label="Rank by"
          className="h-9 rounded-lg border border-line bg-panel px-3 text-sm font-semibold text-ink"
        >
          {numeric.map((c) => <option key={c.key} value={c.key}>{labelOf(c)}</option>)}
        </select>
      </div>
      <ol className="space-y-2">
        {ranked.map((x, i) => (
          <li key={rowKey(x.r)} className="grid grid-cols-[1.75rem_minmax(0,11rem)_minmax(0,1fr)_auto] items-center gap-3 text-sm">
            <span className={cn('tnum grid h-7 w-7 place-items-center rounded-full text-xs font-bold', i < 3 ? 'bg-brand text-brand-ink' : 'bg-soft text-mute')}>{i + 1}</span>
            <span className="truncate font-semibold">{label?.cell(x.r)}</span>
            <span className="h-3 overflow-hidden rounded-full bg-soft">
              <span className="block h-full rounded-full bg-gradient-to-r from-brand to-glow" style={{ width: `${Math.max(2, (Math.abs(x.v) / max) * 100)}%` }} />
            </span>
            <span className="tnum w-24 text-right font-bold">{col.cell(x.r)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

const PALETTE = ['--brand', '--warn', '--ok', '--danger', '--glow', '--mute'];
const tone = (i: number, a = 1) => `rgb(var(${PALETTE[i % PALETTE.length]}) / ${a})`;
const fmt = (n: number) => (Math.abs(n) >= 100 ? Math.round(n).toLocaleString('en-IN') : n.toLocaleString('en-IN', { maximumFractionDigits: 2 }));

const NoNumeric = () => <p className="px-6 py-10 text-center text-sm text-mute">No numeric column to show in this view.</p>;

export function HeatView<T>({ columns, rows, rowKey, onRowClick }: { columns: ViewCol<T>[]; rows: T[]; rowKey: (r: T) => string; onRowClick?: (r: T) => void }) {
  const { label, numeric } = useViewModel(columns, rows);
  const cols = numeric.slice(0, 8);
  const stats = useMemo(
    () =>
      cols.map((c) => {
        const vals = rows.map((r) => numOf(textOf(c.cell(r)).trim()) ?? 0);
        return { min: Math.min(...vals), max: Math.max(...vals) };
      }),
    [cols, rows],
  );
  if (!cols.length) return <NoNumeric />;
  return (
    <div className="overflow-x-auto p-3 sm:p-4">
      <div className="mb-3 flex items-center gap-2 text-xs text-mute">
        <span>Low</span>
        <span className="h-2 w-28 rounded-full" style={{ background: 'linear-gradient(90deg, rgb(var(--brand) / .06), rgb(var(--brand) / .55))' }} />
        <span>High</span>
        <span className="ml-2">(each column is scaled on its own)</span>
      </div>
      <table className="w-full border-separate border-spacing-1 text-[13px]">
        <thead>
          <tr>
            <th className="px-2 py-1.5 text-left text-xs font-bold text-mute">{label ? labelOf(label) : ''}</th>
            {cols.map((c) => (
              <th key={c.key} className="px-2 py-1.5 text-center text-xs font-bold text-mute">{labelOf(c)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={rowKey(r)} onClick={onRowClick ? () => onRowClick(r) : undefined} className={cn(onRowClick && 'cursor-pointer')}>
              <td className="max-w-[12rem] truncate whitespace-nowrap px-2 py-1.5 font-semibold">{label?.cell(r)}</td>
              {cols.map((c, i) => {
                const v = numOf(textOf(c.cell(r)).trim()) ?? 0;
                const { min, max } = stats[i];
                const k = max === min ? 0.3 : (v - min) / (max - min);
                return (
                  <td
                    key={c.key}
                    className="tnum whitespace-nowrap rounded-md px-2 py-1.5 text-center font-semibold transition hover:scale-105"
                    style={{ background: `rgb(var(--brand) / ${(0.06 + k * 0.5).toFixed(3)})` }}
                  >
                    {c.cell(r)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ShareView<T>({ columns, rows, rowKey }: { columns: ViewCol<T>[]; rows: T[]; rowKey: (r: T) => string }) {
  const { label, numeric } = useViewModel(columns, rows);
  const [pick, setPick] = useState('');
  const [hot, setHot] = useState<number | null>(null);
  const col = numeric.find((c) => c.key === pick) ?? numeric[0];
  const parts = useMemo(() => {
    if (!col) return [];
    const all = rows.map((r) => ({ r, v: Math.max(0, numOf(textOf(col.cell(r)).trim()) ?? 0) })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v);
    const top = all.slice(0, 6);
    const rest = all.slice(6).reduce((a, x) => a + x.v, 0);
    return rest > 0 ? [...top, { r: null as T | null, v: rest }] : top;
  }, [rows, col]);
  if (!col) return <NoNumeric />;
  const total = parts.reduce((a, x) => a + x.v, 0) || 1;
  const R = 52, C = 2 * Math.PI * R;
  let acc = 0;
  return (
    <div className="p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-mute">Share of total by</p>
        <select value={col.key} onChange={(e) => setPick(e.target.value)} aria-label="Share by" className="h-9 rounded-lg border border-line bg-panel px-3 text-sm font-semibold text-ink">
          {numeric.map((c) => <option key={c.key} value={c.key}>{labelOf(c)}</option>)}
        </select>
      </div>
      <div className="grid items-center gap-6 md:grid-cols-[14rem_minmax(0,1fr)]">
        <div className="relative mx-auto h-56 w-56">
          <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90" aria-hidden>
            <circle cx="70" cy="70" r={R} fill="none" stroke="rgb(var(--soft))" strokeWidth="18" />
            {parts.map((x, i) => {
              const len = (x.v / total) * C;
              const el = (
                <circle
                  key={i}
                  cx="70"
                  cy="70"
                  r={R}
                  fill="none"
                  stroke={tone(i)}
                  strokeWidth={hot === i ? 22 : 18}
                  strokeDasharray={`${Math.max(0, len - 1.5)} ${C}`}
                  strokeDashoffset={-acc}
                  className="transition-all duration-300"
                />
              );
              acc += len;
              return el;
            })}
          </svg>
          <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
            <div>
              <p className="text-[11px] font-semibold text-mute">{hot !== null && parts[hot] ? (parts[hot].r ? 'Selected' : 'Others') : 'Total'}</p>
              <p className="tnum font-display text-xl font-extrabold">{fmt(hot !== null && parts[hot] ? parts[hot].v : total)}</p>
              {hot !== null && parts[hot] && <p className="text-xs font-semibold text-mute">{((parts[hot].v / total) * 100).toFixed(1)}%</p>}
            </div>
          </div>
        </div>
        <ul className="space-y-1.5">
          {parts.map((x, i) => (
            <li
              key={x.r ? rowKey(x.r) : 'others'}
              onMouseEnter={() => setHot(i)}
              onMouseLeave={() => setHot(null)}
              className={cn('grid grid-cols-[0.75rem_minmax(0,1fr)_auto_3.5rem] items-center gap-3 rounded-lg px-2 py-1.5 text-sm transition', hot === i && 'bg-soft')}
            >
              <span className="h-3 w-3 rounded-full" style={{ background: tone(i) }} />
              <span className="truncate font-semibold">{x.r && label ? label.cell(x.r) : 'Others'}</span>
              <span className="tnum font-bold">{x.r ? col.cell(x.r) : fmt(x.v)}</span>
              <span className="tnum text-right text-xs font-semibold text-mute">{((x.v / total) * 100).toFixed(1)}%</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function TilesView<T>({ columns, rows, rowKey, onRowClick }: { columns: ViewCol<T>[]; rows: T[]; rowKey: (r: T) => string; onRowClick?: (r: T) => void }) {
  const { label, numeric } = useViewModel(columns, rows);
  const [pick, setPick] = useState('');
  const col = numeric.find((c) => c.key === pick) ?? numeric[0];
  const tiles = useMemo(() => {
    if (!col) return [];
    return rows.map((r) => ({ r, v: Math.max(0, numOf(textOf(col.cell(r)).trim()) ?? 0) })).sort((a, b) => b.v - a.v).slice(0, 24);
  }, [rows, col]);
  if (!col) return <NoNumeric />;
  const max = Math.max(1, ...tiles.map((t) => t.v));
  return (
    <div className="p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-mute">Bigger tile = higher</p>
        <select value={col.key} onChange={(e) => setPick(e.target.value)} aria-label="Size by" className="h-9 rounded-lg border border-line bg-panel px-3 text-sm font-semibold text-ink">
          {numeric.map((c) => <option key={c.key} value={c.key}>{labelOf(c)}</option>)}
        </select>
      </div>
      <ul className="grid auto-rows-[5.5rem] grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6" style={{ gridAutoFlow: 'dense' }}>
        {tiles.map((t, i) => {
          const k = t.v / max;
          const span = k > 0.66 ? 'col-span-2 row-span-2' : k > 0.33 ? 'col-span-2' : '';
          return (
            <li
              key={rowKey(t.r)}
              onClick={onRowClick ? () => onRowClick(t.r) : undefined}
              className={cn('relative flex min-w-0 flex-col justify-between overflow-hidden rounded-xl border border-line p-3 transition hover:-translate-y-0.5 hover:shadow-pop', span, onRowClick && 'cursor-pointer')}
              style={{ background: `linear-gradient(140deg, rgb(var(--brand) / ${(0.08 + k * 0.4).toFixed(3)}), rgb(var(--glow) / ${(0.03 + k * 0.15).toFixed(3)}))` }}
            >
              <span className="tnum absolute right-2 top-1 font-display text-3xl font-extrabold text-ink/[0.07]">{i + 1}</span>
              <div className="min-w-0 truncate text-[13px] font-bold">{label?.cell(t.r)}</div>
              <div className="tnum truncate font-display text-lg font-extrabold leading-none">{col.cell(t.r)}</div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function TimelineView<T>({ columns, rows, rowKey, onRowClick }: { columns: ViewCol<T>[]; rows: T[]; rowKey: (r: T) => string; onRowClick?: (r: T) => void }) {
  const { label, numeric, usable } = useViewModel(columns, rows);
  const action = columns.find((c) => c.mobile === 'action');
  const chips = (numeric.length ? numeric : usable.filter((c) => c !== label)).slice(0, 5);
  return (
    <ol className="relative mx-3 my-4 space-y-3 border-l-2 border-brand/25 pl-5 sm:mx-5">
      {rows.slice(0, 80).map((r, i) => (
        <li key={rowKey(r)} onClick={onRowClick ? () => onRowClick(r) : undefined} className={cn('relative', onRowClick && 'cursor-pointer')}>
          <span className="absolute -left-[1.72rem] top-3 grid h-3.5 w-3.5 place-items-center rounded-full border-2 border-brand bg-panel" aria-hidden>
            <span className="h-1 w-1 rounded-full bg-brand" />
          </span>
          <div className="rounded-xl border border-line bg-panel px-3.5 py-2.5 transition hover:border-brand/40 hover:shadow-card">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2">
                <span className="tnum text-[11px] font-bold text-mute">#{i + 1}</span>
                <span className="min-w-0 truncate font-display text-[14px] font-bold">{label?.cell(r)}</span>
              </div>
              {action && <div className="flex shrink-0 items-center gap-1.5">{action.cell(r)}</div>}
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {chips.map((c) => (
                <span key={c.key} className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-soft/80 px-2.5 py-1 text-xs">
                  <span className="text-mute">{labelOf(c)}</span>
                  <span className="tnum truncate font-bold">{c.cell(r)}</span>
                </span>
              ))}
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}
