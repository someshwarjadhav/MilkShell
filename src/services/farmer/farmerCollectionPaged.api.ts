import { gatewayText, parseGatewayText } from "../http/client";
import { dpuUrl, openDpuReply } from "../http/dpu";
import { DPU } from "../http/dpuEndpoints";
import type { RawFarmerRow } from "../types/raw";
import { apiDate } from "../utils/date";
import { nk, rowsOfReply, toRawFarmer } from "./farmer.api";

export interface PagedParams {
  from: string;
  to: string;
  shift: string;
  milk: string;
  mccId: string;
  stationIds: string[];
}

export interface FarmerSummary {
  litres: number;
  fat: number;
  snf: number;
  farmers: number;
}

export interface PageResult {
  rows: RawFarmerRow[];
  total: number | null;
}

const PAGE_TIMEOUT_MS = 120_000;

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const bodyOf = (p: PagedParams, extra: Record<string, unknown> = {}) => ({
  FromDate: apiDate(p.from),
  ToDate: apiDate(p.to),
  Shift: p.shift,
  MilkType: p.milk,
  MccId: p.mccId,
  Id: "Z",
  StationId: p.stationIds.join(","),
  ...extra,
});

async function post(
  path: string,
  body: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<{ reply: unknown; envelope: unknown }> {
  const text = await gatewayText(
    dpuUrl(path),
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
    1,
    true,
    { ...(signal ? { signal } : {}), timeoutMs: PAGE_TIMEOUT_MS },
  );
  const envelope = parseGatewayText(text);
  return { reply: openDpuReply(envelope), envelope };
}

const num = (v: unknown): number | null => {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v.replace(/,/g, ""));
    return Number.isFinite(n) ? n : null;
  }
  return null;
};

function findNum(v: unknown, names: string[], depth = 0): number | null {
  if (depth > 3) return null;
  if (typeof v === "string") {
    const t = v.trim();
    if (t.startsWith("{") || t.startsWith("[")) {
      try {
        return findNum(JSON.parse(t), names, depth + 1);
      } catch {
        return null;
      }
    }
    return null;
  }
  if (Array.isArray(v))
    return v.length ? findNum(v[0], names, depth + 1) : null;
  if (!isObj(v)) return null;
  for (const k of Object.keys(v)) {
    if (names.includes(nk(k))) {
      const n = num(v[k]);
      if (n !== null) return n;
    }
  }
  for (const k of Object.keys(v)) {
    const got = findNum(v[k], names, depth + 1);
    if (got !== null) return got;
  }
  return null;
}

const TOTAL_NAMES = [
  "totalrecords",
  "totalrecord",
  "totalcount",
  "totalrows",
  "recordcount",
  "recordscount",
  "rowcount",
];

export async function fetchFarmerCollectionPage(
  p: PagedParams,
  page: number,
  size: number,
  signal?: AbortSignal,
): Promise<PageResult> {
  const { reply, envelope } = await post(
    DPU.farmerCollection,
    bodyOf(p, { PageNumber: page, PageSize: size }),
    signal,
  );
  const only = p.stationIds.length === 1 ? (p.stationIds[0] ?? "") : "";
  const milk = p.milk === "Z" ? "" : p.milk;
  const rows = rowsOfReply(reply).map((r) =>
    toRawFarmer(r, only, milk, p.shift),
  );
  return {
    rows,
    total: findNum(reply, TOTAL_NAMES) ?? findNum(envelope, TOTAL_NAMES),
  };
}

export async function fetchAllFarmerCollectionRows(
  p: PagedParams,
  onProgress?: (done: number, total: number) => void,
  signal?: AbortSignal,
  size = 5000,
  workers = 3,
): Promise<RawFarmerRow[]> {
  const first = await fetchFarmerCollectionPage(p, 1, size, signal);
  // the server sent everything in one go (no paging yet)
  if (first.total === null || first.rows.length >= first.total)
    return first.rows;
  const pages = Math.ceil(first.total / size);
  const out: RawFarmerRow[][] = [first.rows];
  onProgress?.(1, pages);
  let next = 2;
  let done = 1;
  const worker = async () => {
    while (next <= pages) {
      const n = next++;
      const got = await fetchFarmerCollectionPage(p, n, size, signal);
      out[n - 1] = got.rows;
      done += 1;
      onProgress?.(done, pages);
    }
  };
  await Promise.all(Array.from({ length: workers }, () => worker()));
  return out.flat();
}
