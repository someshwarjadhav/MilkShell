import type * as React from "react";
import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDownRight,
  ArrowRight,
  Activity,
  ArrowUpRight,
  Award,
  Banknote,
  BarChart3,
  CalendarDays,
  Clock,
  Droplets,
  FlaskConical,
  Gauge,
  ShieldAlert,
  type LucideIcon,
  Milk,
  PieChart as PieIcon,
  Users,
  Warehouse,
  Sunrise,
  Sunset,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import {
  fmtDateLong,
  greeting,
  initials,
  longDate,
  nf,
  pct,
  rupees,
} from "../../lib/format";
import { PastDateInput } from "../../components/operations/ui/PastDateInput";
import { earliestPastDate, todayISO } from "../../lib/dateRange";
import { type CentreRow, type MilkKind, type SupplierRow } from "../../types";
import type { CollectionEntry } from "../../data/farmerCollection";
import type { Summary } from "../../data/dairy";
import { MilkTank } from "../../components/brand/MilkTank";
import { useChartColors } from "../../context/ThemeContext";
import { cn } from "../../lib/cn";
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Panel } from "../../components/ui/Panel";
import { ChartTip } from "../../components/charts/ChartTip";
import { KIND_LABEL, KindChip } from "../../components/ui/KindChip";
import { Badge, type Tone } from "../../components/ui/Badge";
import { useDashboardData } from "../../hooks/useDashboardData";
import { ALL_CENTRES, useTrendData } from "../../hooks/useTrendData";
import { useCentreOptions } from "../../hooks/useCentres";
import { Select } from "../../components/ui/Select";
import { Segmented } from "../../components/ui/Segmented";
import { Pagination } from "../../components/ui/Pagination";
import { usePagination } from "../../hooks/usePagination";
import { hasRoute, useNav } from "../../components/layout/operations/nav";
import { SHIFT_WINDOW, currentShift, type ShiftName } from "../../lib/shift";
import type { TodayCentre } from "../../hooks/useDashboardData";
import { VlccStatusModal } from "./VlccStatusModal";

const litreTick = (v: number) =>
  v >= 1000 ? `${+(v / 1000).toFixed(1)}k` : String(Math.round(v));

const SHIFT_OPTIONS = [
  { value: "Morning", label: "Morning" },
  { value: "Evening", label: "Evening" },
];

const periodText = (date: string, shift: string) =>
  `${date === todayISO() ? "today" : fmtDateLong(date)}, ${shift} shift`;
const previousText = () => "previous day";

const useFirstAllowedRoute = (candidates: string[]): string | null => {
  const sections = useNav();
  return candidates.find((r) => hasRoute(sections, r)) ?? null;
};

const ViewAll: React.FC<{ to: string | null }> = ({ to }) =>
  to ? (
    <Link
      to={to}
      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-brand transition hover:bg-brand/10"
    >
      View all
      <ArrowRight size={13} aria-hidden />
    </Link>
  ) : null;

const DatePick: React.FC<{
  value: string;
  onChange: (date: string) => void;
  label: string;
  className?: string;
}> = ({ value, onChange, label, className }) => {
  const newest = todayISO();
  const oldest = earliestPastDate();
  return (
    <div className={cn("relative", className)}>
      <CalendarDays
        size={15}
        aria-hidden
        className="pointer-events-none absolute left-3 top-1/2 z-[1] -translate-y-1/2 text-mute"
      />
      <PastDateInput
        value={value}
        max={newest}
        aria-label={label}
        className="h-10 pl-9 pr-2 text-sm font-semibold"
        onChange={(e) => {
          const v = e.target.value;
          if (v && v >= oldest && v <= newest) onChange(v);
        }}
      />
    </div>
  );
};

interface HeaderProps {
  date: string;
  shift: ShiftName;
  centre: string;
  onDate: (date: string) => void;
  onShift: (shift: ShiftName) => void;
  onCentre: (centre: string) => void;
}

const DashboardHeader: React.FC<HeaderProps> = ({
  date,
  shift,
  centre,
  onDate,
  onShift,
  onCentre,
}) => {
  const { user } = useAuth();
  const centres = useCentreOptions(true);
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-x-4 gap-y-3 sm:mb-6">
      <div className="min-w-0">
        <p className="flex items-center gap-2 text-sm text-mute">
          <CalendarDays size={15} aria-hidden />
          {longDate()}
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold leading-tight sm:text-3xl">
          {greeting()}, {user?.name.split(" ")[0] ?? "there"}
        </h1>
      </div>
      <div
        role="group"
        aria-label="Report centre, date and shift"
        className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-end sm:gap-3"
      >
        <div className="col-span-2 min-w-0 sm:col-span-1 sm:w-56">
          <span className="mb-1 block text-xs font-semibold text-mute">
            Centre
          </span>
          <Select
            label="Centre"
            value={centre}
            onChange={onCentre}
            options={[
              { value: ALL_CENTRES, label: "All" },
              ...centres.map((c) => ({ value: c.id, label: c.label })),
            ]}
          />
        </div>
        <div className="min-w-0 sm:w-48">
          <span className="mb-1 block text-xs font-semibold text-mute">
            Date
          </span>

          <DatePick value={date} onChange={onDate} label="Report date" />
        </div>
        <div className="min-w-0 sm:w-40">
          <span className="mb-1 block text-xs font-semibold text-mute">
            Shift
          </span>
          <Select
            value={shift}
            onChange={(v) => onShift(v as ShiftName)}
            options={SHIFT_OPTIONS}
            label="Shift"
            icon={
              shift === "Morning" ? (
                <Sunrise size={15} aria-hidden />
              ) : (
                <Sunset size={15} aria-hidden />
              )
            }
          />
        </div>
      </div>
    </div>
  );
};

/** Tank capacity (litres) used to decide how full the dashboard tank looks.
 *  More milk received = fuller tank. Change this to match your real tank. */
const TANKER_CAPACITY_L = 10000;

const IntakeHero: React.FC<{
  today: {
    litres: number;
    target: number;
    percent: number;
    remaining: number;
    shift: "Morning" | "Evening";
    shiftState: string;
    farmersPoured: number;
  };
  todayCentres?: TodayCentre[];
  todayDate?: string;
  loading?: boolean;
}> = ({ today, todayCentres = [], todayDate = "", loading }) => {
  const [statusOpen, setStatusOpen] = useState(false);
  const isToday = todayDate === todayISO();
  const fillPercent = loading
    ? 0
    : today.litres > 0
      ? Math.min(100, Math.max(4, (today.litres / TANKER_CAPACITY_L) * 100))
      : 0;
  return (
    <section
      aria-label="Milk intake"
      className="relative min-w-0 overflow-hidden rounded-2xl border border-line text-white shadow-card"
      style={{
        background:
          "linear-gradient(145deg, rgb(var(--deep) / .84) 0%, rgb(var(--deep) / .84) 45%, rgb(var(--brand) / .5) 160%)",
      }}
    >
      <div
        className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-glow/30 blur-3xl"
        aria-hidden
      />
      <div
        className="grid-dots pointer-events-none absolute inset-0 opacity-50"
        aria-hidden
      />

      <div className="relative grid gap-2 p-5 sm:p-6 md:grid-cols-2 md:items-center xl:grid-cols-1">
        <div>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                today.shift === "Morning"
                  ? "bg-amber-300/20 text-amber-200 ring-1 ring-amber-300/40"
                  : "bg-indigo-300/20 text-indigo-100 ring-1 ring-indigo-300/40"
              }`}
            >
              {today.shift === "Morning" ? (
                <Sunrise size={13} aria-hidden />
              ) : (
                <Sunset size={13} aria-hidden />
              )}
              {today.shift} shift
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs text-white/70">
              <span
                className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400"
                aria-hidden
              />
              {today.shiftState}
            </span>
          </div>
          <p className="text-sm font-medium text-white/70">
            {isToday
              ? "Milk received today"
              : `Milk received on ${fmtDateLong(todayDate)}`}
          </p>
          <p className="tnum mt-1 font-display text-4xl font-extrabold leading-none sm:text-5xl">
            <button
              type="button"
              onClick={() => setStatusOpen(true)}
              aria-haspopup="dialog"
              title="View VLCC collection status"
              className="cursor-pointer rounded-lg text-left underline decoration-white/35 decoration-dotted decoration-2 underline-offset-[10px] transition hover:decoration-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white/70"
            >
              {nf(today.litres, 2)}
              <span className="ml-1.5 text-xl font-semibold text-white/60">
                L
              </span>
            </button>
          </p>
          <p className="mt-2 text-sm text-white/70">
            {today.target
              ? `${nf(today.percent, 0)}% of the ${nf(today.target)} L daily target`
              : "Daily target is not exposed by the portal API"}
          </p>

          <dl className="mt-5 grid grid-cols-3 gap-2 text-sm md:grid-cols-1 xl:grid-cols-3">
            <div className="min-w-0 rounded-xl bg-white/8 px-3 py-2.5">
              <dt className="flex items-start gap-1.5 text-[11px] text-white/60">
                <Clock
                  size={13}
                  className="mt-px shrink-0 text-glow"
                  aria-hidden
                />
                <span className="leading-tight">Shift time</span>
              </dt>
              <dd className="mt-1 text-[13px] leading-tight font-semibold sm:text-sm">
                {SHIFT_WINDOW[today.shift]}
              </dd>
            </div>
            <div className="min-w-0 rounded-xl bg-white/8 px-3 py-2.5">
              <dt className="flex items-start gap-1.5 text-[11px] text-white/60">
                <Users
                  size={13}
                  className="mt-px shrink-0 text-glow"
                  aria-hidden
                />
                <span className="leading-tight">Farmers poured</span>
              </dt>
              <dd className="tnum mt-1 text-[13px] font-semibold sm:text-sm">
                {nf(today.farmersPoured)}
              </dd>
            </div>
            <div className="min-w-0 rounded-xl bg-white/8 px-3 py-2.5">
              <dt className="flex items-start gap-1.5 text-[11px] text-white/60">
                <Gauge
                  size={13}
                  className="mt-px shrink-0 text-glow"
                  aria-hidden
                />
                <span className="leading-tight">Still to receive</span>
              </dt>
              <dd className="tnum mt-1 text-[13px] font-semibold sm:text-sm">
                {nf(today.remaining)} L
              </dd>
            </div>
          </dl>
        </div>

        <div className="relative mx-auto h-[310px] w-full max-w-[440px] pt-2">
          <span
            className="pointer-events-none absolute left-1/2 top-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-glow/25 blur-3xl"
            aria-hidden
          />
          <div className="relative mx-auto flex h-full w-fit justify-center">
            <MilkTank
              percent={fillPercent}
              height={300}
              color="rgb(var(--glow))"
              track="rgba(255,255,255,.08)"
              outline="rgba(255,255,255,.4)"
            />
            <div className="pointer-events-none absolute inset-x-0 top-[44%] -translate-y-1/2 text-center">
              <p className="tnum font-display text-4xl font-extrabold leading-none text-white drop-shadow">
                {loading ? "…" : `${nf(fillPercent, 0)}%`}
              </p>
              <p className="mt-1 text-[11px] font-semibold text-white/80">
                {`of ${nf(TANKER_CAPACITY_L)} L tank`}
              </p>
            </div>
          </div>
          <div className="absolute left-0 top-10 w-36 rounded-2xl border border-white/15 bg-white/10 p-3 backdrop-blur-md">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-white/70">
              <Users size={13} className="text-glow" aria-hidden />Farmers poured
            </p>
            <p className="tnum mt-1 font-display text-xl font-extrabold">{nf(today.farmersPoured)}</p>
          </div>
          <div className="absolute bottom-10 right-0 w-36 rounded-2xl border border-white/15 bg-white/10 p-3 backdrop-blur-md">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-white/70">
              <Gauge size={13} className="text-glow" aria-hidden />Still to receive
            </p>
            <p className="tnum mt-1 font-display text-xl font-extrabold">{nf(today.remaining)} <span className="text-xs font-semibold text-white/60">L</span></p>
          </div>
        </div>
      </div>
      <VlccStatusModal
        open={statusOpen}
        onClose={() => setStatusOpen(false)}
        collected={todayCentres}
        date={todayDate}
        shift={today.shift}
        loading={loading}
      />
    </section>
  );
};

interface KpiProps {
  summary: Summary;
  centres: CentreRow[];
  period: string;
}

interface Tile {
  id: string;
  label: string;
  icon: LucideIcon;
  value: string;
  unit?: string;
  delta?: number;
  spark?: number[];
  color: string;
  extra?: React.ReactNode;
}

const KpiMosaic: React.FC<KpiProps> = ({ summary, centres, period }) => {
  const cc = useChartColors();
  const active = centres.filter((c) => c.status === "active").length;

  const tiles: Tile[] = [
    {
      id: "litres",
      label: "Milk received",
      icon: Milk,
      value: nf(summary.litres.value, 2),
      unit: "L",
      delta: summary.litres.delta,
      spark: summary.litres.spark,
      color: cc.brand,
    },
    {
      id: "fat",
      label: "Average fat",
      icon: Droplets,
      value: nf(summary.fat.value, 2),
      unit: "%",
      delta: summary.fat.delta,
      spark: summary.fat.spark,
      color: cc.cow,
    },
    {
      id: "snf",
      label: "Average SNF",
      icon: FlaskConical,
      value: nf(summary.snf.value, 2),
      unit: "%",
      delta: summary.snf.delta,
      spark: summary.snf.spark,
      color: cc.mix,
    },
    {
      id: "farmers",
      label: "Farmers per day",
      icon: Users,
      value: nf(summary.farmers.value),
      delta: summary.farmers.delta,
      spark: summary.farmers.spark,
      color: cc.buffalo,
    },
    {
      id: "amount",
      label: "Payable to farmers",
      icon: Banknote,
      value: rupees(summary.amount.value),
      delta: summary.amount.delta,
      spark: summary.amount.spark,
      color: cc.ok,
    },
    {
      id: "centres",
      label: "Centres active now",
      icon: Warehouse,
      value: String(active),
      unit: `of ${centres.length}`,
      color: cc.brand,
      extra: (
        <div className="mt-3 flex gap-1" aria-hidden>
          {centres.map((c) => (
            <span
              key={c.id}
              className={cn(
                "h-1.5 flex-1 rounded-full",
                c.status === "active"
                  ? "bg-ok"
                  : c.status === "slow"
                    ? "bg-warn"
                    : "bg-danger",
              )}
            />
          ))}
        </div>
      ),
    },
  ];

  return (
    <section
      aria-label={`Key numbers, ${period}`}
      className="grid h-full min-w-0 auto-rows-fr grid-cols-1 gap-3 min-[460px]:grid-cols-2 2xl:grid-cols-3"
    >
      {tiles.map((t, idx) => {
        const Icon = t.icon;
        return (
          <div
            key={t.id}
            className="group relative flex min-w-0 flex-col overflow-hidden rounded-3xl border border-line bg-panel p-4 shadow-card transition-all hover:-translate-y-0.5 hover:shadow-lift sm:p-[18px]"
            style={{ ["--tile" as string]: t.color }}
          >
            <span
              className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full opacity-[0.07] transition-transform duration-500 group-hover:scale-125"
              style={{ background: t.color }}
              aria-hidden
            />
            <div className="relative flex items-start justify-between gap-2">
              <span
                className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl text-white shadow-sm"
                style={{ background: `linear-gradient(135deg, ${t.color}, ${t.color}cc)` }}
              >
                <Icon size={19} aria-hidden />
              </span>
              {t.delta !== undefined && (
                <span
                  className={cn(
                    "inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-bold",
                    t.delta >= 0 ? "bg-ok/15 text-ok" : "bg-danger/15 text-danger",
                  )}
                  title={`vs ${previousText()}`}
                >
                  {t.delta >= 0 ? <ArrowUpRight size={13} aria-hidden /> : <ArrowDownRight size={13} aria-hidden />}
                  {pct(t.delta)}
                </span>
              )}
            </div>
            <p className="relative mt-3 truncate text-xs font-semibold text-mute sm:text-[13px]">{t.label}</p>
            <p className="tnum relative mt-0.5 truncate font-display text-xl font-bold leading-tight sm:text-[1.65rem]">
              {t.value}
              {t.unit && <span className="ml-1 text-sm font-semibold text-mute">{t.unit}</span>}
            </p>
            {t.spark && t.spark.length > 1 && (
              <div className="relative mt-3 flex h-9 items-end gap-[3px]" aria-hidden>
                {t.spark.map((v, i, arr) => {
                  const max = Math.max(...arr, 1);
                  return (
                    <span
                      key={i}
                      className="bar-grow min-w-0 flex-1 rounded-t-[3px]"
                      style={{
                        height: `${Math.max(10, (v / max) * 100)}%`,
                        background: t.color,
                        opacity: i === arr.length - 1 ? 1 : 0.28 + (i / arr.length) * 0.4,
                        animationDelay: `${idx * 40 + i * 25}ms`,
                      }}
                    />
                  );
                })}
              </div>
            )}
            {t.extra}
          </div>
        );
      })}
    </section>
  );
};

const Dot: React.FC<{ color: string }> = ({ color }) => (
  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: color }} aria-hidden />
);

const TrendChart: React.FC<{ date: string; centre: string }> = ({
  date,
  centre,
}) => {
  const cc = useChartColors();
  const centres = useCentreOptions(true);
  const { data, loading } = useTrendData(date, centre);
  const [mode, setMode] = useState<"stacked" | "grouped">("stacked");
  const centreLabel =
    centre === ALL_CENTRES
      ? "All centres"
      : (centres.find((c) => c.id === centre)?.label ?? centre);
  const series = [
    ["Buffalo", cc.buffalo],
    ["Cow", cc.cow],
    ["Mix", cc.mix],
  ] as const;
  const totals = series.map(([k, c]) => ({
    k,
    c,
    v: data.reduce((a, r) => a + r[k], 0),
  }));
  const grand = totals.reduce((a, t) => a + t.v, 0);

  return (
    <Panel
      title="Milk collection"
      icon={<BarChart3 size={19} aria-hidden />}
      subtitle={`Litres ${date === todayISO() ? "today" : `on ${fmtDateLong(date)}`} by shift, split by milk type · ${centreLabel}`}
      className="h-full"
      action={
        <Segmented
          label="Chart layout"
          value={mode}
          onChange={setMode}
          options={[
            { value: "stacked", label: "Stacked" },
            { value: "grouped", label: "Side by side" },
          ]}
        />
      }
    >
      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded-2xl bg-soft/70 px-3 py-2.5">
          <p className="text-[11px] font-semibold text-mute">Total</p>
          <p className="tnum font-display text-lg font-bold leading-tight">{nf(grand)} <span className="text-xs font-semibold text-mute">L</span></p>
        </div>
        {totals.map((t) => (
          <div key={t.k} className="rounded-2xl bg-soft/70 px-3 py-2.5">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-mute"><Dot color={t.c} />{t.k}</p>
            <p className="tnum font-display text-lg font-bold leading-tight">{nf(t.v)} <span className="text-xs font-semibold text-mute">L</span></p>
          </div>
        ))}
      </div>
      <div
        className={cn(
          "h-[240px] transition-opacity sm:h-[270px]",
          loading && "opacity-60",
        )}
        role="img"
        aria-label="Bar chart of litres by shift and milk type"
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 8, right: 6, left: -14, bottom: 0 }}
            barGap={mode === "grouped" ? 6 : 0}
          >
            <defs>
              {series.map(([k, c]) => (
                <linearGradient key={k} id={`tr-${k}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor={c} stopOpacity={1} />
                  <stop offset="1" stopColor={c} stopOpacity={0.7} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid stroke={cc.grid} strokeDasharray="3 5" vertical={false} />
            <XAxis dataKey="label" tick={{ fill: cc.tick, fontSize: 12, fontWeight: 600 }} tickLine={false} axisLine={false} />
            <YAxis
              tick={{ fill: cc.tick, fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              tickFormatter={litreTick}
              width={48}
              allowDecimals={false}
            />
            <Tooltip content={<ChartTip format={(v) => `${nf(v)} L`} />} cursor={{ fill: cc.grid, opacity: 0.35, radius: 10 }} />
            {series.map(([k]) => (
              <Bar
                key={k}
                dataKey={k}
                name={k}
                stackId={mode === "stacked" ? "s" : undefined}
                fill={`url(#tr-${k})`}
                radius={mode === "stacked" ? [0, 0, 0, 0] : [8, 8, 0, 0]}
                maxBarSize={mode === "stacked" ? 72 : 34}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  );
};

const MilkMix: React.FC<{ mix: Record<MilkKind, number>; period: string }> = ({
  mix,
  period,
}) => {
  const cc = useChartColors();
  const kinds: MilkKind[] = ["buffalo", "cow", "mix"];
  const colors: Record<MilkKind, string> = {
    cow: cc.cow,
    buffalo: cc.buffalo,
    mix: cc.mix,
  };
  const total = kinds.reduce((a, k) => a + mix[k], 0);
  const data = kinds.map((k) => ({
    name: KIND_LABEL[k],
    value: mix[k],
    kind: k,
  }));
  const lead = [...kinds].sort((a, b) => mix[b] - mix[a])[0];

  return (
    <Panel
      title="Milk mix"
      icon={<PieIcon size={19} aria-hidden />}
      subtitle={`Share of litres, ${period}`}
      className="h-full"
    >
      <div
        className="relative mx-auto h-[150px] w-full max-w-[280px]"
        role="img"
        aria-label="Half-circle gauge of milk type share"
      >
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={total ? data : [{ name: "None", value: 1, kind: "mix" as MilkKind }]}
              dataKey="value"
              nameKey="name"
              startAngle={180}
              endAngle={0}
              cx="50%"
              cy="92%"
              innerRadius="120%"
              outerRadius="165%"
              paddingAngle={total ? 2 : 0}
              cornerRadius={8}
              stroke="none"
            >
              {total
                ? data.map((d) => <Cell key={d.kind} fill={colors[d.kind]} />)
                : <Cell fill={cc.grid} />}
            </Pie>
            <Tooltip content={<ChartTip format={(v) => `${nf(v)} L`} />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 text-center">
          <p className="tnum font-display text-2xl font-bold leading-none">{nf(total, 2)}</p>
          <p className="mt-1 text-xs text-mute">litres in total</p>
        </div>
      </div>
      <div className="mt-5 flex h-3 overflow-hidden rounded-full bg-soft" aria-hidden>
        {kinds.map((k) => (
          <span
            key={k}
            className="fill-grow block h-full first:rounded-l-full last:rounded-r-full"
            style={{ width: `${total ? (mix[k] / total) * 100 : 0}%`, background: colors[k] }}
          />
        ))}
      </div>
      <ul className="mt-4 space-y-2">
        {kinds.map((k) => {
          const share = total ? (mix[k] / total) * 100 : 0;
          return (
            <li
              key={k}
              className={cn(
                "flex items-center gap-3 rounded-2xl px-3 py-2 text-sm",
                total && k === lead ? "bg-soft" : "",
              )}
            >
              <span
                className="grid h-7 w-7 shrink-0 place-items-center rounded-xl text-[11px] font-bold text-white"
                style={{ background: colors[k] }}
                aria-hidden
              >
                {KIND_LABEL[k].charAt(0)}
              </span>
              <span className="font-semibold">{KIND_LABEL[k]}</span>
              <span className="tnum ml-auto text-mute">{nf(mix[k])} L</span>
              <span className="tnum w-14 text-right font-display font-bold">
                {nf(share, 1)}%
              </span>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
};

interface QualityRow {
  label: string;
  Fat: number;
  SNF: number;
}

const QualityChart: React.FC<{ data: QualityRow[]; period: string }> = ({
  data,
  period,
}) => {
  const cc = useChartColors();
  const avg = (k: "Fat" | "SNF") =>
    data.length ? data.reduce((a, r) => a + r[k], 0) / data.length : 0;
  return (
    <Panel
      title="Fat and SNF"
      icon={<Activity size={19} aria-hidden />}
      subtitle={`Weighted average, ${period}`}
      className="h-full"
      action={
        <div className="flex gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-soft px-3 py-1 text-xs font-bold">
            <Dot color={cc.cow} />Fat <span className="tnum">{nf(avg("Fat"), 2)}%</span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-soft px-3 py-1 text-xs font-bold">
            <Dot color={cc.buffalo} />SNF <span className="tnum">{nf(avg("SNF"), 2)}%</span>
          </span>
        </div>
      }
    >
      <div
        className="h-[250px]"
        role="img"
        aria-label="Chart of average fat and SNF"
      >
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={data}
            margin={{ top: 8, right: 4, left: -14, bottom: 0 }}
          >
            <defs>
              <linearGradient id="q-snf" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={cc.buffalo} stopOpacity={0.35} />
                <stop offset="1" stopColor={cc.buffalo} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke={cc.grid} strokeDasharray="3 5" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fill: cc.tick, fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              minTickGap={28}
            />
            <YAxis
              yAxisId="fat"
              domain={[4.4, 5.6]}
              ticks={[4.4, 4.7, 5.0, 5.3, 5.6]}
              tick={{ fill: cc.cow, fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              width={44}
              tickFormatter={(v: number) => nf(v, 1)}
            />
            <YAxis
              yAxisId="snf"
              orientation="right"
              domain={[8.2, 9.0]}
              ticks={[8.2, 8.4, 8.6, 8.8, 9.0]}
              tick={{ fill: cc.buffalo, fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              width={40}
              tickFormatter={(v: number) => nf(v, 1)}
            />
            <Tooltip
              content={<ChartTip format={(v) => `${nf(v, 2)}%`} />}
              cursor={{ stroke: cc.brand, strokeDasharray: "4 4" }}
            />
            <Area
              yAxisId="snf"
              type="monotone"
              dataKey="SNF"
              name="SNF"
              stroke={cc.buffalo}
              strokeWidth={2.5}
              fill="url(#q-snf)"
              dot={data.length <= 1 ? { r: 3 } : false}
              activeDot={{ r: 5 }}
            />
            <Line
              yAxisId="fat"
              type="monotone"
              dataKey="Fat"
              name="Fat"
              stroke={cc.cow}
              strokeWidth={2.5}
              strokeDasharray="6 4"
              dot={{ r: 3.5, strokeWidth: 2, fill: cc.panel }}
              activeDot={{ r: 5 }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-2 text-xs text-mute">
        Fat is the dashed line on the left axis, SNF is the filled area on the right axis.
      </p>
    </Panel>
  );
};

interface ShiftRow {
  label: string;
  Morning: number;
  Evening: number;
}

const ShiftChart: React.FC<{ data: ShiftRow[]; period: string }> = ({
  data,
  period,
}) => {
  const cc = useChartColors();
  const morning = data.reduce((a, r) => a + r.Morning, 0);
  const evening = data.reduce((a, r) => a + r.Evening, 0);
  const sum = morning + evening;
  const mPct = sum ? (morning / sum) * 100 : 50;
  return (
    <Panel
      title="Morning and evening"
      icon={<Sunrise size={19} aria-hidden />}
      subtitle={`Litres per shift, ${period.split(",")[0]}`}
      className="h-full"
    >
      <div className="rounded-2xl bg-soft/70 p-3.5">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-mute"><Dot color={cc.brand} />Morning</p>
            <p className="tnum font-display text-lg font-bold leading-tight">{nf(morning)} <span className="text-xs font-semibold text-mute">L</span></p>
          </div>
          <div className="text-right">
            <p className="flex items-center justify-end gap-1.5 text-[11px] font-semibold text-mute">Evening<Dot color={cc.cow} /></p>
            <p className="tnum font-display text-lg font-bold leading-tight">{nf(evening)} <span className="text-xs font-semibold text-mute">L</span></p>
          </div>
        </div>
        <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-line/60" aria-hidden>
          <span className="fill-grow block h-full rounded-l-full" style={{ width: `${mPct}%`, background: cc.brand }} />
          <span className="fill-grow block h-full rounded-r-full" style={{ width: `${100 - mPct}%`, background: cc.cow }} />
        </div>
        <p className="tnum mt-1.5 flex justify-between text-[11px] font-semibold text-mute">
          <span>{nf(mPct, 0)}%</span>
          <span>{nf(100 - mPct, 0)}%</span>
        </p>
      </div>
      <div
        className="mt-4 h-[190px]"
        role="img"
        aria-label="Bar chart of morning and evening litres"
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 8, right: 4, left: -14, bottom: 0 }}
            barGap={3}
          >
            <CartesianGrid stroke={cc.grid} strokeDasharray="3 5" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fill: cc.tick, fontSize: 11 }}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              tick={{ fill: cc.tick, fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              width={44}
              tickFormatter={litreTick}
              allowDecimals={false}
            />
            <Tooltip
              content={<ChartTip format={(v) => `${nf(v)} L`} />}
              cursor={{ fill: cc.grid, opacity: 0.35, radius: 10 }}
            />
            <Bar dataKey="Morning" name="Morning" stackId="d" fill={cc.brand} maxBarSize={22} />
            <Bar dataKey="Evening" name="Evening" stackId="d" fill={cc.cow} radius={[8, 8, 0, 0]} maxBarSize={22} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  );
};

const LIST_HEIGHT = "lg:h-[470px]";
const LATEST_ROWS = 6;
const TOP_ROWS = 5;

const LiveFeed: React.FC<{ rows: CollectionEntry[]; loading: boolean }> = ({
  rows,
  loading,
}) => {
  const to = useFirstAllowedRoute([
    "/collections",
    "/reports/farmerwise",
    "/live",
  ]);
  return (
    <Panel
      title="Latest collection records"
      icon={<Clock size={19} aria-hidden />}
      subtitle="Newest samples of the selected date and shift"
      className="h-full"
      bodyClassName="!px-0 !pb-0"
      action={
        <div className="flex items-center gap-1">
          <Badge tone="brand" dot>
            API
          </Badge>
          <ViewAll to={to} />
        </div>
      }
    >
      {loading ? (
        <div className={cn("space-y-3 p-5", LIST_HEIGHT)} aria-busy="true">
          {Array.from({ length: 7 }, (_, i) => (
            <span key={i} className="skeleton block h-10 rounded" />
          ))}
        </div>
      ) : rows.length ? (
        <ol className={cn("relative flex flex-col overflow-hidden px-4 pb-3 pt-1 sm:px-5", LIST_HEIGHT)}>
          <span className="absolute bottom-6 left-[2.15rem] top-6 w-px bg-gradient-to-b from-brand/50 via-line to-transparent sm:left-[2.4rem]" aria-hidden />
          {rows.slice(0, LATEST_ROWS).map((r, i) => {
            const peak = Math.max(...rows.slice(0, LATEST_ROWS).map((x) => x.litres), 1);
            return (
              <li key={r.id} className="relative grid min-h-0 grid-cols-[2.5rem_minmax(0,1fr)] gap-x-3 py-2 lg:flex-1 lg:items-center">
                <span className="relative z-[1] grid place-items-center">
                  <span className={cn("grid h-9 w-9 place-items-center rounded-full border-2 border-panel text-[11px] font-bold shadow-sm", i === 0 ? "bg-brand text-brand-ink" : "bg-soft text-mute")}>
                    {initials(r.farmer)}
                  </span>
                </span>
                <div className="min-w-0 rounded-xl border border-line/70 bg-soft/30 px-3.5 py-2.5 transition hover:border-brand/40 hover:bg-brand/[0.05]">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-semibold">{r.farmer}</p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-mute">
                        <span className="tnum">{r.time}</span>
                        <span className="truncate">{r.centre}</span>
                        <KindChip kind={r.kind} />
                      </p>
                    </div>
                    <p className="tnum shrink-0 font-display text-lg font-extrabold leading-none">
                      {nf(r.litres, 2)}<span className="ml-0.5 text-xs font-semibold text-mute">L</span>
                    </p>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-soft">
                      <span className="block h-full rounded-full bg-gradient-to-r from-brand to-glow" style={{ width: `${(r.litres / peak) * 100}%` }} />
                    </span>
                    <span className="tnum rounded-md bg-warn/15 px-1.5 py-0.5 text-[11px] font-bold text-warn">Fat {nf(r.fat, 2)}</span>
                    <span className="tnum rounded-md bg-buffalo/15 px-1.5 py-0.5 text-[11px] font-bold text-buffalo">SNF {nf(r.snf, 2)}</span>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      ) : (
        <div className="p-6 text-sm text-mute">
          No collection rows were returned for this period.
        </div>
      )}
    </Panel>
  );
};

const CENTRE_STATUS: Record<
  CentreRow["status"],
  { label: string; tone: Tone }
> = {
  active: { label: "Active", tone: "ok" },
  slow: { label: "Slow", tone: "warn" },
  offline: { label: "Offline", tone: "danger" },
};

const CENTRE_PAGE_SIZE = 10;

const Ring: React.FC<{ pct: number; tone: Tone }> = ({ pct: p, tone }) => {
  const r = 22;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(100, p));
  const stroke = tone === "ok" ? "rgb(var(--ok))" : tone === "warn" ? "rgb(var(--warn))" : "rgb(var(--danger))";
  return (
    <div className="relative h-14 w-14 shrink-0">
      <svg viewBox="0 0 56 56" className="h-14 w-14 -rotate-90" aria-hidden>
        <circle cx="28" cy="28" r={r} fill="none" stroke="rgb(var(--soft))" strokeWidth="6" />
        <circle cx="28" cy="28" r={r} fill="none" stroke={stroke} strokeWidth="6" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c - (c * v) / 100} />
      </svg>
      <span className="tnum absolute inset-0 grid place-items-center text-[11px] font-bold">{Math.round(v)}%</span>
    </div>
  );
};

const CentreCard: React.FC<{ r: CentreRow; max: number }> = ({ r, max }) => {
  const st = CENTRE_STATUS[r.status];
  return (
    <li className="group relative min-w-0 overflow-hidden rounded-xl border border-line bg-panel p-4 transition hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-pop">
      <div className="flex items-start gap-3">
        <Ring pct={r.share} tone={st.tone} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-[15px] font-bold leading-tight" title={r.name}>{r.name}</p>
          <p className="truncate text-xs text-mute">{r.id}</p>
          <div className="mt-1.5"><Badge tone={st.tone} dot>{st.label}</Badge></div>
        </div>
      </div>
      <div className="mt-3.5 flex items-end justify-between gap-2">
        <p className="tnum font-display text-2xl font-extrabold leading-none">{nf(r.litres, 2)}<span className="ml-1 text-xs font-semibold text-mute">L</span></p>
        <p className="tnum text-[11px] text-mute">{nf(r.share, 1)}% of total</p>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-soft">
        <div className="h-full rounded-full bg-gradient-to-r from-brand to-glow" style={{ width: `${(r.litres / max) * 100}%` }} />
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
        {[["Farmers", nf(r.farmers)], ["Fat", nf(r.fat, 2)], ["SNF", nf(r.snf, 2)]].map(([k, v]) => (
          <div key={k} className="rounded-lg bg-soft/70 px-1 py-1.5">
            <dt className="text-[10.5px] font-semibold text-mute">{k}</dt>
            <dd className="tnum text-sm font-bold">{v}</dd>
          </div>
        ))}
      </dl>
    </li>
  );
};

const CentreTable: React.FC<{ rows: CentreRow[]; period: string }> = ({
  rows,
  period,
}) => {
  const max = Math.max(...rows.map((r) => r.litres), 1);
  const [view, setView] = useState<"cards" | "table" | "bars">("cards");
  const pager = usePagination(rows, view === "cards" ? 12 : CENTRE_PAGE_SIZE);
  return (
    <Panel
      title="Centres"
      icon={<Warehouse size={19} aria-hidden />}
      subtitle={`Litres received per centre, ${period}`}
      className="h-full"
      bodyClassName="!px-0 !pb-1"
      action={
        <Segmented
          label="Centre view"
          value={view}
          onChange={setView}
          options={[
            { value: "cards", label: "Cards" },
            { value: "bars", label: "Ranking" },
            { value: "table", label: "Table" },
          ]}
        />
      }
    >
      {view === "cards" ? (
        <ul className="grid grid-cols-1 gap-3 px-4 pb-3 sm:grid-cols-2 sm:px-5 xl:grid-cols-3 2xl:grid-cols-4">
          {pager.visible.map((r) => (
            <CentreCard key={r.id} r={r} max={max} />
          ))}
        </ul>
      ) : view === "bars" ? (
        <ol className="space-y-1 px-4 pb-3 sm:px-5">
          {[...pager.visible].sort((a, b) => b.litres - a.litres).map((r, i) => {
            const st = CENTRE_STATUS[r.status];
            return (
              <li key={r.id} className="grid grid-cols-[2rem_minmax(0,1fr)] items-center gap-3 rounded-2xl px-2 py-2 transition hover:bg-soft/70">
                <span className="tnum grid h-8 w-8 place-items-center rounded-xl bg-soft font-display text-xs font-bold text-mute">{i + 1}</span>
                <div className="min-w-0">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="truncate text-sm font-semibold">{r.name}</p>
                    <p className="tnum shrink-0 font-display text-sm font-bold">{nf(r.litres, 2)} L</p>
                  </div>
                  <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-soft">
                    <div className="fill-grow h-full rounded-full bg-gradient-to-r from-brand to-glow" style={{ width: `${(r.litres / max) * 100}%` }} />
                  </div>
                  <p className="tnum mt-1 flex flex-wrap items-center gap-x-3 text-[11px] text-mute">
                    <span>{nf(r.share, 1)}% of total</span>
                    <span>{nf(r.farmers)} farmers</span>
                    <span>Fat {nf(r.fat, 2)}</span>
                    <span>SNF {nf(r.snf, 2)}</span>
                    <Badge tone={st.tone} dot>{st.label}</Badge>
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      ) : (
      <div className="scroll-x">
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="border-b-2 border-brand/25 bg-gradient-to-b from-soft to-soft/60 text-left text-xs tracking-wide text-mute">
              <th scope="col" className="px-4 py-3 font-bold sm:px-5">Centre</th>
              <th scope="col" className="px-2 py-3 font-bold">Litres</th>
              <th scope="col" className="px-2 py-3 text-right font-bold">Farmers</th>
              <th scope="col" className="px-2 py-3 text-right font-bold">Fat</th>
              <th scope="col" className="px-2 py-3 text-right font-bold">SNF</th>
              <th scope="col" className="px-4 py-3 text-right font-bold sm:px-5">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line/60">
            {pager.visible.map((r) => {
              const s = CENTRE_STATUS[r.status];
              return (
                <tr key={r.id} className="transition-colors even:bg-soft/30 hover:bg-brand/[0.07]">
                  <td className="px-4 py-3 sm:px-5">
                    <p className="font-semibold">{r.name}</p>
                    <p className="text-xs text-mute">{r.id}</p>
                  </td>
                  <td className="w-[34%] px-2 py-3">
                    <div className="flex items-center gap-3">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-soft">
                        <div className="h-full rounded-full bg-gradient-to-r from-brand to-glow" style={{ width: `${(r.litres / max) * 100}%` }} />
                      </div>
                      <span className="tnum w-20 text-right font-semibold">{nf(r.litres, 2)}</span>
                    </div>
                    <p className="tnum mt-0.5 text-right text-[11px] text-mute">{nf(r.share, 1)}% of total</p>
                  </td>
                  <td className="tnum px-2 py-3 text-right">{nf(r.farmers)}</td>
                  <td className="tnum px-2 py-3 text-right">{nf(r.fat, 2)}</td>
                  <td className="tnum px-2 py-3 text-right">{nf(r.snf, 2)}</td>
                  <td className="px-4 py-3 text-right sm:px-5">
                    <Badge tone={s.tone} dot>{s.label}</Badge>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      )}
      {rows.length > 0 && (
        <Pagination
          page={pager.page}
          pageSize={pager.pageSize}
          total={pager.total}
          onPage={pager.goTo}
          onPageSize={pager.setPageSize}
          showSize={false}
        />
      )}
    </Panel>
  );
};

const MEDAL = [
  "from-warn to-cow text-white",
  "from-mute/70 to-mute/40 text-white",
  "from-cow/80 to-warn/50 text-white",
];

const TopSuppliers: React.FC<{ rows: SupplierRow[]; period: string }> = ({
  rows,
  period,
}) => {
  const max = Math.max(...rows.map((r) => r.litres), 1);
  const to = useFirstAllowedRoute([
    "/farmers",
    "/reports/farmerwise",
    "/collections",
  ]);
  const top = rows.slice(0, TOP_ROWS);
  const lead = top.slice(0, 3);
  const rest = top.slice(3);
  const podium = [lead[1], lead[0], lead[2]].map((r, i) => ({ r, rank: [1, 0, 2][i] as number }));
  const heights = ["h-16", "h-24", "h-12"];
  return (
    <Panel
      title="Top farmers"
      icon={<Users size={19} aria-hidden />}
      subtitle={`Most litres poured, ${period}`}
      className="h-full"
      bodyClassName="!px-0 !pb-0"
      action={<ViewAll to={to} />}
    >
      {rows.length ? (
        <div className={cn("flex flex-col", LIST_HEIGHT)}>
          <div className="grid grid-cols-3 items-end gap-2 px-4 pt-2 sm:px-5">
            {podium.map(({ r, rank }, i) =>
              r ? (
                <div key={`${r.centre}:${r.id}`} className="flex min-w-0 flex-col items-center text-center">
                  <span className={cn("grid h-11 w-11 place-items-center rounded-full bg-gradient-to-br text-xs font-bold shadow-sm ring-2 ring-panel", MEDAL[rank])} aria-hidden>
                    {initials(r.name)}
                  </span>
                  <p className="mt-1.5 w-full truncate text-[13px] font-semibold" title={r.name}>
                    <span className="sr-only">Rank {rank + 1}: </span>{r.name}
                  </p>
                  <p className="tnum text-xs font-bold text-brand">{nf(r.litres, 2)} L</p>
                  <div className={cn("mt-1.5 flex w-full items-start justify-center rounded-t-xl bg-gradient-to-b from-brand/25 to-brand/5 pt-1.5 font-display text-lg font-extrabold text-brand/70", heights[i])}>
                    {rank + 1}
                  </div>
                </div>
              ) : <div key={`empty-${i}`} />,
            )}
          </div>
          <ol className="flex-1 divide-y divide-line/70 border-t border-line">
            {rest.map((r, i) => (
              <li key={`${r.centre}:${r.id}`} className="flex items-center gap-3 px-4 py-2.5 sm:px-5">
                <span className="tnum grid h-7 w-7 shrink-0 place-items-center rounded-full bg-soft text-xs font-bold text-mute">{i + 4}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="truncate text-sm font-semibold">{r.name}</p>
                    <p className="tnum shrink-0 text-sm font-semibold">{nf(r.litres, 2)} L</p>
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-3 text-xs text-mute">
                    <span className="truncate">{r.centre}</span>
                    <KindChip kind={r.kind} />
                  </div>
                  <div className="mt-1 h-1 overflow-hidden rounded-full bg-soft">
                    <div className="h-full rounded-full bg-gradient-to-r from-brand to-glow" style={{ width: `${(r.litres / max) * 100}%` }} />
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </div>
      ) : (
        <div className="p-6 text-sm text-mute">
          No farmers poured milk in this period.
        </div>
      )}
    </Panel>
  );
};

const INSIGHT_TONE: Record<string, { bar: string; chip: string }> = {
  brand: { bar: "bg-brand", chip: "bg-brand/12 text-brand ring-brand/25" },
  warn: { bar: "bg-warn", chip: "bg-warn/14 text-warn ring-warn/30" },
  buffalo: { bar: "bg-buffalo", chip: "bg-buffalo/12 text-buffalo ring-buffalo/25" },
  ok: { bar: "bg-ok", chip: "bg-ok/12 text-ok ring-ok/25" },
  danger: { bar: "bg-danger", chip: "bg-danger/12 text-danger ring-danger/25" },
};

const InsightsStrip: React.FC<{
  centres: CentreRow[];
  shifts: { label: string; Morning: number; Evening: number }[];
  fat: number;
  snf: number;
}> = ({ centres, shifts, fat, snf }) => {
  const top = [...centres].sort((a, b) => b.litres - a.litres)[0];
  const richest = [...centres].filter((c) => c.fat > 0).sort((a, b) => b.fat - a.fat)[0];
  const morning = shifts.reduce((a, r) => a + r.Morning, 0);
  const evening = shifts.reduce((a, r) => a + r.Evening, 0);
  const attention = centres.filter((c) => c.status !== "active").length;
  const items: { id: string; icon: LucideIcon; label: string; value: string; note: string; tone: string }[] = [
    {
      id: "top",
      icon: Award,
      label: "Leading centre",
      value: top ? top.name : "No data",
      note: top ? `${nf(top.litres)} L · ${nf(top.share, 1)}% of total` : "Waiting for collection",
      tone: "brand",
    },
    {
      id: "fat",
      icon: Droplets,
      label: "Richest milk",
      value: richest ? richest.name : "No data",
      note: richest ? `Fat ${nf(richest.fat, 1)} · SNF ${nf(richest.snf, 1)}` : `Average fat ${nf(fat, 2)} · SNF ${nf(snf, 2)}`,
      tone: "warn",
    },
    {
      id: "shift",
      icon: morning >= evening ? Sunrise : Sunset,
      label: "Busier shift",
      value: morning + evening === 0 ? "No data" : morning >= evening ? "Morning" : "Evening",
      note: `${nf(Math.max(morning, evening))} L of ${nf(morning + evening)} L`,
      tone: "buffalo",
    },
    {
      id: "attn",
      icon: ShieldAlert,
      label: "Centres to check",
      value: attention === 0 ? "All on track" : `${attention} of ${centres.length}`,
      note: attention === 0 ? "Every centre is active" : "Slow or offline right now",
      tone: attention === 0 ? "ok" : "danger",
    },
  ];
  return (
    <section aria-label="Quick insights" className="grid grid-cols-1 gap-3 min-[560px]:grid-cols-2 xl:grid-cols-4">
      {items.map((it) => {
        const Icon = it.icon;
        return (
          <div key={it.id} className="relative flex min-w-0 items-center gap-3.5 overflow-hidden rounded-2xl border border-line bg-panel px-4 py-3.5 shadow-card">
            <span className={cn("absolute inset-y-3 left-0 w-1 rounded-r-full", INSIGHT_TONE[it.tone].bar)} aria-hidden />
            <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-2xl ring-1 ring-inset", INSIGHT_TONE[it.tone].chip)}>
              <Icon size={20} aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[11.5px] font-semibold text-mute">{it.label}</p>
              <p className="truncate font-display text-[15px] font-bold leading-tight">{it.value}</p>
              <p className="tnum truncate text-xs text-mute">{it.note}</p>
            </div>
          </div>
        );
      })}
    </section>
  );
};

const Dashboard: React.FC = () => {
  const [date, setDate] = useState<string>(() => todayISO());
  const [shift, setShift] = useState<ShiftName>(() => currentShift());
  const [centre, setCentre] = useState<string>(ALL_CENTRES);
  const data = useDashboardData(date, shift, centre);
  const period = periodText(date, shift);

  return (
    <div>
      <DashboardHeader
        date={date}
        shift={shift}
        centre={centre}
        onDate={setDate}
        onShift={setShift}
        onCentre={setCentre}
      />
      {data.error && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger"
        >
          {data.error}
        </div>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:gap-5 xl:grid-cols-12">
        <div className="xl:col-span-5">
          <IntakeHero
            today={data.today}
            todayCentres={data.todayCentres}
            todayDate={data.todayDate}
            loading={data.loading}
          />
        </div>
        <div className="xl:col-span-7">
          <KpiMosaic
            summary={data.summary}
            centres={data.centres}
            period={period}
          />
        </div>

        <div className="xl:col-span-12">
          <InsightsStrip
            centres={data.centres}
            shifts={data.shifts}
            fat={data.summary.fat.value}
            snf={data.summary.snf.value}
          />
        </div>

        <div className="xl:col-span-8">
          <TrendChart date={date} centre={centre} />
        </div>
        <div className="xl:col-span-4">
          <MilkMix mix={data.summary.mixByKind} period={period} />
        </div>

        <div className="xl:col-span-7">
          <QualityChart data={data.trend} period={period} />
        </div>
        <div className="xl:col-span-5">
          <ShiftChart data={data.shifts} period={period} />
        </div>

        <div className="xl:col-span-7">
          <LiveFeed rows={data.recentRows} loading={data.loading} />
        </div>
        <div className="xl:col-span-5">
          <TopSuppliers rows={data.suppliers} period={period} />
        </div>

        <div className="xl:col-span-12">
          <CentreTable rows={data.centres} period={period} />
        </div>
      </div>
    </div>
  );
};

export default Dashboard;