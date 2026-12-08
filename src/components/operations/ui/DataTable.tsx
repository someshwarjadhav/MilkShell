import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react';
import { cn } from '../../../lib/portal/cn';
import { DEFAULT_PAGE_SIZE, PAGE_SIZE_OPTIONS } from '../../../lib/portal/global';
import { PageBar } from './PageBar';
import { TableTopBar } from './ResultPerPage';
import { EmptyState } from '../EmptyState';
import { clipTitle } from '../../../lib/clipTitle';
import { BarsView, CardsView, HeatView, ShareView, TilesView, TimelineView, ViewSwitch, type ViewMode } from '../../ui/DataViews';

export interface Column<T> {
  key: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  sort?: (row: T) => number | string;
  align?: 'left' | 'right' | 'center';
  className?: string;
  /** fixed width in px: a longer value is cut with "..." (hover shows the full text) */
  width?: number;
}

interface Props<T> {
  columns: Column<T>[];
  rows: T[];
  rowKey: (r: T) => string;
  pageSize?: number;
  pageSizes?: number[];
  onRowClick?: (r: T) => void;
  empty?: ReactNode;
  footerRow?: ReactNode;
  sizeLabel?: string;
  /** Minimum table width in px before the table scrolls sideways (default 640). */
  minWidth?: number;
  /** Extra classes for a row, e.g. to highlight the row being edited. */
  rowClassName?: (r: T) => string | undefined;
}

export function DataTable<T>({ columns, rows, rowKey, pageSize = DEFAULT_PAGE_SIZE, pageSizes = PAGE_SIZE_OPTIONS, onRowClick, empty, footerRow, rowClassName }: Props<T>) {
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [dir, setDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(0);
  const [view, setView] = useState<ViewMode>('table');
  const [size, setSize] = useState(pageSizes.includes(pageSize) ? pageSize : pageSizes[0] ?? DEFAULT_PAGE_SIZE);

  useEffect(() => setPage(0), [rows.length, size]);

  const sorted = useMemo(() => {
    const col = columns.find((c) => c.key === sortKey);
    if (!col?.sort) return rows;
    const get = col.sort;
    return [...rows].sort((a, b) => {
      const x = get(a), y = get(b);
      const r = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y));
      return dir === 'asc' ? r : -r;
    });
  }, [rows, columns, sortKey, dir]);

  const pages = Math.max(1, Math.ceil(sorted.length / size));
  const cur = Math.min(page, pages - 1);
  const slice = sorted.slice(cur * size, cur * size + size);
  const align = (a?: string) => (a === 'right' ? 'text-right' : a === 'center' ? 'text-center' : 'text-left');

  const toggle = (c: Column<T>) => {
    if (!c.sort) return;
    if (sortKey === c.key) setDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else { setSortKey(c.key); setDir('desc'); }
  };

  return (
    <div>
      {rows.length > 0 && (
        <div className="mb-2 flex justify-end">
          <ViewSwitch value={view} onChange={setView} canBars />
        </div>
      )}
      {rows.length > 0 && <TableTopBar total={sorted.length} page={cur + 1} size={size} onSize={setSize} sizes={pageSizes} />}
      {view === 'cards' && rows.length > 0 && <CardsView columns={columns} rows={slice} rowKey={rowKey} onRowClick={onRowClick} />}
      {view === 'bars' && rows.length > 0 && <BarsView columns={columns} rows={slice} rowKey={rowKey} />}
      {view === 'heat' && rows.length > 0 && <HeatView columns={columns} rows={slice} rowKey={rowKey} onRowClick={onRowClick} />}
      {view === 'share' && rows.length > 0 && <ShareView columns={columns} rows={slice} rowKey={rowKey} />}
      {view === 'tiles' && rows.length > 0 && <TilesView columns={columns} rows={slice} rowKey={rowKey} onRowClick={onRowClick} />}
      {view === 'list' && rows.length > 0 && <TimelineView columns={columns} rows={slice} rowKey={rowKey} onRowClick={onRowClick} />}
      <div className={cn('overflow-x-auto rounded-xl border border-line/80 bg-panel', view !== 'table' && 'hidden')}>
        <table className="clip-cells w-full border-separate border-spacing-0 text-[13px]" onMouseOver={clipTitle}>
          <thead>
            <tr>
              {columns.map((c) => (
                <th
                  key={c.key}
                  scope="col"
                  style={c.width ? { maxWidth: c.width } : undefined}
                  className={cn('sticky top-0 whitespace-nowrap border-b-2 border-brand/25 bg-gradient-to-b from-soft to-soft/70 px-3 py-3 text-xs font-bold tracking-wide text-mute first:pl-4 last:pr-4', align(c.align), c.className)}
                >
                  {c.sort ? (
                    <button onClick={() => toggle(c)} className={cn('inline-flex items-center gap-1 hover:text-ink', c.align === 'right' && 'flex-row-reverse')}>
                      {c.header}
                      {sortKey === c.key ? (dir === 'asc' ? <ArrowUp size={12} /> : <ArrowDown size={12} />) : <ChevronsUpDown size={12} className="opacity-50" />}
                    </button>
                  ) : c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {slice.map((r) => (
              <tr
                key={rowKey(r)}
                onClick={onRowClick ? () => onRowClick(r) : undefined}
                className={cn('group transition-colors even:bg-soft/30 hover:bg-brand/[0.07] hover:[&>td:first-child]:shadow-[inset_3px_0_0_rgb(var(--brand))]', onRowClick && 'cursor-pointer', rowClassName?.(r))}
              >
                {columns.map((c) => (
                  <td key={c.key} style={c.width ? { maxWidth: c.width } : undefined} className={cn('whitespace-nowrap border-b border-line/50 px-3 py-2.5 tnum first:pl-4 last:pr-4 group-last:border-b-0', align(c.align), c.className)}>
                    {c.cell(r)}
                  </td>
                ))}
              </tr>
            ))}
            {footerRow}
          </tbody>
        </table>
      </div>
      {rows.length === 0 && (empty ?? <EmptyState title="No records for these filters" hint="Widen the date range or pick another centre." />)}
      {rows.length > 0 && <PageBar total={sorted.length} page={cur + 1} size={size} onPage={(p) => setPage(p - 1)} sizes={pageSizes} />}
    </div>
  );
}
