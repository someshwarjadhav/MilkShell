import { dpuGet, dpuSaveAttempts, type SaveAttempt } from "../http/dpu";
import { DPU } from "../http/dpuEndpoints";
import { clearRequestMemo } from "../http/client";
import { decryptXorPayload, encryptXorPayload } from "../../lib/portal/crypto";
import { payloadLayouts, replyMessage } from "../http/dpuHelpers";
import { ApiError } from "../http/errors";
import { isObj, norm, pickLike, type Obj } from "../utils/loose";
import { getSession } from "../session";
import { GLOBALS } from "../../lib/portal/global";

export const HEAD_PATH = DPU.getBillHead;
export const LIST_PATH = DPU.billDeductionDetailsMA;
export const SAVE_PATH = DPU.addBillDeduction;

export interface DeductionType {
  /** RefCode - sent as `reftype` when loading and as `DeductionType` when saving */
  code: string;
  /** HeadName - what the dropdown shows */
  name: string;
}

export interface DeductionRow {
  farmerId: string;
  farmerName: string;
  /** BillAmount: the farmer's bill for the chosen dates (never changes on this screen) */
  billAmount: number;
  /** Deduction: the amount already set for this farmer when the list was loaded */
  deduction: number;
  /** Remaining: what is still left to recover after that deduction */
  remaining: number;
  /** OrgDedAmt = remaining + deduction: the most that can be deducted from this farmer */
  original: number;
}

/* ------------------------------------------------------------------ the calculation (same rules as the old portal) */

export const money = (v: number): number =>
  Math.round((v + Number.EPSILON) * 100) / 100;
export const two = (v: number): string => money(v).toFixed(2);

export const toNum = (v: unknown): number => {
  const x = parseFloat(String(v ?? "").replace(/,/g, ""));
  return Number.isFinite(x) ? x : 0;
};

export interface RowCalc {
  /** what the farmer gets: bill amount - deduction */
  payable: number;
  /** what is still left to recover: original - deduction */
  remaining: number;
  /** null when the typed deduction is allowed, otherwise the reason it is not */
  error: string | null;
}

/**
 * `allowOverRemaining` is the "Is 0" tick on the screen: both the remaining-amount check and the bill-amount check are skipped,
 * so a deduction can be taken even when Rem Ded Amount is 0 or when it is more than the bill amount. Payable is reduced by the
 * typed amount (it can go minus). Like the old SmartX, Rem Ded Amount is then 0 on the screen and is sent as 0 in the save.
 * Only the "cannot be negative" check always stays.
 */
export function calcRow(
  row: DeductionRow,
  deduction: number,
  allowOverRemaining = false,
): RowCalc {
  const d = money(deduction);
  if (!(d >= 0))
    return {
      payable: money(row.billAmount),
      remaining: money(row.original),
      error: "Deduction cannot be negative.",
    };
  if (!allowOverRemaining && d > money(row.original))
    return {
      payable: money(row.billAmount),
      remaining: money(row.original),
      error: `Deduction is more than the remaining amount (${two(row.original)}).`,
    };
  if (!allowOverRemaining && d > money(row.billAmount))
    return {
      payable: money(row.billAmount),
      remaining: money(row.original),
      error: `Deduction is more than the bill amount (${two(row.billAmount)}).`,
    };
  return {
    payable: money(row.billAmount - d),
    remaining: allowOverRemaining ? 0 : money(row.original - d),
    error: null,
  };
}

/* ------------------------------------------------------------------ reading replies */

const CONTROL = /[\u0000-\u001F\u007F-\u009F]/g;
const WRAP_KEYS = [
  "message",
  "data",
  "result",
  "response",
  "table",
  "rows",
  "list",
];


function listOf(reply: unknown): Obj[] {
  let v = reply;
  for (let i = 0; i < 5; i++) {
    if (typeof v === "string") {
      const t = v.trim();
      if (!t) return [];
      if (/^[[{]/.test(t)) {
        try {
          v = JSON.parse(t.replace(CONTROL, ""));
          continue;
        } catch {
          return [];
        }
      }
      try {
        const opened = decryptXorPayload(t);
        if (typeof opened === "string") {
          const clean = opened.replace(CONTROL, "").trim();
          if (!/^[[{]/.test(clean)) return [];
          v = JSON.parse(clean);
        } else v = opened;
        continue;
      } catch {
        return []; // plain text such as "No Record Found"
      }
    }
    if (Array.isArray(v)) return v.filter(isObj);
    if (!isObj(v)) return [];
    const obj: Obj = v;
    const keys = Object.keys(obj).filter((k) => WRAP_KEYS.includes(norm(k)));
    // a list / object wins over a text; a text is used only when it looks like JSON or encrypted data (not "Data fetched")
    const key =
      keys.find((k) => typeof obj[k] === "object" && obj[k] !== null) ??
      keys.find((k) => {
        const s = obj[k];
        return (
          typeof s === "string" &&
          (/^\s*[[{]/.test(s) ||
            /^[A-Za-z0-9+/_=-]{16,}$/.test(s.replace(/\s+/g, "")))
        );
      });
    if (!key) return [];
    v = obj[key];
  }
  return [];
}

/** A { Success:false } reply that is not just "no record" becomes an error. */
function failure(reply: unknown): string | null {
  if (!isObj(reply)) return null;
  const ok = reply.Success ?? reply.success ?? reply.status ?? reply.Status;
  if (ok !== false) return null;
  const m = replyMessage(reply);
  return /no\s*(record|data)/i.test(m)
    ? null
    : m || "The server did not return any data.";
}

const text = (v: unknown): string =>
  v === null || v === undefined ? "" : String(v).trim();

function field(r: Obj, names: string[]): unknown {
  const wanted = names.map(norm);
  for (const k of Object.keys(r)) if (wanted.includes(norm(k))) return r[k];
  return undefined;
}

/** Tries the next query layout only when the server refused the previous one (400 / 404 / 415 / 422). */
async function readWith(path: string, queries: string[]): Promise<unknown> {
  let last: unknown;
  for (let i = 0; i < queries.length; i++) {
    try {
      return await dpuGet(`${path}?${queries[i]}`, 0);
    } catch (e) {
      last = e;
      const refused =
        e instanceof ApiError && /error (400|404|415|422)\b/i.test(e.message);
      if (!refused) throw e;
    }
  }
  throw last;
}

/* ------------------------------------------------------------------ deduction types */

// The old portal's Deduction Entry asks getbillhead with the fixed station 7010101 (see the rar), not with the VLC:
// the bill heads (Advance, Cattle Feed ...) are kept per union / plant station, so the VLC id alone can answer "nothing".
// Last resort only.
const FALLBACK_HEAD_STATION = "7010101";

function parseTypes(reply: unknown): DeductionType[] {
  const seen = new Set<string>();
  const out: DeductionType[] = [];
  for (const r of listOf(reply)) {
    const code =
      text(
        field(r, [
          "refcode",
          "headid",
          "billheadid",
          "headcode",
          "refid",
          "id",
          "code",
        ]),
      ) || pickLike(r, ["refcode", "headid", "headcode"]);
    const name =
      text(
        field(r, [
          "headname",
          "billheadname",
          "refname",
          "name",
          "description",
        ]),
      ) || pickLike(r, ["headname", "name"]);
    if (!code || seen.has(code)) continue;
    seen.add(code);
    out.push({ code, name: name || code });
  }
  return out;
}

let headStationThatWorked = { scope: "", id: "" };

export async function getDeductionTypes(
  vlcid: string,
): Promise<DeductionType[]> {
  const s = getSession();
  const scope = String(s?.scope ?? "");
  const ids = [
    headStationThatWorked.scope === scope ? headStationThatWorked.id : "",
    vlcid,
    s?.stationId,
    GLOBALS.stationid,
    s?.mccLoginId,
    s?.mccId,
    FALLBACK_HEAD_STATION,
  ]
    .map((x) => String(x ?? "").trim())
    .filter((x, i, all) => x && !x.includes(",") && all.indexOf(x) === i);
  let last: unknown;
  let answered = false;
  for (const id of ids) {
    try {
      const reply = await readWith(HEAD_PATH, [
        `stationid=${encodeURIComponent(id)}`,
        `id=${encodeURIComponent(id)}`,
      ]);
      answered = true;
      const bad = failure(reply);
      if (bad) throw new ApiError(bad, "server");
      const out = parseTypes(reply);
      if (out.length) {
        headStationThatWorked = { scope, id };
        return out;
      }
    } catch (e) {
      if (e instanceof ApiError && e.kind === "auth") throw e;
      last = e;
    }
  }
  if (!answered && last) throw last; // every try failed: show the real reason
  return [];
}

export interface ListQuery {
  vlcid: string;
  reftype: string;
  from: string;
  to: string;
}

export async function getDeductions(q: ListQuery): Promise<DeductionRow[]> {
  const base =
    `reftype=${encodeURIComponent(q.reftype)}` +
    `&fromdate=${encodeURIComponent(q.from)}` +
    `&todate=${encodeURIComponent(q.to)}` +
    `&stationid=${encodeURIComponent(q.vlcid)}`;
  const reply = await readWith(LIST_PATH, [base, `id=0&${base}`]);
  const bad = failure(reply);
  if (bad) throw new ApiError(bad, "server");

  const rows: DeductionRow[] = [];
  for (const r of listOf(reply)) {
    const farmerId = text(field(r, ["farmerid", "farmercode", "codeno"]));
    if (!farmerId) continue;
    const billAmount = toNum(field(r, ["billamount"]));
    const deduction = toNum(field(r, ["deduction", "deductionamount"]));
    // old portal: a negative "Remaining" is shown as 0; OrgDedAmt = Remaining + Deduction
    const remaining = Math.max(
      0,
      toNum(field(r, ["remaining", "remainingamount"])),
    );
    rows.push({
      farmerId,
      farmerName: text(field(r, ["farmername", "name"])),
      billAmount,
      deduction,
      remaining,
      original: money(remaining + deduction),
    });
  }
  // old portal: farmers whose bill amount is 0 are not listed
  const shown = rows.filter((r) => r.billAmount > 0);
  return shown;
}

export interface SaveInput {
  vlcid: string;
  reftype: string;
  from: string;
  to: string;
  /** every listed farmer with the deduction typed for him */
  rows: Array<{ row: DeductionRow; deduction: number }>;

  allowOverRemaining?: boolean;
}

export function saveLayouts(
  s: SaveInput,
  path: string = SAVE_PATH,
): SaveAttempt[] {
  const isZeroFlag = s.allowOverRemaining ? 1 : 0;
  const details = (numeric: boolean) =>
    s.rows.map(({ row, deduction }) => {
      const calc = calcRow(row, deduction, s.allowOverRemaining);
      return {
        Farmerid: numeric ? toNum(row.farmerId) : row.farmerId,
        FarmerName: row.farmerName,
        deductionamount: numeric ? money(deduction) : String(money(deduction)),
        
        remainingamount: numeric
          ? calc.remaining
          : s.allowOverRemaining
            ? "0"
            : two(calc.remaining),
        billamount: numeric ? money(row.billAmount) : two(row.billAmount),
        
        iszero: numeric ? isZeroFlag : String(isZeroFlag),
      };
    });

  const dedType = Number.isFinite(Number(s.reftype))
    ? Number(s.reftype)
    : s.reftype;
  const portal = {
    StationId: s.vlcid,
    DeductionType: dedType,
    FromDate: s.from,
    ToDate: s.to,
    Details: details(false),
  };
  const numeric = { ...portal, Details: details(true) };
  const attempts = payloadLayouts(path, portal);
  attempts.splice(1, 0, {
    label: "xor-numeric",
    path,
    body: { Payload: encryptXorPayload(numeric) },
  });

  const dmy = (iso: string): string => {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
    return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
  };
  const station = getSession()?.stationByVlcc?.[s.vlcid];
  const variants: Array<[string, Obj]> = [
    ["xor-dmy", { ...portal, FromDate: dmy(s.from), ToDate: dmy(s.to) }],
    [
      "xor-dmy-numeric",
      { ...numeric, FromDate: dmy(s.from), ToDate: dmy(s.to) },
    ],
  ];
  if (station && station !== s.vlcid) {
    variants.push(
      ["xor-station", { ...portal, StationId: station }],
      [
        "xor-station-dmy",
        {
          ...portal,
          StationId: station,
          FromDate: dmy(s.from),
          ToDate: dmy(s.to),
        },
      ],
    );
  }
  for (const [label, obj] of variants)
    attempts.push({ label, path, body: { Payload: encryptXorPayload(obj) } });

  attempts.push({
    label: "xor-array",
    path,
    body: { Payload: encryptXorPayload([portal]) },
  });
  return attempts;
}

export async function saveDeductions(s: SaveInput): Promise<string> {
  const bad = s.rows.find(
    ({ row, deduction }) =>
      calcRow(row, deduction, s.allowOverRemaining).error,
  );
  if (bad)
    throw new ApiError(
      `Farmer ${bad.row.farmerId}: ${calcRow(bad.row, bad.deduction, s.allowOverRemaining).error}`,
      "config",
    );
  if (!s.rows.length) throw new ApiError("There is nothing to save.", "config");
  const message = await dpuSaveAttempts(
    "deductionEntry",
    saveLayouts(s),
    "POST",
    /no\s*vlcc|error\s*in\s*data/i,
  );
  clearRequestMemo();
  return message || "Record saved";
}