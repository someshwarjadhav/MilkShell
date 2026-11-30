import type * as React from "react";
import type { ReactNode } from "react";
import { cn } from "../../lib/cn";

/**
 * The one on-screen bill layout of the portal (Farmer Bill, CattleFeed Farmer Bill, VLC Milk Bill):
 * a card with the "<Name>: ... Date: ..." line, then the bill body centred in an 880 px box (free space left / right),
 * with small table / summary / signature blocks. Every bill page builds its bill from these pieces only.
 */
export const BILL_HEAD = "border border-line bg-soft px-2 py-1.5 text-center font-bold";
export const BILL_CELL = "border border-line px-2 py-1.5 text-center";

const BOX = "mx-auto w-full max-w-[880px]";

export const BillSheet: React.FC<{
  nameLabel: string;
  name: string;
  range: string;
  children: ReactNode;
}> = ({ nameLabel, name, range, children }) => (
  <article className="overflow-hidden rounded-2xl border border-line bg-panel">
    <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-line px-4 py-3 text-sm">
      <p>
        <span className="font-bold">{nameLabel}:</span>{" "}
        <span className="font-semibold">{name || "—"}</span>
      </p>
      <p>
        <span className="font-bold">Date:</span> <span className="tnum">{range}</span>
      </p>
    </div>
    {children}
  </article>
);

/** A table block of the bill, centred, scrolls sideways on a small screen. */
export const BillTable: React.FC<{
  children: ReactNode;
  minWidth?: number;
  small?: boolean;
  last?: boolean;
}> = ({ children, minWidth = 680, small, last }) => (
  <div className={cn(BOX, "overflow-x-auto", last ? "px-3 pb-3" : "p-3")}>
    <table
      style={{ minWidth }}
      className={cn("w-full border-collapse tnum", small ? "text-[12px]" : "text-[13px]")}
    >
      {children}
    </table>
  </div>
);

export interface BillSummaryItem {
  label: string;
  value: string;
  /** the highlighted box (Net Payment / Closing Balance / Total ...) */
  strong?: boolean;
}

/** Summary boxes (4 per row). The last box of a short row stretches to the row end. */
export const BillSummary: React.FC<{
  rows: BillSummaryItem[][];
  minWidth?: number;
  small?: boolean;
}> = ({ rows, minWidth = 680, small }) => (
  <BillTable minWidth={minWidth} small={small} last>
    <tbody>
      {rows.map((row, i) => (
        <tr key={i}>
          {row.map((p, j) => (
            <td
              key={`${p.label}${j}`}
              colSpan={j === row.length - 1 && row.length < 4 ? 5 - row.length : 1}
              className={cn("w-1/4 border border-line px-3 py-1.5", p.strong && "bg-soft")}
            >
              <span className="flex justify-between gap-3">
                <span className={cn("text-mute", p.strong && "font-bold text-ink")}>{p.label}:</span>
                <b className={p.strong && /net|closing/i.test(p.label) ? "text-base" : ""}>{p.value}</b>
              </span>
            </td>
          ))}
        </tr>
      ))}
    </tbody>
  </BillTable>
);

export const BillSignatures: React.FC = () => (
  <div className={cn(BOX, "grid gap-4 px-4 pb-4 pt-5 text-xs text-mute sm:grid-cols-2")}>
    <p className="border-t border-dashed border-line pt-1.5 text-center">Center Incharge Signature :</p>
    <p className="border-t border-dashed border-line pt-1.5 text-center">Producer Signature :</p>
  </div>
);
