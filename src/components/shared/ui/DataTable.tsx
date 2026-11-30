import type * as React from 'react';
import { useEffect, useState } from 'react';
import { cn } from '../../../lib/cn';
import { TableLoader } from '../../ui/TableLoader';
import { clipTitle } from '../../../lib/clipTitle';
import { BarsView, CardsView, HeatView, ShareView, TilesView, TimelineView, ViewSwitch, type ViewMode } from '../../ui/DataViews';

type Align = 'left' | 'right' | 'center';
type MobileRole = 'title' | 'action' | 'data' | 'hidden';

export interface Column<T> {
  key: string;
  header: React.ReactNode;
  cell: (row: T) => React.ReactNode;
  align?: Align;
  mobile?: MobileRole;
  mobileLabel?: string;
  className?: string;
  /** fixed width in px: a longer value is cut with "..." (hover shows the full text) */
  width?: number;
}

interface Props<T> {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  ariaLabel: string;
  loading?: boolean;
  minWidth?: number;
  isSelected?: (row: T) => boolean;
}

/** true from the Tailwind `md` breakpoint (768px) up: only the table OR the card list is built, never both hidden behind CSS */
const DESKTOP = '(min-width: 768px)';
function useIsDesktop(): boolean {
  const [on, setOn] = useState(() => (typeof window === 'undefined' || !window.matchMedia ? true : window.matchMedia(DESKTOP).matches));
  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const mq = window.matchMedia(DESKTOP);
    const sync = () => setOn(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);
  return on;
}

const ALIGN: Record<Align, string> = { left: 'text-left', right: 'text-right', center: 'text-center' };

// a column only gets a MAXIMUM width: it hugs its own values (no empty gap) and a longer value ends with "..."
const fixed = (w?: number): React.CSSProperties | undefined => (w ? { maxWidth: w } : undefined);

const labelOf = <T,>(c: Column<T>): string => c.mobileLabel ?? (typeof c.header === 'string' ? c.header : c.key);

// minWidth is kept for old callers but no longer forces the table wider than its box: the columns fit their content
export function DataTable<T>({ columns, rows, rowKey, ariaLabel, loading = false, isSelected }: Props<T>) {
  const desktop = useIsDesktop();
  const [view, setView] = useState<ViewMode>('table');
  if (loading) return <TableLoader label="Loading data…" />;

  const title = columns.find((c) => c.mobile === 'title');
  const action = columns.find((c) => c.mobile === 'action');
  const data = columns.filter((c) => (c.mobile ?? 'data') === 'data');

  const switcher = rows.length > 0 && (
    <div className="flex justify-end px-3 pt-3 sm:px-4">
      <ViewSwitch value={view} onChange={setView} canBars />
    </div>
  );

  if (view === 'cards') {
    return (<>{switcher}<CardsView columns={columns} rows={rows.slice(0, 300)} rowKey={rowKey} /></>);
  }
  if (view === 'bars') {
    return (<>{switcher}<BarsView columns={columns} rows={rows} rowKey={rowKey} /></>);
  }
  if (view === 'heat') {
    return (<>{switcher}<HeatView columns={columns} rows={rows.slice(0, 300)} rowKey={rowKey} /></>);
  }
  if (view === 'share') {
    return (<>{switcher}<ShareView columns={columns} rows={rows} rowKey={rowKey} /></>);
  }
  if (view === 'tiles') {
    return (<>{switcher}<TilesView columns={columns} rows={rows} rowKey={rowKey} /></>);
  }
  if (view === 'list') {
    return (<>{switcher}<TimelineView columns={columns} rows={rows} rowKey={rowKey} /></>);
  }

  return (
    <>
      {switcher}
      {desktop ? (
      <div className="scroll-x">
        <table aria-label={ariaLabel} className="clip-cells w-full text-[13px]" onMouseOver={clipTitle}>
          <thead>
            <tr className="border-b-2 border-brand/25 bg-gradient-to-b from-soft to-soft/60 text-xs tracking-wide text-mute">
              {columns.map((c) => (
                <th key={c.key} scope="col" style={fixed(c.width)} className={cn('whitespace-nowrap px-3 py-3 align-middle font-bold first:pl-4 last:pr-4', ALIGN[c.align ?? 'left'])}>
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line/50">
            {rows.map((row) => (
              // plain rows: a fade-in on every row made the table flash each time rows were added or a page was changed
              <tr key={rowKey(row)} className={cn('group transition-colors even:bg-soft/30 hover:bg-brand/[0.07] hover:[&>td:first-child]:shadow-[inset_3px_0_0_rgb(var(--brand))]', isSelected?.(row) && 'bg-brand/[0.08] [&>td:first-child]:shadow-[inset_3px_0_0_rgb(var(--brand))]')}>
                {columns.map((c) => (
                  <td key={c.key} style={fixed(c.width)} className={cn('whitespace-nowrap px-3 py-2.5 align-middle first:pl-4 last:pr-4', ALIGN[c.align ?? 'left'], c.className)}>
                    {c.cell(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      ) : (
      <ul className="space-y-3 p-3">
        {rows.slice(0, 300).map((row) => (
          <li
            key={rowKey(row)}
            className={cn('rounded-xl border border-line bg-panel px-3.5 py-3.5 shadow-sm', isSelected?.(row) && 'border-brand/50 bg-brand/[0.06]')}
          >
            {(title || action) && (
              <div className="mb-2.5 flex items-start justify-between gap-3">
                <div className="min-w-0 font-semibold">{title?.cell(row)}</div>
                {action && <div className="flex shrink-0 items-center gap-2">{action.cell(row)}</div>}
              </div>
            )}
            <dl className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
              {data.map((c) => (
                <div key={c.key} className="min-w-0 rounded-lg bg-soft/60 px-2.5 py-1.5">
                  <dt className="text-mute">{labelOf(c)}</dt>
                  <dd className="tnum mt-0.5 truncate text-sm font-semibold">{c.cell(row)}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
      )}
    </>
  );
}
