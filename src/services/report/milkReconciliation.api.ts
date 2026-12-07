import { plantId } from "../http/sealedPost";
import { readSealed } from "../transaction/tankerDispatch.api";
import { norm, pick, rowsFrom } from "../utils/loose";
import type { EntryType } from "../../data/dispatch";

/* Milk Reconciliation: every Dispatch (D) and Acknowledgement (A) record of the plant for a date range. */

export interface ReconRecord {
  entry: EntryType;
  date: string; // yyyy-mm-dd
  shift: "Morning" | "Evening";
  milk: "cow" | "buffalo" | "mix";
  partyId: string;
  party: string;
  qty: number; // liters
  fat: number;
  snf: number;
  rate: number;
  amount: number;
}

/** API given by the backend team: POST /Login/MilkReconciliation (same host / sealed body as MilkPurchaseParties). */
const MILK_RECONCILIATION_PATH = "/Login/MilkReconciliation";

const toNum = (s: string): number => {
  const n = parseFloat(s.replace(/,/g, ""));
  return Number.isFinite(n) ? n : 0;
};

/** dd-MM-yyyy / dd/MM/yyyy / yyyy-MM-ddTHH:mm:ss / yyyy-MM-dd -> yyyy-MM-dd */
const isoDate = (raw: string): string => {
  const t = raw.trim().slice(0, 10);
  const dmy = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(t);
  if (dmy) return `${dmy[3]}-${dmy[2]!.padStart(2, "0")}-${dmy[1]!.padStart(2, "0")}`;
  const ymd = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/.exec(t);
  if (ymd) return `${ymd[1]}-${ymd[2]!.padStart(2, "0")}-${ymd[3]!.padStart(2, "0")}`;
  return t;
};

const entryOf = (v: string): EntryType | null => {
  const t = norm(v);
  if (t === "d" || t.startsWith("disp")) return "D";
  if (t === "a" || t.startsWith("ack")) return "A";
  return null;
};

const shiftOf = (v: string): ReconRecord["shift"] =>
  /^(e|ev)/i.test(v.trim()) ? "Evening" : "Morning";

const milkOf = (v: string): ReconRecord["milk"] => {
  const t = v.trim().toLowerCase();
  if (t.startsWith("b")) return "buffalo";
  if (t.startsWith("m")) return "mix";
  return "cow";
};

/** Shift / MilkType codes of the API: Z = both / all. */
export type ReconShiftCode = "M" | "E" | "Z";
export type ReconMilkCode = "C" | "B" | "M" | "Z";

/**
 * POST (sealed, same as the party list) /Login/MilkReconciliation.
 * { PlantId, FromDate: "yyyy-MM-dd", ToDate: "yyyy-MM-dd", PartyIds: "101,102,103", Shift: "M|E|Z", MilkType: "C|B|M|Z" }
 * The API can return either EntryType rows or one row containing Dispatch* and Ack* values.
 */
export async function loadReconciliation(opts: {
  from: string;
  to: string;
  /** ids of the parties to report on (all the parties when "All Parties" is picked) */
  partyIds: string[];
  shift: ReconShiftCode;
  milk: ReconMilkCode;
}): Promise<ReconRecord[]> {
  const payload: Record<string, unknown> = {
    PlantId: plantId(),
    FromDate: opts.from,
    ToDate: opts.to,
    PartyIds: opts.partyIds.join(","),
    Shift: opts.shift,
    MilkType: opts.milk,
  };
  const wanted = new Set(opts.partyIds);
  const reply = await readSealed(
    MILK_RECONCILIATION_PATH,
    payload,
    "Milk Reconciliation",
  );
  const out: ReconRecord[] = [];
  const found = rowsFrom(reply);
  // Diagnostic: show what the server really sent when no row could be read from it.
  const sample = (v: unknown): string => {
    try {
      return (typeof v === "string" ? v : JSON.stringify(v)).slice(0, 350);
    } catch {
      return String(v).slice(0, 350);
    }
  };
  if (found.length === 0 && reply != null && sample(reply).length > 30) {
    throw new Error(`Reply had no rows. Server sent: ${sample(reply)}`);
  }
  for (const r of found) {
    const partyId = pick(r, ["partyid", "party_id"]);
    if (wanted.size && partyId && !wanted.has(partyId)) continue;
    const date = isoDate(pick(r, ["dispatchdate", "date", "trdate", "entrydate"]));
    const shift = shiftOf(pick(r, ["shift"]));
    const milk = milkOf(pick(r, ["milktype", "milk"]));
    const party = pick(r, ["partyname", "party", "name"]);
    const addRecord = (
      entry: EntryType,
      qtyValue: string,
      fatValue: string,
      snfValue: string,
      rateValue: string,
      amountValue: string,
    ) => {
      const qty = toNum(qtyValue);
      const rate = toNum(rateValue);
      const amount = toNum(amountValue);
      out.push({
        entry,
        date,
        shift,
        milk,
        partyId,
        party,
        qty,
        fat: toNum(fatValue),
        snf: toNum(snfValue),
        rate,
        amount: amount || Math.round(qty * rate * 100) / 100,
      });
    };

    const dispatchQty = pick(r, ["dispatchcanqty", "dispatchqty"]);
    const ackQty = pick(r, ["ackcanqty", "ackqty"]);
    if (dispatchQty !== "" || ackQty !== "") {
      if (dispatchQty !== "") {
        addRecord(
          "D",
          dispatchQty,
          pick(r, ["dispatchfat"]),
          pick(r, ["dispatchsnf"]),
          pick(r, ["dispatchrate"]),
          pick(r, ["dispatchamount"]),
        );
      }
      if (ackQty !== "" && toNum(ackQty) > 0) {
        addRecord(
          "A",
          ackQty,
          pick(r, ["ackfat"]),
          pick(r, ["acksnf"]),
          pick(r, ["ackrate"]),
          pick(r, ["ackamount"]),
        );
      }
      continue;
    }

    const entry = entryOf(pick(r, ["entrytype", "entry", "type"]));
    if (!entry) continue;
    addRecord(
      entry,
      pick(r, ["liter", "litre", "qty", "canqty"]),
      pick(r, ["fat"]),
      pick(r, ["snf"]),
      pick(r, ["rate"]),
      pick(r, ["amount", "amt"]),
    );
  }
  if (found.length > 0 && out.length === 0) {
    throw new Error(
      `Reply has ${found.length} row(s) but none has EntryType D / A. Columns: ${Object.keys(found[0]!).join(", ")}. First row: ${sample(found[0])}`,
    );
  }
  return out;
}
