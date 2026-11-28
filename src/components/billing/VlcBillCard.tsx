import type * as React from "react";
import { cn } from "../../lib/cn";
import {
  BILL_CELL,
  BILL_HEAD,
  BillSheet,
  BillSignatures,
  BillSummary,
  BillTable,
} from "./BillSheet";
import type {
  BillSection,
  MilkKind,
  ShiftData,
  VlcBill,
} from "../../services/billing/vlcMilkBill.api";

/**
 * Show Record look of one VLC milk bill - the SAME layout as the Farmer Bill card:
 * "VLC Name / Date" line, one table (Date | Milk | Morning | Evening) with a bold "Cow | Total" line after
 * every milk type, then the Liter / Amount boxes and the signature lines.
 * (Print Bill / PDF have their own format, see lib/portal/vlcBillPrint.ts.)
 */
const KEYS: Array<keyof ShiftData> = ["wt", "fat", "snf", "clr", "rate", "amt"];
const HEADS = ["Wt", "Fat", "SNF", "CLR", "Rate", "Amt"];
const SHORT: Record<MilkKind, string> = { cow: "Cow", buffalo: "Buff", mix: "Mix" };

const f2 = (x: number) => x.toFixed(2);
const ZERO: ShiftData = { wt: 0, fat: 0, snf: 0, clr: 0, rate: 0, amt: 0 };
const val = (s: ShiftData | null, k: keyof ShiftData) => f2((s ?? ZERO)[k]);

interface Line {
  date: string;
  milk: string;
  m: ShiftData | null;
  e: ShiftData | null;
  total: boolean;
}

function linesOf(b: VlcBill): Line[] {
  const out: Line[] = [];
  for (const s of b.sections) {
    const name = SHORT[s.kind] ?? s.label;
    for (const d of s.days)
      out.push({ date: d.date, milk: name, m: d.m, e: d.e, total: false });
    out.push({ date: name, milk: "Total", m: s.mTotal, e: s.eTotal, total: true });
  }
  return out;
}

const sectionOf = (b: VlcBill, kind: MilkKind): BillSection | undefined =>
  b.sections.find((s) => s.kind === kind);
const literOf = (s?: BillSection) => (s ? s.mTotal.wt + s.eTotal.wt : 0);
const amountOf = (s?: BillSection) => (s ? s.mTotal.amt + s.eTotal.amt : 0);

/** Liter / Amount boxes (4 per row, like the Farmer Bill summary). */
function summaryOf(b: VlcBill): Array<Array<{ label: string; value: string }>> {
  const cow = sectionOf(b, "cow");
  const buf = sectionOf(b, "buffalo");
  const mix = sectionOf(b, "mix");
  return [
    [
      { label: "Cow Liter", value: f2(literOf(cow)) },
      { label: "Buff Liter", value: f2(literOf(buf)) },
      { label: "Mix Liter", value: f2(literOf(mix)) },
      { label: "Total Liter", value: f2(literOf(cow) + literOf(buf) + literOf(mix)) },
    ],
    [
      { label: "Cow Amt", value: f2(amountOf(cow)) },
      { label: "Buff Amount", value: f2(amountOf(buf)) },
      { label: "Mix Amount", value: f2(amountOf(mix)) },
      {
        label: "Total Amount",
        value: f2(amountOf(cow) + amountOf(buf) + amountOf(mix)),
      },
    ],
  ];
}

/** Plain text of a bill - used by the "Search any column" box. */
export function vlcBillText(b: VlcBill): string {
  return [
    b.stationId,
    b.stationName,
    b.from,
    b.to,
    ...linesOf(b).flatMap((l) => [l.date, l.milk]),
    ...summaryOf(b).flat().flatMap((p) => [p.label, p.value]),
  ].join(" ");
}

export const VlcBillCard: React.FC<{ bill: VlcBill }> = ({ bill }) => (
  <BillSheet
    nameLabel="VLC Name"
    name={`${bill.stationId} ${bill.stationName || ""}`.trim()}
    range={`${bill.from} To ${bill.to}`}
  >
    <BillTable minWidth={820} small>
      <thead>
        <tr>
          <th rowSpan={2} className={BILL_HEAD}>
            Date
          </th>
          <th rowSpan={2} className={BILL_HEAD}>
            Milk
          </th>
          <th colSpan={6} className={BILL_HEAD}>
            Morning
          </th>
          <th colSpan={6} className={BILL_HEAD}>
            Evening
          </th>
        </tr>
        <tr>
          {HEADS.map((h) => (
            <th key={`m${h}`} className={cn(BILL_HEAD, "font-semibold text-mute")}>
              {h}
            </th>
          ))}
          {HEADS.map((h) => (
            <th key={`e${h}`} className={cn(BILL_HEAD, "font-semibold text-mute")}>
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {linesOf(bill).map((d, i) => (
          <tr
            key={`${d.date}${d.milk}${i}`}
            className={d.total ? "bg-soft font-bold" : ""}
          >
            <td className={BILL_CELL}>{d.date}</td>
            <td className={BILL_CELL}>{d.milk}</td>
            {KEYS.map((k) => (
              <td key={`m${k}`} className={BILL_CELL}>
                {val(d.m, k)}
              </td>
            ))}
            {KEYS.map((k) => (
              <td key={`e${k}`} className={BILL_CELL}>
                {val(d.e, k)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </BillTable>
    <BillSummary
      minWidth={820}
      small
      rows={summaryOf(bill).map((row) =>
        row.map((p) => ({ ...p, strong: /^total/i.test(p.label) })),
      )}
    />
    <BillSignatures />
  </BillSheet>
);
