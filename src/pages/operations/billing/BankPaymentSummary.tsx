import { validateDateRange, validatePastLimit } from "../../../lib/dateRange";
import type * as React from "react";
import { useMemo, useRef, useState } from "react";
import { Landmark, Search } from "lucide-react";
import { Card, CardHeader } from "../../../components/operations/ui/Card";
import { Button } from "../../../components/operations/ui/Button";
import { Field, Input } from "../../../components/operations/ui/Fields";
import { PastDateInput } from "../../../components/operations/ui/PastDateInput";
import { MultiSelect } from "../../../components/operations/ui/MultiSelect";
import { ReportPager } from "../../../components/operations/ui/ReportPager";
import { EmptyState } from "../../../components/operations/EmptyState";
import { MilkLoader } from "../../../components/operations/MilkLoader";
import {
  CardTitle,
  ReportBar,
  ReportPage,
  Reveal,
  type ExportKind,
} from "../../../components/operations/ReportKit";
import { ErrorBlock } from "../../../components/operations/Widget";
import { useCentreOptions } from "../../../hooks/useCentres";
import { usePlantScope } from "../../../hooks/usePlantScope";
import { PlantSelectField } from "../../../components/operations/ReportFilters";
import { useToast } from "../../../context/ToastContext";
import { DEFAULT_PAGE_SIZE, GLOBALLABELS } from "../../../lib/portal/global";
import { nf, todayISO } from "../../../lib/portal/format";
import { PAYMENT_AVERAGE } from "../../../config/averageMode";
import { cn } from "../../../lib/portal/cn";
import {
  exportCSV,
  exportExcel,
  exportPDF,
  type ExportCol,
} from "../../../assets/excel/portalExport";
import { exportBansiPaymentExcel } from "../../../assets/excel/bansiPaymentExcel";
import { excelLayout } from "../../../assets/excel/bansiExcel";
import {
  getPaymentSummary,
  PAY_TYPES,
  type PayResult,
  type PayRow,
  type PayType,
} from "../../../services/billing/bankPaymentSummary.api.ts";
import { clipTitle } from "../../../lib/clipTitle";
import { filterRows } from "../../../lib/tableSearch";

const dmy = (s: string) => s.split("-").reverse().join("-");
const f2 = (n: number) => n.toFixed(2);
const sum = (rows: PayRow[], pick: (r: PayRow) => number) =>
  rows.reduce((a, r) => a + pick(r), 0);

type Status = "idle" | "loading" | "ready" | "error";

const TH =
  "whitespace-nowrap border-b border-line bg-soft/70 px-3 py-3 text-xs font-semibold text-mute";
const TD = "whitespace-nowrap border-b border-line/70 px-3 py-2.5 tnum";

const BankPaymentSummary: React.FC = () => {
  const toast = useToast();
  const today = todayISO();
  const centres = useCentreOptions(true);

  const { plantOptions, plant, setPlant, belongs } = usePlantScope();
  const plantCentres = centres.filter((c) => belongs(c.id));

  const [type, ] = useState<PayType>("farmer");
  const [picked, setPicked] = useState<string[]>([]);
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");
  const [result, setResult] = useState<PayResult | null>(null);
  const [applied, setApplied] = useState({
    type: "farmer" as PayType,
    from: "",
    to: "",
    vlcs: [] as string[],
  });
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [page, setPage] = useState(1);
  const [needle, setNeedle] = useState("");
  const ticket = useRef(0);

  const idLabel = "Id";
  const allRows = result?.rows ?? [];
  const multi = applied.vlcs.length > 1;

  const labelOf = (id: string) => centres.find((c) => c.id === id)?.label ?? id;

  const rows = useMemo(
    () =>
      filterRows(allRows, needle, (r) => [
        labelOf(r.vlcId),
        r.id,
        r.name,
        r.bankName,
        r.accountNo,
        r.ifsc,
        r.avgFat,
        r.avgSnf,
        r.avgRate,
        r.totalQty,
        r.totalAmount,
        r.totalIncentive,
        r.deduction,
        r.payable,
      ]),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [allRows, needle, centres],
  );
  const total = rows.length;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(page, pages);
  const shown = rows.slice((current - 1) * pageSize, current * pageSize);
  const ready = status === "ready" && allRows.length > 0;

  const totals = useMemo(() => {
    const qty = sum(rows, (r) => r.totalQty);
    const amount = sum(rows, (r) => r.totalAmount);

    const simple = PAYMENT_AVERAGE === "simple";
    const wavg = (pick: (r: PayRow) => number) =>
      simple
        ? rows.length
          ? sum(rows, pick) / rows.length
          : 0
        : qty
          ? sum(rows, (r) => pick(r) * r.totalQty) / qty
          : 0;
    return {
      qty,
      amount,
      avgFat: wavg((r) => r.avgFat),
      avgSnf: wavg((r) => r.avgSnf),
      avgRate: simple ? wavg((r) => r.avgRate) : qty ? amount / qty : 0,
      incentive: sum(rows, (r) => r.totalIncentive),
      deduction: sum(rows, (r) => r.deduction),
      payable: sum(rows, (r) => r.payable),
    };
  }, [rows]);

  const changePlant = (p: string) => {
    setPlant(p);
    setPicked((s) => s.filter((id) => belongs(id, p)));
  };

  const submit = async () => {
    if (!picked.length) return;
    const rangeError = validateDateRange(from, to) ?? validatePastLimit(from);
    if (rangeError) return;
    const mine = ++ticket.current;
    const ids = plantCentres
      .map((c) => c.id)
      .filter((id) => picked.includes(id));
    setStatus("loading");
    setError("");
    setPage(1);
    try {
      const r = await getPaymentSummary(type, from, to, ids);
      if (mine !== ticket.current) return;
      setResult(r);
      setApplied({ type, from, to, vlcs: ids });
      setStatus("ready");
      if (r.rows.length === 0 && r.failed.length === 0)
        toast("Please freeze Milk Bill Process !", "info");
    } catch (e) {
      if (mine !== ticket.current) return;
      setResult(null);
      setStatus("error");
      setError(
        e instanceof Error
          ? e.message
          : "The payment summary could not be loaded.",
      );
    }
  };

  const cols: Array<ExportCol<PayRow>> = [
    ...(multi
      ? [{ header: "VLC", value: (r: PayRow) => labelOf(r.vlcId) }]
      : []),
    { header: idLabel, value: (r) => r.id },
    { header: "Name", value: (r) => r.name },
    { header: "Bank Name", value: (r) => r.bankName },
    { header: "Account No", value: (r) => r.accountNo },
    { header: "IFSC", value: (r) => r.ifsc },
    { header: "Avg Fat", value: (r) => f2(r.avgFat) },
    { header: "Avg Snf", value: (r) => f2(r.avgSnf) },
    { header: "Avg Rate", value: (r) => f2(r.avgRate) },
    { header: "Total Qty", value: (r) => f2(r.totalQty) },
    { header: "Total Amount", value: (r) => f2(r.totalAmount) },
    { header: "Total Incentive", value: (r) => f2(r.totalIncentive) },
    { header: "Deduction Amount", value: (r) => f2(r.deduction) },
    { header: "Payable Amount", value: (r) => f2(r.payable) },
  ];

  const run = (kind: ExportKind) => {
    if (!ready) return;
    const name = `${applied.type}-bank-payment-summary-${applied.from}-to-${applied.to}`;
    if (kind === "csv") {
      exportCSV(name, cols, rows, { idsAsText: true });
      toast("CSV file downloaded");
    } else if (kind === "xls") {
      if (excelLayout() === "bansi") {
        exportBansiPaymentExcel<PayRow>({
          rows,
          from: applied.from,
          to: applied.to,
          fileLabel: "Bank Payment Summary",
          centreOf: (r) => r.vlcId,
          idOf: (r) => r.id,
          nameOf: (r) => r.name,
          centreLabel: (id: string) =>
            centres.find((c) => c.id === id)?.plainLabel ?? labelOf(id),
          texts: [
            { header: "Bank Name", value: (r) => r.bankName },
            { header: "Account No", value: (r) => r.accountNo },
            { header: "IFSC", value: (r) => r.ifsc },
          ],
          cols: [
            {
              header: "Total Qty",
              agg: "sum",
              dec: 2,
              value: (r) => r.totalQty,
            },
            { header: "Avg Fat", agg: "wavg", dec: 1, value: (r) => r.avgFat },
            { header: "Avg Snf", agg: "wavg", dec: 1, value: (r) => r.avgSnf },
            {
              header: "Avg Rate",
              agg: "wavg",
              dec: 2,
              value: (r) => r.avgRate,
            },
            {
              header: "Total Amount",
              agg: "sum",
              dec: 2,
              value: (r) => r.totalAmount,
            },
            {
              header: "Total Incentive",
              agg: "sum",
              dec: 2,
              value: (r) => r.totalIncentive,
            },
            {
              header: "Deduction Amount",
              agg: "sum",
              dec: 2,
              value: (r) => r.deduction,
            },
            {
              header: "Payable Amount",
              agg: "sum",
              dec: 2,
              value: (r) => r.payable,
            },
          ],
          weightIndex: 0,
        })
          .then(() => toast("XLS file downloaded"))
          .catch(() => toast("The Excel file could not be created", "error"));
        return;
      }
      exportExcel(name, cols, rows, {
        avgMode: PAYMENT_AVERAGE,
        idsAsText: true,
      });
      toast("XLS file downloaded");
    } else {
      const lead = cols.length - 8;
      exportPDF(name, cols, rows, {
        subtitle: `Bank Payment Summary · ${dmy(applied.from)} To ${dmy(applied.to)}`,
        meta: [
          ["Type", PAY_TYPES.find((t) => t.id === applied.type)?.label ?? ""],
          ["VLC", applied.vlcs.map(labelOf).join(", ")],
        ],
        summary: [
          { label: "Farmers", value: String(total) },
          { label: "Total Qty", value: f2(totals.qty) },
          { label: "Total Amount", value: f2(totals.amount) },
          { label: "Payable Amount", value: f2(totals.payable), tone: "ok" },
        ],
        totals: [
          { text: "Total", span: lead, align: "left" },
          { text: f2(totals.avgFat) },
          { text: f2(totals.avgSnf) },
          { text: f2(totals.avgRate) },
          { text: f2(totals.qty) },
          { text: f2(totals.amount) },
          { text: f2(totals.incentive) },
          { text: f2(totals.deduction) },
          { text: f2(totals.payable) },
        ],
        landscape: true,
      });
      toast(kind === "print" ? "Print dialog opened" : "Print dialog opened — choose Save as PDF to download");
    }
  };

  return (
    <ReportPage title="Payment Summary">
      <Reveal delay={0.05}>
        <Card>
          <CardHeader
            title={<CardTitle icon={Landmark}>Milk Payment</CardTitle>}
          />
          <div className="grid gap-x-4 gap-y-4 px-5 pb-5 pt-4 sm:px-6 sm:pb-6 md:grid-cols-2 lg:grid-cols-4">
            <PlantSelectField
              value={plant}
              onChange={changePlant}
              options={plantOptions}
            />
            <Field label={GLOBALLABELS.vlcName}>
              <MultiSelect
                options={plantCentres}
                value={picked}
                onChange={setPicked}
                placeholder="Select VLC"
              />
            </Field>
            <Field label={GLOBALLABELS.fromDate}>
              <PastDateInput
                type="date"
                value={from}
                max={to}
                onChange={(e) => setFrom(e.target.value)}
              />
            </Field>
            <Field label={GLOBALLABELS.toDate}>
              <PastDateInput
                type="date"
                value={to}
                min={from}
                onChange={(e) => setTo(e.target.value)}
              />
            </Field>
            <div className="md:col-span-2 lg:col-span-5">
              <Button
                className="w-full"
                icon={<Search size={16} />}
                loading={status === "loading"}
                disabled={!picked.length}
                onClick={() => void submit()}
              >
                Submit
              </Button>
            </div>
          </div>
        </Card>
      </Reveal>

      <Reveal delay={0.1}>
        <Card>
          <ReportBar
            count={total}
            pager={{
              page: current,
              size: pageSize,
              onSize: (n) => {
                setPageSize(n);
                setPage(1);
              },
            }}
            disabled={!ready || total === 0}
            kinds={["xls", "pdf", "print", "csv"]}
            onExport={run}
            left={
              <div className="w-56 max-w-full">
                <Input
                  icon={<Search size={16} />}
                  placeholder="Search any column"
                  aria-label="Search payment summary"
                  value={needle}
                  onChange={(e) => {
                    setNeedle(e.target.value);
                    setPage(1);
                  }}
                />
              </div>
            }
          />

          {status === "loading" && (
            <div className="p-6">
              <MilkLoader label="Loading payment summary…" />
            </div>
          )}
          {status === "error" && (
            <ErrorBlock message={error} onRetry={() => void submit()} />
          )}

          {status !== "loading" && status !== "error" && (
            <div className="overflow-x-auto">
              <table
                className="clip-cells w-full border-separate border-spacing-0 text-[13px]"
                onMouseOver={clipTitle}
              >
                <thead>
                  <tr>
                    {multi && <th className={cn(TH, "text-left")}>VLC</th>}
                    <th className={cn(TH, "text-left")}>{idLabel}</th>
                    <th className={cn(TH, "text-left")}>Name</th>
                    <th className={cn(TH, "text-left")}>Bank Name</th>
                    <th className={cn(TH, "text-left")}>Account No</th>
                    <th className={cn(TH, "text-left")}>IFSC</th>
                    {[
                      "Avg Fat",
                      "Avg Snf",
                      "Avg Rate",
                      "Total Qty",
                      "Total Amount",
                      "Total Incentive",
                      "Deduction Amount",
                      "Payable Amount",
                    ].map((h) => (
                      <th key={h} className={cn(TH, "text-right")}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {shown.map((r) => (
                    <tr
                      key={r.key}
                      className="transition-colors hover:bg-brand/[0.06]"
                    >
                      {multi && <td className={TD}>{labelOf(r.vlcId)}</td>}
                      <td className={TD}>{r.id}</td>
                      <td className={cn(TD, "font-semibold")}>
                        {r.name || "—"}
                      </td>
                      <td className={TD}>{r.bankName || "—"}</td>
                      <td className={TD}>{r.accountNo || "—"}</td>
                      <td className={TD}>{r.ifsc || "—"}</td>
                      <td className={cn(TD, "text-right")}>{f2(r.avgFat)}</td>
                      <td className={cn(TD, "text-right")}>{f2(r.avgSnf)}</td>
                      <td className={cn(TD, "text-right")}>{f2(r.avgRate)}</td>
                      <td className={cn(TD, "text-right")}>
                        {nf(r.totalQty, 2)}
                      </td>
                      <td className={cn(TD, "text-right")}>
                        {nf(r.totalAmount, 2)}
                      </td>
                      <td className={cn(TD, "text-right")}>
                        {nf(r.totalIncentive, 2)}
                      </td>
                      <td className={cn(TD, "text-right")}>
                        {nf(r.deduction, 2)}
                      </td>
                      <td className={cn(TD, "text-right font-bold")}>
                        {nf(r.payable, 2)}
                      </td>
                    </tr>
                  ))}
                  {ready && total > 0 && (
                    <tr className="bg-soft font-bold">
                      <td
                        className={cn(TD, "border-t-2 border-t-brand")}
                        colSpan={multi ? 6 : 5}
                      >
                        Total ({total})
                      </td>
                      {[totals.avgFat, totals.avgSnf, totals.avgRate].map(
                        (v, i) => (
                          <td
                            key={i}
                            className={cn(
                              TD,
                              "border-t-2 border-t-brand text-right",
                            )}
                          >
                            {nf(v, 2)}
                          </td>
                        ),
                      )}
                      <td
                        className={cn(
                          TD,
                          "border-t-2 border-t-brand text-right",
                        )}
                      >
                        {nf(totals.qty, 2)}
                      </td>
                      <td
                        className={cn(
                          TD,
                          "border-t-2 border-t-brand text-right",
                        )}
                      >
                        {nf(totals.amount, 2)}
                      </td>
                      <td
                        className={cn(
                          TD,
                          "border-t-2 border-t-brand text-right",
                        )}
                      >
                        {nf(totals.incentive, 2)}
                      </td>
                      <td
                        className={cn(
                          TD,
                          "border-t-2 border-t-brand text-right",
                        )}
                      >
                        {nf(totals.deduction, 2)}
                      </td>
                      <td
                        className={cn(
                          TD,
                          "border-t-2 border-t-brand text-right",
                        )}
                      >
                        {nf(totals.payable, 2)}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
              {status === "idle" && (
                <EmptyState
                  title="Nothing to show yet"
                  hint="Select the VLCs and dates, then press Submit."
                />
              )}
              {status === "ready" && total === 0 && (
                <EmptyState
                  title="No record found"
                  hint={
                    needle.trim()
                      ? "Nothing matches your search."
                      : "Try other VLCs or dates."
                  }
                />
              )}
            </div>
          )}

          {status === "ready" && total > 0 && (
            <ReportPager
              total={total}
              page={current}
              size={pageSize}
              onPage={setPage}
            />
          )}
        </Card>
      </Reveal>
    </ReportPage>
  );
};

export default BankPaymentSummary;