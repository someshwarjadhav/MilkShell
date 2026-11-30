import { validateDateRange } from "../../lib/dateRange";
import type * as React from "react";
import { useRef, useState } from "react";
import { Search, UserRound } from "lucide-react";
import { Card, CardHeader } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { Field } from "../../components/ui/Fields";
import { PastDateInput } from "../../components/ui/PastDateInput";
import { ReportPager } from "../../components/ui/ReportPager";
import { EmptyState } from "../../components/ui/EmptyState";
import { MilkLoader } from "../../components/MilkLoader";
import { CardTitle, ReportBar, ReportPage, Reveal, type ExportKind } from "../../components/ReportKit";
import { CentreField } from "../../components/ReportFilters";
import { ErrorBlock } from "../../components/Widget";
import { useToast } from "../../context/ToastContext";
import { useCentreOptions } from "../../hooks/useCentres";
import { DEFAULT_PAGE_SIZE, GLOBALLABELS } from "../../lib/global";
import { todayISO, dmy } from "../../lib/format";
import { cn } from "../../lib/cn";
import {
  BILL_CELL,
  BILL_HEAD,
  BillSheet,
  BillSignatures,
  BillSummary,
  BillTable,
} from "../../components/billing/BillSheet";
import { exportCSV, exportExcel, type ExportCol } from "../../lib/portalExport";
import { printCattleFeedBills } from "../../lib/cattleFeedBillPrint";
import { getSession } from "../../services/session";
import { getFarmerBills, type CfBill } from "../../services/billing/cattleFeed.api";

type Status = "idle" | "loading" | "ready" | "error";

const n = (v: number) => (v === 0 ? "-" : String(Math.round(v * 100) / 100));
const amt = (v: number) => String(Math.round(v * 100) / 100);

interface FlatRow {
  farmer: string;
  date: string;
  particulars: string;
  qty: number;
  rate: number;
  sale: number;
  receipt: number;
  mode: string;
  balance: number;
}

const COLS: Array<ExportCol<FlatRow>> = [
  { header: "Farmer", value: (r) => r.farmer },
  { header: "Date", value: (r) => r.date },
  { header: "Particulars", value: (r) => r.particulars },
  { header: "Qty", value: (r) => amt(r.qty) },
  { header: "Rate", value: (r) => amt(r.rate) },
  { header: "Sale", value: (r) => amt(r.sale) },
  { header: "Receipt", value: (r) => amt(r.receipt) },
  { header: "Payment Mode", value: (r) => r.mode },
  { header: "Balance", value: (r) => amt(r.balance) },
];

const flatten = (bills: CfBill[]): FlatRow[] =>
  bills.flatMap((b) => b.lines.map((l) => ({ farmer: `${b.farmerId} ${b.farmerName}`.trim(), ...l })));

const CattleFeedFarmerBill: React.FC = () => {
  const toast = useToast();
  const today = todayISO();
  const [vlc, setVlc] = useState("");
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");
  const [bills, setBills] = useState<CfBill[]>([]);
  const [range, setRange] = useState("");
  const [applied, setApplied] = useState({ vlc: "", from: "", to: "" });
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [page, setPage] = useState(1);
  const ticket = useRef(0);

  const submit = async () => {
    if (!vlc) return toast("Select a VLC", "warn");
    const rangeError = validateDateRange(from, to);
    if (rangeError) return toast(rangeError, "warn");
    const mine = ++ticket.current;
    setStatus("loading");
    setError("");
    try {
      const list = await getFarmerBills(vlc, from, to);
      if (mine !== ticket.current) return;
      setBills(list);
      setRange(`${dmy(from)} To ${dmy(to)}`);
      setApplied({ vlc, from, to });
      setPage(1);
      setStatus("ready");
    } catch (e) {
      if (mine !== ticket.current) return;
      setBills([]);
      setStatus("error");
      setError(e instanceof Error ? e.message : "The farmer bill could not be loaded.");
    }
  };

  const ready = status === "ready" && bills.length > 0;
  const centres = useCentreOptions();
  const total = bills.length;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(page, pages);
  const shown = bills.slice((current - 1) * pageSize, current * pageSize);

  const run = (kind: ExportKind) => {
    if (!ready) return;
    const name = `cattlefeed-farmer-bill-${applied.from}-to-${applied.to}`;
    const rows = flatten(bills);
    if (kind === "csv") {
      exportCSV(name, COLS, rows);
      toast("CSV file downloaded");
    } else if (kind === "xls") {
      exportExcel(name, COLS, rows);
      toast("XLS file downloaded");
    } else {
      // Print / PDF: same A4 bill format as the Farmer Bill (choose "Save as PDF" in the print dialog for a PDF)
      const label = centres.find((c) => c.id === applied.vlc)?.label ?? applied.vlc;
      const info = {
        dairy: getSession()?.mccName || "Dhara Dairy",
        villageId: applied.vlc,
        villageName: label.split(" | ")[0] || label,
        from: dmy(applied.from),
        to: dmy(applied.to),
      };
      if (printCattleFeedBills(bills, info, range, name)) toast("Print dialog opened");
      else toast("Allow pop-ups to print the bill", "warn");
    }
  };

  return (
    <ReportPage title="CattleFeed Farmer Bill">
      <Reveal delay={0.05}>
        <Card>
          <CardHeader title={<CardTitle icon={UserRound}>User Info</CardTitle>} />
          <div className="grid gap-x-4 gap-y-3 px-5 pb-5 pt-3 sm:grid-cols-2 sm:px-6 sm:pb-6 lg:grid-cols-[minmax(0,2fr)_1fr_1fr_auto]">
            <CentreField value={vlc} onChange={setVlc} label={GLOBALLABELS.vlcName} className="sm:col-span-2 lg:col-span-1" />
            <Field label={GLOBALLABELS.fromDate}>
              <PastDateInput type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
            </Field>
            <Field label={GLOBALLABELS.toDate}>
              <PastDateInput type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
            </Field>
            <div className="flex items-end sm:col-span-2 lg:col-span-1">
              <Button className="w-full" icon={<Search size={16} />} loading={status === "loading"} disabled={!vlc} onClick={() => void submit()}>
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
            pager={{ page: current, size: pageSize, onSize: (n) => { setPageSize(n); setPage(1); } }}
            disabled={!ready}
            kinds={["xls", "pdf", "print", "csv"]}
            onExport={run}
          />

          {status === "loading" && (
            <div className="p-6">
              <MilkLoader label="Loading farmer bills…" />
            </div>
          )}
          {status === "error" && <ErrorBlock message={error} onRetry={() => void submit()} />}
          {status === "idle" && <EmptyState title="Nothing to show yet" hint="Select a VLC and dates, then press Submit." />}
          {status === "ready" && bills.length === 0 && <EmptyState title="No record found" hint="Try another VLC or dates." />}

          {ready && (
            <div className="space-y-4 p-4 sm:p-6">
              {shown.map((b) => (
                <BillSheet
                  key={b.farmerId}
                  nameLabel="Farmer Name"
                  name={`${b.farmerId} ${b.farmerName}`.trim()}
                  range={range}
                >
                  <BillTable>
                    <thead>
                      <tr>
                        {["Date", "Particulars", "Qty", "Rate", "Sale", "Receipt", "Payment Mode", "Balance"].map((h) => (
                          <th key={h} className={BILL_HEAD}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {b.lines.map((l, i) => (
                        <tr key={i}>
                          <td className={BILL_CELL}>{l.date}</td>
                          <td className={BILL_CELL}>{l.particulars}</td>
                          <td className={BILL_CELL}>{n(l.qty)}</td>
                          <td className={BILL_CELL}>{n(l.rate)}</td>
                          <td className={BILL_CELL}>{n(l.sale)}</td>
                          <td className={BILL_CELL}>{n(l.receipt)}</td>
                          <td className={BILL_CELL}>{l.mode}</td>
                          <td className={cn(BILL_CELL, "font-bold")}>{amt(l.balance)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </BillTable>
                  <BillSummary
                    rows={[
                      [
                        { label: "Total Sale", value: amt(b.totalSale) },
                        { label: "Total Receipt", value: amt(b.totalReceipt) },
                        { label: "Closing Balance", value: amt(b.closing), strong: true },
                      ],
                    ]}
                  />
                  <BillSignatures />
                </BillSheet>
              ))}
            </div>
          )}
          {ready && (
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

export default CattleFeedFarmerBill;
