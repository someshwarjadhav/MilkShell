import type * as React from "react";
import { useMemo, useRef, useState } from "react";
import {
  Droplets,
  FlaskConical,
  Milk,
  Moon,
  Search,
  SearchX,
  SlidersHorizontal,
  Store,
  Sun,
} from "lucide-react";
import {
  useMilkVlccEntries,
  useMilkCenterOptions,
  useReportScope,
  centreIdsFor,
  apiMilk,
  apiShift,
} from "../../hooks/useMilkReportData";
import { useWarmCentres } from "../../hooks/useWarmCentres";
import { KIND_OPTIONS, SHIFT_OPTIONS, type Shift } from "../../data/masters";
import type { MilkKind } from "../../types";
import { ReportLoader } from "../../components/ui/ReportLoader";
import { Button } from "../../components/ui/Button";
import {
  GroupedTable,
  type GroupColumn,
} from "../../components/ui/GroupedTable";
import { EmptyState } from "../../components/ui/EmptyState";
import { ExportBar, type ExportAction } from "../../components/ui/ExportBar";
import { reportActions } from "../../components/ui/reportActions";
import { PartialNotice } from "../../components/ui/PartialNotice";
import {
  withFormulaTotals,
  type ExportTable,
  type MergeSpec,
} from "../../assets/excel/exporters";
import { Field, SelectField } from "../../components/ui/Fields";
import { DateRangeFields } from "../../components/ui/DateRangeFields";
import { Segmented } from "../../components/ui/Segmented";
import { PageHeader } from "../../components/ui/PageHeader";
import { useReportTable } from "../../hooks/useSessionData";
import { Pagination } from "../../components/ui/Pagination";
import { Panel } from "../../components/ui/Panel";
import { StatCard } from "../../components/ui/StatCard";
import { TableToolbar } from "../../components/ui/TableToolbar";
import { Toast } from "../../components/ui/Toast";
import { usePagination } from "../../hooks/usePagination";
import { useToast } from "../../hooks/useToast";
import { cn } from "../../lib/cn";
import { fmtDate, fmtDateLong, nf, toISO } from "../../lib/format";
import { validateDateRange, validatePastLimit } from "../../lib/dateRange";
import { MSG } from "../../lib/messages";

/* ---------- Types ---------- */

/** Filter keys = API request params (VLC Name -> vlcId, Milk Type -> milkType, Shift -> shift, From/To Date). */
type KindFilter = MilkKind | "both";
type ShiftFilter = Shift | "both";

const KIND_FILTER_OPTIONS: { value: KindFilter; label: string }[] = [
  ...KIND_OPTIONS,
  { value: "both", label: "Both" },
];
const SHIFT_FILTER_OPTIONS: { value: ShiftFilter; label: string }[] = [
  ...SHIFT_OPTIONS,
  { value: "both", label: "Both" },
];

interface Filters {
  plant: string;
  vlcId: string;
  milkType: KindFilter;
  shift: ShiftFilter;
  fromDate: string;
  toDate: string;
}

/** One table row = one collection line of a VLC (no summing): date, milk type, shift. */
interface VlccRow {
  id: string;
  stationId: string;
  /** custom station id shown in the grid / exports (stationId stays the real id used for grouping) */
  stationCode: string;
  village: string;
  date: string;
  shift: Shift;
  /** Cow / Buffalo / Mix - every milk type is its own row, so the two are never added together */
  milk: MilkKind;
  liter: number;
  kg: number;
  fat: number;
  snf: number;
  clr: number;
  rate: number;
  amount: number;
  kgFat: number;
  kgSnf: number;
}

/* ---------- Data source (dummy) ---------- */

/* ---------- Filter card ---------- */

interface FilterProps {
  value: Filters;
  onChange: (patch: Partial<Filters>) => void;
  onSubmit: () => void;
  error?: string;
  loading?: boolean;
}

const SEGMENT = "w-full [&>button]:h-9 [&>button]:flex-1";

const VlccFilters: React.FC<
  FilterProps & { options: { value: string; label: string }[] }
> = ({ value, options, onChange, onSubmit, error, loading }) => (
  <section
    aria-label="User Info"
    className="overflow-hidden rounded-2xl border border-line bg-panel shadow-card"
  >
    <header className="flex items-center gap-3 border-b border-line bg-gradient-to-r from-brand/10 via-brand/[0.03] to-transparent px-4 py-3.5 sm:px-5">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand text-brand-ink shadow-card">
        <SlidersHorizontal size={17} aria-hidden />
      </span>
      <div>
        <h2 className="font-display text-base font-semibold leading-tight">
          User Info
        </h2>
        <p className="text-xs text-mute">
          Pick the VLC, milk, shift and dates, then press Submit.
        </p>
      </div>
    </header>

    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className="grid gap-x-4 gap-y-4 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-12"
    >
      <SelectField
        wrapperClassName="xl:col-span-6"
        label="VLC Name"
        value={value.vlcId}
        onChange={(vlcId) => onChange({ vlcId })}
        options={options}
      />
      <Field label="Milk Type" className="xl:col-span-3">
        <Segmented<KindFilter>
          label="Milk Type"
          value={value.milkType}
          onChange={(milkType) => onChange({ milkType })}
          options={KIND_FILTER_OPTIONS}
          className={SEGMENT}
        />
      </Field>
      <Field label="Shift" className="xl:col-span-3">
        <Segmented<ShiftFilter>
          label="Shift"
          value={value.shift}
          onChange={(shift) => onChange({ shift })}
          options={SHIFT_FILTER_OPTIONS}
          className={SEGMENT}
        />
      </Field>

      <div className="sm:col-span-2 xl:col-span-6">
        <DateRangeFields
          from={value.fromDate}
          to={value.toDate}
          onChange={({ from, to }) =>
            onChange({
              ...(from !== undefined ? { fromDate: from } : {}),
              ...(to !== undefined ? { toDate: to } : {}),
            })
          }
          error={error}
        />
      </div>

      <div className="flex items-end sm:col-span-2 xl:col-span-6">
        <Button
          type="submit"
          size="lg"
          disabled={loading}
          icon={<Search size={16} aria-hidden />}
          className="group h-11 w-full bg-gradient-to-r from-brand to-glow"
        >
          Submit
        </Button>
      </div>
    </form>
  </section>
);

/* ---------- Page ---------- */

const defaults = (): Filters => {
  const today = toISO(new Date());
  // plant / VLC '' = first plant and its first centre (no "All" row)
  return {
    plant: "",
    vlcId: "",
    milkType: "both",
    shift: "both",
    fromDate: today,
    toDate: today,
  };
};

/** STIPL layout: Station Id + Village are ONE merged cell for the whole centre. */
const MILK_LABEL: Record<MilkKind, string> = {
  cow: "Cow",
  buffalo: "Buffalo",
  mix: "Mix",
};
const MILK_RANK: Record<MilkKind, number> = { cow: 0, buffalo: 1, mix: 2 };
const stationKey = (r: VlccRow): string => r.stationId;

const COLUMNS: GroupColumn<VlccRow>[] = [
  {
    key: "station",
    header: "Station Id",
    group: stationKey,
    cell: (r) => (
      <span className="tnum rounded-md bg-soft px-2 py-0.5 text-xs font-semibold">
        {r.stationCode}
      </span>
    ),
  },
  {
    key: "village",
    header: "Village",
    group: stationKey,
    cell: (r) => <span className="font-semibold">{r.village}</span>,
  },
  {
    key: "date",
    header: "Date",
    cell: (r) => (
      <span className="tnum whitespace-nowrap">{fmtDateLong(r.date)}</span>
    ),
  },
  {
    key: "kind",
    header: "Milk Type",
    cell: (r) => (
      <span
        className={cn(
          "inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold",
          r.milk === "cow"
            ? "bg-cow/15 text-cow"
            : r.milk === "buffalo"
              ? "bg-brand/10 text-brand"
              : "bg-mix/15 text-mix",
        )}
      >
        {MILK_LABEL[r.milk]}
      </span>
    ),
  },
  {
    key: "shift",
    header: "Shift",
    cell: (r) => (
      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold",
          r.shift === "Morning"
            ? "bg-warn/12 text-warn"
            : "bg-brand/10 text-brand",
        )}
      >
        {r.shift === "Morning" ? (
          <Sun size={12} aria-hidden />
        ) : (
          <Moon size={12} aria-hidden />
        )}
        {r.shift}
      </span>
    ),
  },
  {
    key: "litres",
    header: "Liter",
    align: "right",
    cell: (r) => <span className="tnum font-semibold">{nf(r.liter, 2)}</span>,
  },
  {
    key: "kg",
    header: "Kg",
    align: "right",
    cell: (r) => <span className="tnum">{nf(r.kg, 2)}</span>,
  },
  {
    key: "fat",
    header: "Fat",
    align: "right",
    cell: (r) => <span className="tnum">{nf(r.fat, 1)}</span>,
  },
  {
    key: "snf",
    header: "Snf",
    align: "right",
    cell: (r) => <span className="tnum">{nf(r.snf, 1)}</span>,
  },
  {
    key: "clr",
    header: "Clr",
    align: "right",
    cell: (r) => <span className="tnum">{nf(r.clr, 1)}</span>,
  },
];

const VlccCollection: React.FC = () => {
  const resultsRef = useRef<HTMLDivElement>(null);
  const centres = useMilkCenterOptions();
  const [draft, setDraft] = useState<Filters>(defaults);
  const [applied, setApplied] = useState<Filters>(defaults);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const toast = useToast();
  const scope = useReportScope(centres, "all", draft.vlcId, true);
  const allVlc = applied.vlcId === "all";
  const askIds = useMemo(
    () => centreIdsFor(centres, applied.plant, applied.vlcId),
    [centres, applied.plant, applied.vlcId],
  );
  const live = useMilkVlccEntries(
    {
      from: applied.fromDate,
      to: applied.toDate,
      shift: applied.shift,
      milk: applied.milkType,
      vlccId: applied.vlcId || "all",
      vlccIds: allVlc ? askIds : undefined,
    },
    submitted && !!applied.vlcId,
  );
  useWarmCentres({
    ready:
      submitted &&
      !!applied.vlcId &&
      !allVlc &&
      !live.fetching &&
      !live.error &&
      live.failed === 0,
    ids: centres
      .filter((c) => c.mccId === applied.plant && c.id !== applied.vlcId)
      .map((c) => c.id),
    kind: "vlcc",
    from: applied.fromDate,
    to: applied.toDate,
    shift: apiShift(applied.shift),
    milk: apiMilk(applied.milkType),
  });
  const fetching = live.fetching;
  const loading = live.loading;
  const codeOf = useMemo(
    () => new Map(centres.map((c) => [c.id, c.code?.trim() || ""])),
    [centres],
  );
  const rows = useMemo(
    () =>
      live.rows
        .map(
          (r): VlccRow => ({
            id: r.key,
            stationId: r.vlccid,
            stationCode: codeOf.get(r.vlccid) || r.vlccid,
            village: r.village,
            date: r.date,
            shift: r.shift,
            milk: r.milk,
            liter: r.liter,
            kg: r.kg,
            fat: r.fat,
            snf: r.snf,
            clr: r.clr,
            rate: r.rate,
            amount: r.amount,
            kgFat: (r.liter * r.fat) / 100,
            kgSnf: (r.liter * r.snf) / 100,
          }),
        )
        .sort(
          (a, b) =>
            a.stationId.localeCompare(b.stationId) ||
            a.date.localeCompare(b.date) ||
            MILK_RANK[a.milk] - MILK_RANK[b.milk] ||
            (a.shift === b.shift ? 0 : a.shift === "Morning" ? -1 : 1),
        ),
    [live.rows, codeOf],
  );
  const pager = usePagination(rows);

  const totals = useMemo(() => {
    const litres = rows.reduce((a, r) => a + r.liter, 0);
    return {
      litres,
      fat: litres ? rows.reduce((a, r) => a + r.fat * r.liter, 0) / litres : 0,
      snf: litres ? rows.reduce((a, r) => a + r.snf * r.liter, 0) / litres : 0,
      vlcs: new Set(rows.map((r) => r.stationId)).size,
    };
  }, [rows]);

  const submit = () => {
    const rangeError =
      validateDateRange(draft.fromDate, draft.toDate) ??
      validatePastLimit(draft.fromDate);
    if (rangeError) {
      setError(rangeError);

      return;
    }
    if (!scope.centre) {
      setError(MSG.noCentreInPlant);

      return;
    }
    setError(undefined);
    const next = { ...draft, plant: "all", vlcId: scope.centre };

    if (
      submitted &&
      JSON.stringify(applied) === JSON.stringify(next) &&
      (live.error || live.failed > 0)
    ) {
      live.retry();
    }
    setApplied(next);
    setSubmitted(true);
    // bring the results (and the loader) up so nothing has to be scrolled
    window.setTimeout(
      () =>
        resultsRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        }),
      60,
    );
    pager.reset();
  };

  const tbl = useReportTable("vlcccollection", COLUMNS);
  const buildTable = (): ExportTable => {
    const keys = tbl.columns.map((c) => c.key);
    const at = (k: string): number => keys.indexOf(k);
    const parent = ["station", "village"].map(at).filter((i) => i >= 0);
    // Station Id / Village merge over the whole centre (Excel + PDF)
    const merge: MergeSpec[] = parent.map((col) => ({ col, by: parent }));
    return withFormulaTotals({
      filename: `vlcc-collection-${applied.fromDate}-${applied.toDate}`,
      title: "Vlcc collection",
      subtitle: `${allVlc ? "All" : (centres.find((c) => c.id === applied.vlcId)?.label ?? "")}  |  ${applied.shift === "both" ? "Morning & Evening" : applied.shift}  |  ${applied.milkType === "both" ? "Cow, Buffalo & Mix" : MILK_LABEL[applied.milkType]}  |  ${fmtDate(applied.fromDate)} to ${fmtDate(applied.toDate)}`,
      columns: [
        ...tbl.pick([
          { header: "Station Id" },
          { header: "Village" },
          { header: "Date" },
          { header: "Milk Type" },
          { header: "Shift" },
          { header: "Liter", type: "dec2" },
          { header: "Kg", type: "dec2" },
          { header: "Fat", type: "dec1" },
          { header: "Snf", type: "dec1" },
          { header: "Clr", type: "dec1" },
        ] as ExportTable["columns"]),
        // Rate / Amount / Kg Fat / Kg Snf are not on screen (old portal), they are only in the export
        ...([
          { header: "Rate", type: "dec2" },
          { header: "Amount", type: "dec2" },
          { header: "Kg Fat", type: "dec2" },
          { header: "Kg Snf", type: "dec2" },
        ] as ExportTable["columns"]),
      ],
      rows: rows.map((r) => [
        ...tbl.pick<string | number>([
          r.stationCode,
          r.village,
          fmtDateLong(r.date),
          MILK_LABEL[r.milk],
          r.shift,
          r.liter,
          r.kg,
          r.fat,
          r.snf,
          r.clr,
        ]),
        r.rate,
        r.amount,
        r.kgFat,
        r.kgSnf,
      ]),
      totals: [
        ...tbl.pickTotals([
          "Total",
          `${rows.length} rows`,
          "",
          "",
          "",
          0,
          0,
          0,
          0,
          0,
        ]),
        0,
        0,
        0,
        0,
      ],
      merge,
    });
  };

  // Excel Export = the old SmartX "vlcccollection.xlsx": same column order, one plain line per entry, no title, no merge, no Total row
  const versionExcel = (): ExportTable => ({
    filename: "vlcccollection",
    exactFileName: true,
    noTotals: true,
    title: "Vlcc collection",
    columns: [
      { header: "Village" },
      { header: "Date" },
      { header: "Liter" },
      { header: "Kg" },
      { header: "Fat" },
      { header: "Snf" },
      { header: "Clr" },
      { header: "Milk Type" },
      { header: "Station Id" },
      { header: "Shift" },
      { header: "Rate" },
      { header: "Amount" },
      { header: "Kg Fat" },
      { header: "Kg Snf" },
    ] as ExportTable["columns"],
    // numbers are written as TEXT with the old SmartX decimals (8.00, 10.250000 ...), so they sit on the left side exactly like the old file
    rows: rows.map((r) => [
      r.village,
      fmtDateLong(r.date),
      r.liter.toFixed(2),
      r.kg.toFixed(2),
      String(r.fat),
      String(r.snf),
      String(r.clr),
      MILK_LABEL[r.milk],
      r.stationCode,
      r.shift,
      r.rate.toFixed(6),
      r.amount.toFixed(2),
      r.kgFat.toFixed(2),
      r.kgSnf.toFixed(2),
    ]),
  });

  // CSV Export = the old SmartX "vlcccollection.csv": the 10 screen columns, Station Id / Village only on the first line of a centre, no Total line
  const versionCsv = (): ExportTable => ({
    filename: "vlcccollection",
    keepDates: true,
    title: "Vlcc collection",
    columns: [
      "Station Id",
      "Village",
      "Date",
      "Milk Type",
      "Shift",
      "Liter",
      "Kg",
      "Fat",
      "Snf",
      "Clr",
    ].map((header) => ({ header })),
    rows: rows.map((r, i) => {
      const first = i === 0 || rows[i - 1]?.stationId !== r.stationId;
      return [
        first ? r.stationCode : "",
        first ? r.village : "",
        fmtDateLong(r.date),
        MILK_LABEL[r.milk],
        r.shift,
        r.liter.toFixed(2),
        r.kg.toFixed(2),
        String(r.fat),
        String(r.snf),
        String(r.clr),
      ];
    }),
  });

  const actions: ExportAction[] = reportActions({
    build: buildTable,
    versionExcel,
    versionCsv,
    count: rows.length,
    unit: "rows",
    toast: toast.show,
    without: ["print"],
  });

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        title="Vlcc Collection"
        subtitle="Every collection line of a VLC: date, milk type, shift, quality, rate and amount."
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          index={0}
          tone="brand"
          label="Total Liter"
          note="Litres collected"
          icon={Milk}
          value={totals.litres}
          format={(n) => nf(n, 1)}
        />
        <StatCard
          index={1}
          tone="ok"
          label="Fat"
          note="Weighted average %"
          icon={Droplets}
          value={totals.fat}
          format={(n) => nf(n, 2)}
        />
        <StatCard
          index={2}
          tone="warn"
          label="Snf"
          note="Weighted average %"
          icon={FlaskConical}
          value={totals.snf}
          format={(n) => nf(n, 2)}
        />
        <StatCard
          index={3}
          tone="danger"
          label="Total VLC"
          note="Reporting in this range"
          icon={Store}
          value={totals.vlcs}
          format={(n) => nf(Math.round(n))}
        />
      </div>

      <VlccFilters
        value={{ ...draft, plant: scope.plant, vlcId: scope.centre }}
        options={scope.centreOptions}
        onChange={(patch) => {
          setDraft((d) => ({ ...d, ...patch }));
        }}
        onSubmit={submit}
        error={error}
        loading={fetching}
      />

      {live.error && (
        <div
          role="alert"
          className="rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger"
        >
          {live.error}{" "}
          <button className="ml-2 underline" onClick={live.retry}>
            Retry
          </button>
        </div>
      )}
      <PartialNotice
        failed={live.failed}
        total={live.total}
        onRetry={live.retry}
      />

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
                actions={
                  <ExportBar
                    actions={actions}
                    disabled={fetching || rows.length === 0}
                  />
                }
              />

              {loading ? (
                <ReportLoader
                  label="Loading VLC collection…"
                  done={live.done}
                  total={live.total}
                />
              ) : rows.length === 0 ? (
                <EmptyState
                  icon={SearchX}
                  title="No collection found"
                  text="Try another VLC, date range, shift or milk type."
                />
              ) : (
                <GroupedTable
                  columns={tbl.columns}
                  rows={pager.visible}
                  rowKey={(r) => r.id}
                  ariaLabel="Vlcc collection"
                  minWidth={900}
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

export default VlccCollection;
