import type * as React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Scale, Search, SearchX, SlidersHorizontal } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { DateRangeFields } from "../../../components/ui/DateRangeFields";
import { EmptyState } from "../../../components/ui/EmptyState";
import { ExportBar } from "../../../components/ui/ExportBar";
import { Field, SelectField } from "../../../components/ui/Fields";
import { Segmented } from "../../../components/ui/Segmented";
import {
  GroupedTable,
  type GroupColumn,
} from "../../../components/ui/GroupedTable";
import { KindChip } from "../../../components/ui/KindChip";
import { PageHeader } from "../../../components/ui/PageHeader";
import { Pagination } from "../../../components/ui/Pagination";
import { Panel } from "../../../components/ui/Panel";
import { ReportLoader } from "../../../components/ui/ReportLoader";
import { TableSearch } from "../../../components/ui/TableSearch";
import { TableToolbar } from "../../../components/ui/TableToolbar";
import { Toast } from "../../../components/ui/Toast";
import { reportActions } from "../../../components/ui/reportActions";
import type { ExportTable } from "../../../assets/excel/exporters";
import type { Party } from "../../../data/dispatch";
import { usePagination } from "../../../hooks/usePagination";
import { useToast } from "../../../hooks/useToast";
import { cn } from "../../../lib/cn";
import { validateDateRange, validatePastLimit } from "../../../lib/dateRange";
import { fmtDate, fmtDateLong, nf, toISO } from "../../../lib/format";
import { filterRows } from "../../../lib/tableSearch";
import {
  loadReconciliation,
  type ReconMilkCode,
  type ReconRecord,
  type ReconShiftCode,
} from "../../../services/report/milkReconciliation.api";
import { loadMilkPurchaseParties } from "../../../services/transaction/tankerDispatch.api";

const SHIFT_CODE: Record<ShiftFilter, ReconShiftCode> = {
  all: "Z",
  Morning: "M",
  Evening: "E",
};
const MILK_CODE: Record<MilkFilter, ReconMilkCode> = {
  all: "Z",
  cow: "C",
  buffalo: "B",
  mix: "M",
};

/**
 * Milk Reconciliation.
 * Acknowledgement (EntryType A) minus Dispatch (EntryType D), per date / shift / milk / party.
 * A negative difference is milk lost on the way (Loss); a positive one is a Profit (the plant received more).
 */

type MilkFilter = ReconRecord["milk"] | "all";
type ShiftFilter = ReconRecord["shift"] | "all";

interface Filters {
  partyId: string;
  milk: MilkFilter;
  shift: ShiftFilter;
  fromDate: string;
  toDate: string;
}

const MILK_FILTER_OPTIONS: { value: MilkFilter; label: string }[] = [
  { value: "cow", label: "Cow" },
  { value: "buffalo", label: "Buffalo" },
  { value: "mix", label: "Mix" },
  { value: "all", label: "Both" },
];
const SHIFT_FILTER_OPTIONS: { value: ShiftFilter; label: string }[] = [
  { value: "Morning", label: "Morning" },
  { value: "Evening", label: "Evening" },
  { value: "all", label: "Both" },
];
const SEGMENT = "w-full [&>button]:h-9 [&>button]:flex-1";

type Result = "Loss" | "Profit" | "Match" | "Not Acknowledged";

interface ReconRow {
  id: string;
  date: string;
  shift: "Morning" | "Evening";
  milk: ReconRecord["milk"];
  party: string;
  dQty: number;
  dFat: number;
  dSnf: number;
  dRate: number;
  dAmt: number;
  aQty: number;
  aFat: number;
  aSnf: number;
  aRate: number;
  aAmt: number;
  qtyDiff: number;
  fatDiff: number;
  snfDiff: number;
  amtDiff: number;
  result: Result;
}

const r2 = (n: number): number => Math.round(n * 100) / 100;
const KIND_ORDER: Record<string, number> = { cow: 0, buffalo: 1, mix: 2 };
const KIND_TEXT: Record<string, string> = {
  cow: "Cow",
  buffalo: "Buffalo",
  mix: "Mix",
};

const defaults = (): Filters => {
  const today = toISO(new Date());
  return { partyId: "all", milk: "all", shift: "all", fromDate: today, toDate: today };
};

/** Sum of the quantities with the fat / SNF averaged by quantity. */
const merge = (list: ReconRecord[]) => {
  const qty = list.reduce((a, r) => a + r.qty, 0);
  return {
    qty,
    fat: qty ? list.reduce((a, r) => a + r.fat * r.qty, 0) / qty : 0,
    snf: qty ? list.reduce((a, r) => a + r.snf * r.qty, 0) / qty : 0,
    amt: list.reduce((a, r) => a + r.amount, 0),
  };
};

const buildRows = (records: ReconRecord[]): ReconRow[] => {
  const groups = new Map<string, { d: ReconRecord[]; a: ReconRecord[] }>();
  for (const r of records) {
    const key = `${r.date}|${r.shift}|${r.milk}|${r.partyId || r.party}`;
    const g = groups.get(key) ?? { d: [], a: [] };
    (r.entry === "D" ? g.d : g.a).push(r);
    groups.set(key, g);
  }
  const out: ReconRow[] = [];
  for (const [id, g] of groups) {
    const first = g.d[0] ?? g.a[0];
    if (!first) continue;
    const d = merge(g.d);
    const a = merge(g.a);
    const qtyDiff = r2(a.qty - d.qty);
    const result: Result =
      g.a.length === 0
        ? "Not Acknowledged"
        : qtyDiff < 0
          ? "Loss"
          : qtyDiff > 0
            ? "Profit"
            : "Match";
    out.push({
      id,
      date: first.date,
      shift: first.shift,
      milk: first.milk,
      party: first.party,
      dQty: r2(d.qty),
      dFat: r2(d.fat),
      dSnf: r2(d.snf),
      dRate: d.qty ? r2(d.amt / d.qty) : 0,
      dAmt: r2(d.amt),
      aQty: r2(a.qty),
      aFat: r2(a.fat),
      aSnf: r2(a.snf),
      aRate: a.qty ? r2(a.amt / a.qty) : 0,
      aAmt: r2(a.amt),
      qtyDiff,
      fatDiff: r2(a.fat - d.fat),
      snfDiff: r2(a.snf - d.snf),
      amtDiff: r2(a.amt - d.amt),
      result,
    });
  }
  return out.sort(
    (x, y) =>
      x.date.localeCompare(y.date) ||
      (x.shift === y.shift ? 0 : x.shift === "Morning" ? -1 : 1) ||
      x.party.localeCompare(y.party) ||
      (KIND_ORDER[x.milk] ?? 9) - (KIND_ORDER[y.milk] ?? 9),
  );
};

const RESULT_TONE: Record<Result, string> = {
  Loss: "text-danger",
  Profit: "text-ok",
  Match: "text-mute",
  "Not Acknowledged": "text-warn",
};

const num =
  (pick: (r: ReconRow) => number, d = 2) =>
  (r: ReconRow) => <span className="tnum">{nf(pick(r), d)}</span>;

/** Difference of Acknowledgement - Dispatch: red (negative) when milk is lost, green (positive) when the plant received more. */
const diff =
  (pick: (r: ReconRow) => number, bold = false) =>
  (r: ReconRow) => {
    const v = pick(r);
    return (
      <span
        className={cn(
          "tnum",
          bold && "font-semibold",
          v < 0 ? "text-danger" : v > 0 ? "text-ok" : "",
        )}
      >
        {nf(v, 2)}
      </span>
    );
  };

const dateKey = (r: ReconRow): string => r.date;
const shiftKey = (r: ReconRow): string => `${r.date}|${r.shift}`;

const COLUMNS: GroupColumn<ReconRow>[] = [
  {
    key: "date",
    header: "Date",
    group: dateKey,
    cell: (r) => <span className="tnum">{fmtDateLong(r.date)}</span>,
  },
  { key: "shift", header: "Shift", group: shiftKey, cell: (r) => r.shift },
  {
    key: "party",
    header: "Party",
    cell: (r) => <span className="font-semibold">{r.party || "—"}</span>,
  },
  { key: "milk", header: "Milk Type", cell: (r) => <KindChip kind={r.milk} /> },
  { key: "dQty", header: "Dispatch Qty", align: "right", cell: num((r) => r.dQty) },
  { key: "dFat", header: "Dispatch Fat", align: "right", cell: num((r) => r.dFat) },
  { key: "dSnf", header: "Dispatch SNF", align: "right", cell: num((r) => r.dSnf) },
  { key: "dRate", header: "Dispatch Rate", align: "right", cell: num((r) => r.dRate) },
  {
    key: "dAmt",
    header: "Dispatch Amount",
    align: "right",
    cell: (r) => <span className="tnum font-semibold">{nf(r.dAmt, 2)}</span>,
  },
  { key: "aQty", header: "Ack Qty", align: "right", cell: num((r) => r.aQty) },
  { key: "aFat", header: "Ack Fat", align: "right", cell: num((r) => r.aFat) },
  { key: "aSnf", header: "Ack SNF", align: "right", cell: num((r) => r.aSnf) },
  { key: "aRate", header: "Ack Rate", align: "right", cell: num((r) => r.aRate) },
  {
    key: "aAmt",
    header: "Ack Amount",
    align: "right",
    cell: (r) => <span className="tnum font-semibold">{nf(r.aAmt, 2)}</span>,
  },
  { key: "qtyDiff", header: "Qty Diff", align: "right", cell: diff((r) => r.qtyDiff, true) },
  { key: "fatDiff", header: "Fat Diff", align: "right", cell: diff((r) => r.fatDiff) },
  { key: "snfDiff", header: "SNF Diff", align: "right", cell: diff((r) => r.snfDiff) },
  { key: "amtDiff", header: "Amount Diff", align: "right", cell: diff((r) => r.amtDiff, true) },
  {
    key: "result",
    header: "Result",
    align: "center",
    cell: (r) => (
      <span className={cn("text-xs font-semibold", RESULT_TONE[r.result])}>
        {r.result}
      </span>
    ),
  },
];

const HEADER_GROUPS = [
  { label: "", span: 4 },
  { label: "Dispatch", span: 5 },
  { label: "Acknowledgement", span: 5 },
  { label: "Difference (Acknowledgement − Dispatch)", span: 4 },
  { label: "", span: 1 },
];

const TOTAL =
  "tnum border border-line bg-soft/60 px-3 py-2.5 text-center text-xs font-semibold leading-relaxed";

const sum = (rows: ReconRow[], pick: (r: ReconRow) => number): number =>
  rows.reduce((a, r) => a + pick(r), 0);

const Totals = (rows: ReconRow[]) => {
  // A dispatch that is not acknowledged yet is not counted as a loss.
  const done = rows.filter((r) => r.result !== "Not Acknowledged");
  const loss = -sum(
    done.filter((r) => r.qtyDiff < 0),
    (r) => r.qtyDiff,
  );
  const profit = sum(
    done.filter((r) => r.qtyDiff > 0),
    (r) => r.qtyDiff,
  );
  const lossAmt = -sum(
    done.filter((r) => r.qtyDiff < 0),
    (r) => r.amtDiff,
  );
  const profitAmt = sum(
    done.filter((r) => r.qtyDiff > 0),
    (r) => r.amtDiff,
  );
  return {
    dispatchAmt: sum(rows, (r) => r.dAmt),
    ackAmt: sum(rows, (r) => r.aAmt),
    lossAmt,
    profitAmt,
    netAmt: lossAmt - profitAmt,
    dispatch: sum(rows, (r) => r.dQty),
    ack: sum(rows, (r) => r.aQty),
    pending: sum(
      rows.filter((r) => r.result === "Not Acknowledged"),
      (r) => r.dQty,
    ),
    loss,
    profit,
    net: loss - profit,
  };
};

const ReconFooter: React.FC<{ all: ReconRow[] }> = ({ all }) => {
  const t = Totals(all);
  return (
    <tfoot>
      <tr>
        <td className="border border-line px-3 py-2.5 text-center text-xs font-bold">
          Total :
        </td>
        <td colSpan={3} className="border border-line" />
        <td colSpan={5} className={TOTAL}>
          Dispatch Lit : {nf(t.dispatch, 2)}
          <br />
          Amt : {nf(t.dispatchAmt, 2)}
        </td>
        <td colSpan={5} className={TOTAL}>
          Ack Lit : {nf(t.ack, 2)}
          <br />
          Amt : {nf(t.ackAmt, 2)}
          {t.pending > 0 && (
            <>
              <br />
              Not acknowledged : {nf(t.pending, 2)}
            </>
          )}
        </td>
        <td colSpan={4} className={TOTAL}>
          <span className="text-danger">
            Loss : {nf(t.loss, 2)} L / {nf(t.lossAmt, 2)}
          </span>
          <br />
          <span className="text-ok">
            Profit : {nf(t.profit, 2)} L / {nf(t.profitAmt, 2)}
          </span>
          <br />
          Net Loss : {nf(t.net, 2)} L / {nf(t.netAmt, 2)}
        </td>
        <td className="border border-line" />
      </tr>
    </tfoot>
  );
};

const MilkReconciliation: React.FC = () => {
  const toast = useToast();
  const resultsRef = useRef<HTMLDivElement>(null);

  const [parties, setParties] = useState<Party[]>([]);
  useEffect(() => {
    let live = true;
    loadMilkPurchaseParties()
      .then((list) => live && setParties(list))
      .catch(
        (e) =>
          live &&
          toast.show(
            e instanceof Error ? e.message : "The party list could not be loaded.",
            "error",
          ),
      );
    return () => {
      live = false;
    };
  }, []);
  const partyOptions = useMemo(
    () => [
      { value: "all", label: "All Parties" },
      ...parties.filter((p) => p.id).map((p) => ({ value: p.id, label: p.name })),
    ],
    [parties],
  );

  const [draft, setDraft] = useState<Filters>(defaults);
  const [applied, setApplied] = useState<Filters>(defaults);
  const [error, setError] = useState<string | undefined>();
  const [submitted, setSubmitted] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [failure, setFailure] = useState("");
  const [records, setRecords] = useState<ReconRecord[]>([]);
  const [needle, setNeedle] = useState("");

  // Milk type and shift narrow the loaded records (the party and dates go to the API).
  const allRows = useMemo(
    () =>
      buildRows(
        records.filter(
          (r) =>
            (applied.milk === "all" || r.milk === applied.milk) &&
            (applied.shift === "all" || r.shift === applied.shift),
        ),
      ),
    [records, applied.milk, applied.shift],
  );
  const rows = useMemo(
    () =>
      filterRows(allRows, needle, (r) => [
        r.date,
        fmtDateLong(r.date),
        r.shift,
        r.party,
        KIND_TEXT[r.milk] ?? r.milk,
        r.dQty,
        r.aQty,
        r.qtyDiff,
        r.result,
      ]),
    [allRows, needle],
  );
  const pager = usePagination(rows);

  const run = async (f: Filters) => {
    setFetching(true);
    setFailure("");
    try {
      // "All Parties" sends every party id of the plant, like the party combo lists them.
      const partyIds =
        f.partyId === "all"
          ? (parties.length ? parties : await loadMilkPurchaseParties())
              .map((p) => p.id)
              .filter(Boolean)
          : [f.partyId];
      setRecords(
        await loadReconciliation({
          from: f.fromDate,
          to: f.toDate,
          partyIds,
          shift: SHIFT_CODE[f.shift],
          milk: MILK_CODE[f.milk],
        }),
      );
    } catch (e) {
      setRecords([]);
      setFailure(
        e instanceof Error ? e.message : "The report could not be loaded.",
      );
    } finally {
      setFetching(false);
    }
  };

  const submit = () => {
    const rangeError =
      validateDateRange(draft.fromDate, draft.toDate) ??
      validatePastLimit(draft.fromDate);
    if (rangeError) {
      setError(rangeError);
      return;
    }
    setError(undefined);
    setApplied(draft);
    setSubmitted(true);
    setNeedle("");
    pager.reset();
    void run(draft);
    window.setTimeout(
      () =>
        resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
      60,
    );
  };

  const buildTable = (): ExportTable => ({
    filename: `milk-reconciliation-${applied.fromDate}-${applied.toDate}`,
    title: "Milk Reconciliation",
    subtitle: `${applied.partyId === "all" ? "All Parties" : (parties.find((p) => p.id === applied.partyId)?.name ?? "")}  |  ${applied.milk === "all" ? "Cow, Buffalo & Mix" : (KIND_TEXT[applied.milk] ?? applied.milk)}  |  ${applied.shift === "all" ? "Morning & Evening" : applied.shift}  |  ${fmtDate(applied.fromDate)} to ${fmtDate(applied.toDate)}`,
    headerGroups: HEADER_GROUPS,
    columns: [
      { header: "Date" },
      { header: "Shift" },
      { header: "Party" },
      { header: "Milk Type" },
      { header: "Dispatch Qty", type: "dec2", total: "sum" },
      { header: "Dispatch Fat", type: "dec2", total: { wavg: 4 } },
      { header: "Dispatch SNF", type: "dec2", total: { wavg: 4 } },
      { header: "Dispatch Rate", type: "dec2", total: { ratio: [8, 4] } },
      { header: "Dispatch Amount", type: "dec2", total: "sum" },
      { header: "Ack Qty", type: "dec2", total: "sum" },
      { header: "Ack Fat", type: "dec2", total: { wavg: 9 } },
      { header: "Ack SNF", type: "dec2", total: { wavg: 9 } },
      { header: "Ack Rate", type: "dec2", total: { ratio: [13, 9] } },
      { header: "Ack Amount", type: "dec2", total: "sum" },
      { header: "Qty Diff", type: "dec2", total: "sum" },
      { header: "Fat Diff", type: "dec2", total: { diff: [10, 5] } },
      { header: "SNF Diff", type: "dec2", total: { diff: [11, 6] } },
      { header: "Amount Diff", type: "dec2", total: "sum" },
      { header: "Result" },
    ],
    rows: rows.map((r) => [
      fmtDateLong(r.date),
      r.shift,
      r.party,
      KIND_TEXT[r.milk] ?? r.milk,
      r.dQty,
      r.dFat,
      r.dSnf,
      r.dRate,
      r.dAmt,
      r.aQty,
      r.aFat,
      r.aSnf,
      r.aRate,
      r.aAmt,
      r.qtyDiff,
      r.fatDiff,
      r.snfDiff,
      r.amtDiff,
      r.result,
    ]),
    totals: ["Total", ...new Array<string>(18).fill("")],
    merge: [
      { col: 0, by: [0] },
      { col: 1, by: [0, 1] },
    ],
  });

  const actions = reportActions({
    build: buildTable,
    count: rows.length,
    unit: "rows",
    toast: toast.show,
    without: ["print"],
  });

  const loading = fetching && allRows.length === 0;

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        title="Milk Reconciliation"
        subtitle="Milk and amount dispatched against what the plant acknowledged. Difference = Acknowledgement − Dispatch."
      />

      <section
        aria-label="Milk Reconciliation"
        className="overflow-hidden rounded-2xl border border-line bg-panel shadow-card"
      >
        <header className="flex items-center gap-3 border-b border-line bg-gradient-to-r from-brand/10 via-brand/[0.03] to-transparent px-4 py-3.5 sm:px-5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand text-brand-ink shadow-card">
            <Scale size={17} aria-hidden />
          </span>
          <div>
            <h2 className="font-display text-base font-semibold leading-tight">
              Reconciliation Info
            </h2>
            <p className="text-xs text-mute">
              Pick the party, milk type, shift and dates, then press Submit.
            </p>
          </div>
        </header>
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          className="grid gap-x-4 gap-y-4 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-12"
        >
          <SelectField
            wrapperClassName="xl:col-span-4"
            label="Party"
            value={draft.partyId}
            onChange={(partyId) => setDraft((d) => ({ ...d, partyId }))}
            options={partyOptions}
          />
          <Field label="Milk Type" className="xl:col-span-4">
            <Segmented<MilkFilter>
              label="Milk Type"
              value={draft.milk}
              onChange={(milk) => setDraft((d) => ({ ...d, milk }))}
              options={MILK_FILTER_OPTIONS}
              className={SEGMENT}
            />
          </Field>
          <Field label="Shift" className="xl:col-span-4">
            <Segmented<ShiftFilter>
              label="Shift"
              value={draft.shift}
              onChange={(shift) => setDraft((d) => ({ ...d, shift }))}
              options={SHIFT_FILTER_OPTIONS}
              className={SEGMENT}
            />
          </Field>
          <div className="sm:col-span-2 xl:col-span-12">
            <DateRangeFields
              from={draft.fromDate}
              to={draft.toDate}
              onChange={({ from, to }) =>
                setDraft((d) => ({
                  ...d,
                  ...(from !== undefined ? { fromDate: from } : {}),
                  ...(to !== undefined ? { toDate: to } : {}),
                }))
              }
              error={error}
            />
          </div>
          <div className="sm:col-span-2 xl:col-span-12">
            <Button
              type="submit"
              size="lg"
              disabled={fetching}
              icon={<Search size={16} aria-hidden />}
              className="group h-11 w-full bg-gradient-to-r from-brand to-glow"
            >
              Submit
            </Button>
          </div>
        </form>
      </section>

      {failure && (
        <div
          role="alert"
          className="rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger"
        >
          {failure}{" "}
          <button className="ml-2 underline" onClick={() => void run(applied)}>
            Retry
          </button>
        </div>
      )}

      <div ref={resultsRef} className="scroll-mt-20">
        <Panel bodyClassName="!p-0">
          {!submitted ? (
            <EmptyState
              icon={SlidersHorizontal}
              title="Set your filters first"
              text="Choose the options above and press Submit to load the data."
            />
          ) : (
            <>
              <TableToolbar
                from={pager.from}
                to={pager.to}
                total={pager.total}
                pageSize={pager.pageSize}
                onPageSize={pager.setPageSize}
                sizeLabel="Result per page"
                filters={
                  <TableSearch
                    value={needle}
                    onChange={(v) => {
                      setNeedle(v);
                      pager.reset();
                    }}
                  />
                }
                actions={
                  <ExportBar
                    actions={actions}
                    disabled={fetching || rows.length === 0}
                  />
                }
              />

              {loading ? (
                <ReportLoader
                  label="Loading milk reconciliation…"
                  done={0}
                  total={1}
                />
              ) : rows.length === 0 ? (
                <EmptyState
                  icon={SearchX}
                  title="No records found"
                  text={
                    needle.trim()
                      ? "Nothing matches your search."
                      : "No dispatch or acknowledgement found for these filters."
                  }
                />
              ) : (
                <GroupedTable
                  columns={COLUMNS}
                  rows={pager.visible}
                  rowKey={(r) => r.id}
                  ariaLabel="Milk reconciliation"
                  headerGroups={HEADER_GROUPS}
                  footer={<ReconFooter all={rows} />}
                  minWidth={1700}
                />
              )}

              {!loading && rows.length > 0 && (
                <Pagination
                  page={pager.page}
                  pageSize={pager.pageSize}
                  total={pager.total}
                  onPage={pager.goTo}
                  onPageSize={pager.setPageSize}
                  showSize={false}
                />
              )}
            </>
          )}
        </Panel>
      </div>

      <Toast message={toast.message} onClose={toast.close} />
    </div>
  );
};

export default MilkReconciliation;
