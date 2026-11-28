import type * as React from "react";

interface Item {
  name?: string | number;
  value?: number | string;
  color?: string;
  dataKey?: string | number;
}

interface Props {
  active?: boolean;
  payload?: Item[];
  label?: string | number;
  format?: (value: number, name: string) => string;
  title?: (label: string | number) => string;
}

/** The one chart tooltip of the portal (recharts `content`). */
export const ChartTip: React.FC<Props> = ({ active, payload, label, format, title }) => {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="min-w-[160px] rounded-xl border border-line bg-panel/95 px-3.5 py-3 text-xs shadow-pop backdrop-blur">
      {label !== undefined && (
        <p className="mb-2 border-b border-line pb-1.5 font-display text-[13px] font-bold text-ink">{title ? title(label) : label}</p>
      )}
      <ul className="space-y-1">
        {payload.map((p, i) => {
          const name = String(p.name ?? p.dataKey ?? "");
          const num = typeof p.value === "number" ? p.value : Number(p.value ?? 0);
          return (
            <li key={`${name}-${i}`} className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-1.5 text-mute">
                <span className="h-2.5 w-2.5 rounded-[4px]" style={{ background: p.color }} aria-hidden />
                {name}
              </span>
              <span className="tnum font-semibold text-ink">
                {format ? format(num, name) : typeof p.value === "number" ? num : p.value}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
