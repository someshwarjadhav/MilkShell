import { ApiError, EmptyReplyError } from "../http/errors";
import { dpuWrite } from "../http/dpu";
import { DPU } from "../http/dpuEndpoints";
import { authHeaders, plantId, send, userId } from "../http/sealedPost";
import { encryptPayload, encryptXorPayload } from "../../lib/portal/crypto";
import { pick, rowsFrom } from "../utils/loose";
import type { DispatchType, EntryType, Party } from "../../data/dispatch";

/* Tanker Dispatch page: MilkPurchaseParties (party list for the combo) and AddTankerDispatch (save). */

const partyOf = (r: Record<string, unknown>): Party => ({
  id: pick(r, ["partyid", "id", "party_id"]),
  name: pick(r, ["partyname", "name", "party"]),
  mobile: pick(r, ["mobileno", "mobile", "phone"]),
  email: pick(r, ["email", "emailid"]),
  address: pick(r, ["address", "city"]),
});

/**
 * MilkPurchaseParties (list of the login's plant, only for the Party combo of this page).
 * POST /Login/MilkPurchaseParties needs a body (the plant id is the condition). The way the body is
 * sealed is not known yet, so a few styles are tried in turn (a read, so trying again is harmless)
 * and the one that works is remembered.
 */
const STYLES: Array<{ name: string; body: (v: unknown) => unknown }> = [
  { name: "aes", body: (v) => ({ Payload: encryptPayload(v) }) },
  { name: "xor", body: (v) => ({ Payload: encryptXorPayload(v) }) },
  { name: "plain", body: (v) => v },
];
let working = "";

/**
 * Sealed read (POST with a body). Used for the party list and for the Milk Reconciliation Report.
 * A few body styles are tried in turn (a read, so trying again is harmless); the one that works is remembered.
 */
export async function readSealed(
  path: string,
  payload: Record<string, unknown>,
  what: string,
): Promise<unknown> {
  const ordered = [
    ...STYLES.filter((s) => s.name === working),
    ...STYLES.filter((s) => s.name !== working),
  ];
  const said: string[] = [];
  for (const style of ordered) {
    try {
      const reply = await dpuWrite(
        path,
        {
          method: "POST",
          headers: authHeaders(),
          body: JSON.stringify(style.body(payload)),
        },
        1,
      );
      working = style.name;
      return reply;
    } catch (e) {
      if (e instanceof EmptyReplyError) {
        working = style.name;
        return null;
      }
      said.push(
        `${style.name}: ${(e instanceof Error ? e.message : String(e)).replace(/\s+/g, " ").slice(0, 70)}`,
      );
    }
  }
  throw new ApiError(`${what} failed. ${said.join(" | ")}`, "server");
}

/** MilkPurchaseParties: list of the login's plant (party combo of Dispatch + grid of Milk Purchase Party). */
export async function loadMilkPurchaseParties(): Promise<Party[]> {
  const reply = await readSealed(
    DPU.milkPurchaseParties,
    { PlantId: plantId() },
    "Party list",
  );
  return rowsFrom(reply)
    .map(partyOf)
    .filter((p) => p.name)
    .sort((a, b) => a.name.localeCompare(b.name));
}

export interface DispatchInput {
  /** D = Dispatch, A = Acknowledgement. Saving the same party / date / shift / milk again replaces the old record (done by the server). */
  entryType: EntryType;
  partyId: string;
  date: string; // yyyy-mm-dd
  shift: "M" | "E";
  milk: "C" | "B" | "M";
  type: DispatchType;
  canQty: number;
  fat: number;
  snf: number;
  clr: number;
  /** price per liter; Amount = liter x rate (calculated by the page) */
  rate: number;
  amount: number;
}

const round2 = (n: number): number => Math.round(n * 100) / 100;

/** POST AddTankerDispatch */
export async function addTankerDispatch(d: DispatchInput): Promise<string> {
  const body = {
    PlantId: plantId(),
    PartyId: Number(d.partyId),
    DispatchDate: d.date,
    Shift: d.shift,
    MilkType: d.milk,
    DispatchType: d.type,
    EntryType: d.entryType,
    CanQty: round2(d.canQty),
    Fat: round2(d.fat),
    Snf: round2(d.snf),
    Clr: round2(d.clr),
    Rate: round2(d.rate),
    Amount: round2(d.amount),
    CreatedBy: userId(),
  };
  // Dev only: the real body is encrypted on the wire, so show it here to check EntryType / Rate / Amount.
  if (import.meta.env.DEV) console.info("[AddTankerDispatch] body sent:", body);
  const { message } = await send(
    DPU.addTankerDispatch,
    body,
    d.entryType === "A" ? "Acknowledgement save" : "Dispatch save",
  );
  const base =
    message || (d.entryType === "A" ? "Acknowledgement saved" : "Dispatch saved");
  return `${base} (EntryType: ${d.entryType})`;
}
