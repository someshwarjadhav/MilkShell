import type * as React from "react";
import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Banknote,
  CalendarDays,
  Clock,
  Droplets,
  FlaskConical,
  Gauge,
  type LucideIcon,
  Milk,
  Users,
  Warehouse,
  Sunrise,
  Sunset,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import {
  fmtDateLong,
  greeting,
  initials,
  longDate,
  nf,
  pct,
  rupees,
} from "../lib/shared/format";
import { PastDateInput } from "../components/ui/PastDateInput";
import { earliestPastDate, todayISO } from "../lib/dateRange";
import { type CentreRow, type MilkKind, type SupplierRow } from "../types/dairy";
import type { CollectionEntry } from "../data/farmerCollection";
import type { Summary } from "../data/dairy";
import { Tanker } from "../components/shared/brand/Tanker";
import { Sparkline } from "../components/shared/charts/Sparkline";
import { useChartColors } from "../context/ThemeContext";
import { cn } from "../lib/cn";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Panel } from "../components/ui/Panel";
import { ChartTip } from "../components/ui/ChartTip";
import { KIND_BG, KIND_LABEL, KindChip } from "../components/ui/KindChip";
import { Badge, type Tone } from "../components/ui/Badge";
import { useDashboardData } from "../hooks/useDashboardData";
import { ALL_CENTRES, useTrendData } from "../hooks/useTrendData";
import { useCentreOptions } from "../hooks/useCentres";
import { Select } from "../components/ui/Select";
import { Segmented } from "../components/ui/Segmented";
import { Pagination } from "../components/ui/Pagination";
import { usePagination } from "../hooks/usePagination";
import { hasRoute, useNav } from "../layout/nav";
import { SHIFT_WINDOW, currentShift, type ShiftName } from "../lib/shift";
import type { TodayCentre } from "../hooks/useDashboardData";
import { VlccStatusModal } from "../components/VlccStatusModal";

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
  const centres = useCentreOptions();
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
              {nf(today.litres)}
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

        <div className="mx-auto w-full max-w-[560px] pt-2">
          <Tanker
            percent={today.percent}
            caption={today.target ? "of daily target" : "target not configured"}
          />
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

const Delta: React.FC<{ value: number }> = ({ value }) => {
  const up = value >= 0;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 text-xs font-semibold",
        up ? "text-ok" : "text-danger",
      )}
    >
      <Icon size={13} aria-hidden />
      {pct(value)}
    </span>
  );
};

const KpiMosaic: React.FC<KpiProps> = ({ summary, centres, period }) => {
  const cc = useChartColors();
  const active = centres.filter((c) => c.status === "active").length;

  const tiles: Tile[] = [
    {
      id: "litres",
      label: "Milk received",
      icon: Milk,
      value: nf(summary.litres.value),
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
      className="h-full min-w-0 overflow-hidden rounded-2xl border border-line bg-line shadow-card"
    >
      <div className="grid h-full auto-rows-fr grid-cols-2 gap-px 2xl:grid-cols-3">
        {tiles.map((t) => {
          const Icon = t.icon;
          return (
            <div
              key={t.id}
              className="relative flex min-w-0 flex-col bg-panel p-4 sm:p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="flex min-w-0 items-center gap-2 text-xs font-semibold text-mute sm:text-sm">
                  <Icon size={15} className="shrink-0" aria-hidden />
                  <span className="truncate">{t.label}</span>
                </p>
              </div>
              <p className="tnum mt-2 truncate font-display text-xl font-bold leading-tight sm:text-2xl">
                {t.value}
                {t.unit && (
                  <span className="ml-1 text-sm font-semibold text-mute">
                    {t.unit}
                  </span>
                )}
              </p>
              {t.delta !== undefined && (
                <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs text-mute">
                  <Delta value={t.delta} />
                  <span>vs {previousText()}</span>
                </p>
              )}
              {t.spark && (
                <Sparkline
                  values={t.spark}
                  color={t.color}
                  className="mt-3 h-8 w-full"
                />
              )}
              {t.extra}
            </div>
          );
        })}
      </div>
    </section>
  );
};

const TrendChart: React.FC<{ date: string; centre: string }> = ({
  date,
  centre,
}) => {
  const cc = useChartColors();
  const centres = useCentreOptions();
  const { data, loading } = useTrendData(date, centre);
  const centreLabel =
    centre === ALL_CENTRES
      ? "All centres"
      : (centres.find((c) => c.id === centre)?.label ?? centre);

  return (
    <Panel
      title="Milk collection"
      subtitle={`Litres ${date === todayISO() ? "today" : `on ${fmtDateLong(date)}`} by shift, split by milk type · ${centreLabel}`}
      className="h-full"
    >
      <div
        className={cn(
          "h-[260px] transition-opacity sm:h-[300px]",
          loading && "opacity-60",
        )}
        role="img"
        aria-label="Stacked area chart of litres by shift and milk type"
      >
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={data}
            margin={{ top: 8, right: 6, left: -14, bottom: 0 }}
          >
            <defs>
              {(
                [
                  ["cow", cc.cow],
                  ["buf", cc.buffalo],
                  ["mix", cc.mix],
                ] as const
              ).map(([k, c]) => (
                <linearGradient
                  key={k}
                  id={`tr-${k}`}
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="0" stopColor={c} stopOpacity={0.5} />
                  <stop offset="1" stopColor={c} stopOpacity={0.06} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid stroke={cc.grid} vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fill: cc.tick, fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              minTickGap={28}
            />
            <YAxis
              tick={{ fill: cc.tick, fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              tickFormatter={litreTick}
              width={48}
              allowDecimals={false}
            />
            <Tooltip
              content={<ChartTip format={(v) => `${nf(v)} L`} />}
              cursor={{ stroke: cc.grid }}
            />
            <Area
              type="monotone"
              dataKey="Buffalo"
              name="Buffalo"
              stackId="s"
              stroke={cc.buffalo}
              strokeWidth={2}
              dot={{ r: 3 }}
              fill="url(#tr-buf)"
            />
            <Area
              type="monotone"
              dataKey="Cow"
              name="Cow"
              stackId="s"
              stroke={cc.cow}
              strokeWidth={2}
              dot={{ r: 3 }}
              fill="url(#tr-cow)"
            />
            <Area
              type="monotone"
              dataKey="Mix"
              name="Mix"
              stackId="s"
              stroke={cc.mix}
              strokeWidth={2}
              dot={{ r: 3 }}
              fill="url(#tr-mix)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs font-semibold text-mute">
        {(
          [
            ["Buffalo", cc.buffalo],
            ["Cow", cc.cow],
            ["Mix", cc.mix],
          ] as const
        ).map(([n, c]) => (
          <li key={n} className="flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ background: c }}
              aria-hidden
            />
            {n}
          </li>
        ))}
      </ul>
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

  return (
    <Panel
      title="Milk mix"
      subtitle={`Share of litres, ${period}`}
      className="h-full"
    >
      <div
        className="relative mx-auto h-[190px] w-full max-w-[230px]"
        role="img"
        aria-label="Donut chart of milk type share"
      >
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius="66%"
              outerRadius="94%"
              paddingAngle={3}
              cornerRadius={6}
              stroke="none"
            >
              {data.map((d) => (
                <Cell key={d.kind} fill={colors[d.kind]} />
              ))}
            </Pie>
            <Tooltip content={<ChartTip format={(v) => `${nf(v)} L`} />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="tnum font-display text-xl font-bold leading-none">
              {nf(total)}
            </p>
            <p className="mt-1 text-xs text-mute">litres</p>
          </div>
        </div>
      </div>
      <ul className="mt-4 space-y-2.5">
        {kinds.map((k) => {
          const share = total ? (mix[k] / total) * 100 : 0;
          return (
            <li key={k} className="flex items-center gap-3 text-sm">
              <span
                className={cn("h-2.5 w-2.5 shrink-0 rounded-full", KIND_BG[k])}
                aria-hidden
              />
              <span className="font-semibold">{KIND_LABEL[k]}</span>
              <span className="tnum ml-auto text-mute">{nf(mix[k])} L</span>
              <span className="tnum w-12 text-right font-semibold">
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
  return (
    <Panel
      title="Fat and SNF"
      subtitle={`Weighted average, ${period}`}
      className="h-full"
    >
      <div
        className="h-[240px]"
        role="img"
        aria-label="Line chart of average fat and SNF"
      >
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={data}
            margin={{ top: 8, right: 4, left: -14, bottom: 0 }}
          >
            <CartesianGrid stroke={cc.grid} vertical={false} />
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
              tick={{ fill: cc.tick, fontSize: 11 }}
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
              tick={{ fill: cc.tick, fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              width={40}
              tickFormatter={(v: number) => nf(v, 1)}
            />
            <Tooltip
              content={<ChartTip format={(v) => `${nf(v, 2)}%`} />}
              cursor={{ stroke: cc.grid }}
            />
            <Line
              yAxisId="fat"
              type="monotone"
              dataKey="Fat"
              name="Fat"
              stroke={cc.cow}
              strokeWidth={2.5}
              dot={data.length <= 1 ? { r: 3 } : false}
              activeDot={{ r: 4 }}
            />
            <Line
              yAxisId="snf"
              type="monotone"
              dataKey="SNF"
              name="SNF"
              stroke={cc.buffalo}
              strokeWidth={2.5}
              dot={data.length <= 1 ? { r: 3 } : false}
              activeDot={{ r: 4 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <ul className="mt-3 flex gap-5 text-xs font-semibold text-mute">
        <li className="flex items-center gap-1.5">
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{ background: cc.cow }}
            aria-hidden
          />
          Fat (left axis)
        </li>
        <li className="flex items-center gap-1.5">
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{ background: cc.buffalo }}
            aria-hidden
          />
          SNF (right axis)
        </li>
      </ul>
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
  return (
    <Panel
      title="Morning and evening"
      subtitle={`Litres per shift, ${period.split(",")[0]}`}
      className="h-full"
    >
      <div
        className="h-[240px]"
        role="img"
        aria-label="Bar chart of morning and evening litres"
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 8, right: 4, left: -14, bottom: 0 }}
            barGap={3}
          >
            <CartesianGrid stroke={cc.grid} vertical={false} />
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
              cursor={{ fill: cc.grid }}
            />
            <Bar
              dataKey="Morning"
              name="Morning"
              fill={cc.brand}
              radius={[6, 6, 0, 0]}
              maxBarSize={18}
            />
            <Bar
              dataKey="Evening"
              name="Evening"
              fill={cc.cow}
              radius={[6, 6, 0, 0]}
              maxBarSize={18}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ul className="mt-3 flex gap-5 text-xs font-semibold text-mute">
        <li className="flex items-center gap-1.5">
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{ background: cc.brand }}
            aria-hidden
          />
          Morning
        </li>
        <li className="flex items-center gap-1.5">
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{ background: cc.cow }}
            aria-hidden
          />
          Evening
        </li>
      </ul>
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
                      {nf(r.litres, 1)}<span className="ml-0.5 text-xs font-semibold text-mute">L</span>
                    </p>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-soft">
                      <span className="block h-full rounded-full bg-gradient-to-r from-brand to-glow" style={{ width: `${(r.litres / peak) * 100}%` }} />
                    </span>
                    <span className="tnum rounded-md bg-warn/15 px-1.5 py-0.5 text-[11px] font-bold text-warn">Fat {nf(r.fat, 1)}</span>
                    <span className="tnum rounded-md bg-buffalo/15 px-1.5 py-0.5 text-[11px] font-bold text-buffalo">SNF {nf(r.snf, 1)}</span>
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
        <p className="tnum font-display text-2xl font-extrabold leading-none">{nf(r.litres)}<span className="ml-1 text-xs font-semibold text-mute">L</span></p>
        <p className="tnum text-[11px] text-mute">{nf(r.share, 1)}% of total</p>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-soft">
        <div className="h-full rounded-full bg-gradient-to-r from-brand to-glow" style={{ width: `${(r.litres / max) * 100}%` }} />
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
        {[["Farmers", nf(r.farmers)], ["Fat", nf(r.fat, 1)], ["SNF", nf(r.snf, 1)]].map(([k, v]) => (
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
  const [view, setView] = useState<"cards" | "table">("cards");
  const pager = usePagination(rows, view === "cards" ? 12 : CENTRE_PAGE_SIZE);
  return (
    <Panel
      title="Centres"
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
                      <span className="tnum w-20 text-right font-semibold">{nf(r.litres)}</span>
                    </div>
                    <p className="tnum mt-0.5 text-right text-[11px] text-mute">{nf(r.share, 1)}% of total</p>
                  </td>
                  <td className="tnum px-2 py-3 text-right">{nf(r.farmers)}</td>
                  <td className="tnum px-2 py-3 text-right">{nf(r.fat, 1)}</td>
                  <td className="tnum px-2 py-3 text-right">{nf(r.snf, 1)}</td>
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
                  <p className="tnum text-xs font-bold text-brand">{nf(r.litres)} L</p>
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
                    <p className="tnum shrink-0 text-sm font-semibold">{nf(r.litres)} L</p>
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