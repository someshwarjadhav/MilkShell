import {
  clearRequestMemo,
  gatewayText,
  listOf,
  parseGatewayText,
} from "../http/client";
import { openDpuReply } from "../http/dpu";
import { DPU_HOST } from "../http/dpuEndpoints";
import { environment } from "../config";
import { getSession } from "../session";
import { ApiError, EmptyReplyError } from "../http/errors";
import {
  isObj,
  norm,
  pick,
  pickValue,
  rowsFrom,
  type Obj,
} from "../utils/loose";

const BASE = `${DPU_HOST}/api/Login`;

// List  : POST https://dpu.shivinfotech.co.in/api/Login/FarmerMaster  (DPU, with token)
const LIST_URL = `${BASE}/FarmerMaster`;
// Update: GET  <staticIP (STIPL / stipldrive)>/home/UpdateFarmerBuff?villageid=&farmerids=1,2,3
// This is the ONLY call that goes to STIPL (same call the old Angular service made, no token).
const UPDATE_URLS = [`${environment.staticIP}/home/UpdateFarmerBuff`];
let workingUpdateUrl: string | null = null;

const authHeaders = (): Record<string, string> => {
  const token = getSession()?.token;
  return token ? { Authorization: `Bearer ${token}` } : {};
};

const q = encodeURIComponent;

export const SYNC_FIELDS = {
  farmerId: ["farmerid", "farmer", "farmercode", "memberid", "id"],
  farmerName: ["farmername", "name", "membername"],

  // The FarmerMaster list sends the Sync/Async value in the "farmerbuff" column (1 = ticked).
  // Generic names such as "flag", "isselected", "checked" are NOT here on purpose.
  sync: [
    "farmerbuff",
    "buff",
    "bufflag",
    "isbuff",
    "syncflag",
    "syncstatus",
    "sync",
    "isync",
    "issync",
    "dpusync",
    "dpustatus",
    "syncasync",
  ],
};

export interface SyncMember {
  id: string;
  name: string;

  synced: boolean;

  // true only when the list reply has a real Sync/Async column
  flagKnown: boolean;
}

const isOn = (v: unknown): boolean => {
  if (typeof v === "boolean") return v;
  if (typeof v === "number") return v !== 0;
  if (typeof v !== "string") return false;
  return /^(1|true|y|yes|s|sync|synced|checked|active)$/i.test(v.trim());
};

// A column whose name clearly says sync, or farmer-buff (never "buffalo", never the verify flag)
const looksLikeSyncKey = (k: string): boolean => {
  const n = norm(k);
  if (/verif/.test(n)) return false;
  return /sync/.test(n) || /^(farmer)?buff(flag|status)?$/.test(n);
};

function readSync(raw: Obj): { on: boolean; known: boolean } {
  const direct = pickValue(raw, SYNC_FIELDS.sync);
  if (direct !== undefined && direct !== null && direct !== "")
    return { on: isOn(direct), known: true };

  const likeKey = Object.keys(raw).find(looksLikeSyncKey);
  if (likeKey) {
    const v = raw[likeKey];
    if (v !== undefined && v !== null && v !== "")
      return { on: isOn(v), known: true };
  }

  // No Sync column in the reply -> unknown (the screen keeps the user's ticks, nothing is guessed)
  return { on: false, known: false };
}

function toList(json: unknown): Obj[] {
  if (isObj(json)) {
    const ok = json.Success ?? json.success;
    if (ok === false) {
      const message = String(json.Message ?? json.message ?? "").trim();
      if (!message || /no\s*(record|data|farmer)/i.test(message)) return [];
      throw new ApiError(message, "server");
    }
  }
  try {
    return listOf<Obj>(json).filter(isObj);
  } catch {
    return rowsFrom(json);
  }
}

// What the user saved from this screen, per centre, remembered on this browser.
//  ticks : farmer ids that were ticked when Submit was pressed
//  base  : the ticked ids the server list showed at that moment (before the update)
// UpdateFarmerBuff (STIPL) and the FarmerMaster list (DPU) are different servers, so the list can
// still show the OLD values after a successful update. While the list still looks exactly like it
// did before the update (stale) the saved ticks are shown; as soon as the server list changes by
// itself (someone else changed it, or the backend syncs), the server values win again.
const TICKS_STORE = "smartx:dpuSyncTicks2";

interface Saved {
  ticks: string[];
  base: string[];
}

function readSaved(villageId: string): Saved | null {
  try {
    const all = JSON.parse(localStorage.getItem(TICKS_STORE) || "{}") as Record<
      string,
      Saved
    >;
    const v = all[villageId];
    return v && Array.isArray(v.ticks) && Array.isArray(v.base) ? v : null;
  } catch {
    return null;
  }
}

function writeSaved(villageId: string, value: Saved | null): void {
  try {
    const all = JSON.parse(localStorage.getItem(TICKS_STORE) || "{}") as Record<
      string,
      Saved
    >;
    if (value) all[villageId] = value;
    else delete all[villageId];
    localStorage.setItem(TICKS_STORE, JSON.stringify(all));
  } catch {
    /* no localStorage: the update still reaches the server */
  }
}

// ticked ids of the server list, as of the last list call of each centre
const lastServerOn = new Map<string, string[]>();

const sameIds = (a: string[], b: string[]): boolean => {
  if (a.length !== b.length) return false;
  const set = new Set(b);
  return a.every((x) => set.has(x));
};

function rememberTicks(villageId: string, ids: string[]): void {
  writeSaved(villageId, {
    ticks: ids,
    base: lastServerOn.get(villageId) ?? [],
  });
}

export async function getSyncMembers(villageId: string): Promise<SyncMember[]> {
  clearRequestMemo();

  const text = await gatewayText(
    LIST_URL,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...authHeaders(),
      },
      body: JSON.stringify({ VillageIds: villageId }),
      cache: "no-store",
    },
    1,
    true,
  );
  const list = toList(openDpuReply(parseGatewayText(text), 0, true));

  const members = list
    .map((raw): SyncMember => {
      const s = readSync(raw);
      return {
        id: pick(raw, SYNC_FIELDS.farmerId),
        name: pick(raw, SYNC_FIELDS.farmerName),
        synced: s.on,
        flagKnown: s.known,
      };
    })
    .filter((m) => m.id);

  const serverOn = members.filter((m) => m.synced).map((m) => m.id);
  lastServerOn.set(villageId, serverOn);

  const saved = readSaved(villageId);
  if (saved && members.length > 0) {
    const hasColumn = members.some((m) => m.flagKnown);
    if (!hasColumn || sameIds(serverOn, saved.base)) {
      // server list has not changed since the update (or has no Sync column): show what was saved
      const keep = new Set(saved.ticks);
      return members.map((m) => ({ ...m, synced: keep.has(m.id) }));
    }
    // the server list changed on its own: trust the server again
    writeSaved(villageId, null);
  }
  return members;
}

export async function updateSyncMembers(
  villageId: string,
  farmerIds: string[],
): Promise<void> {
  const qs = `?villageid=${q(villageId)}&farmerids=${q(farmerIds.join(","))}`;
  const urls = workingUpdateUrl
    ? [workingUpdateUrl, ...UPDATE_URLS.filter((u) => u !== workingUpdateUrl)]
    : UPDATE_URLS;
  let text = "";
  for (let i = 0; i < urls.length; i++) {
    const url = urls[i]!;
    try {
      text = await gatewayText(
        url + qs,
        {
          method: "GET",
          headers: url.startsWith(BASE) ? authHeaders() : {},
          cache: "no-store",
        },
        0,
        true,
      );
      workingUpdateUrl = url;
      break;
    } catch (e) {
      const notFound =
        e instanceof ApiError && /error (404|405)\b/.test(e.message);
      if (!notFound) throw e;
      if (i === urls.length - 1) {
        throw new ApiError(
          "The update API (UpdateFarmerBuff) was not found (404) on: " +
            urls.join(" , ") +
            ". Ask the backend team for the exact UpdateFarmerBuff URL on the DPU server and put it in UPDATE_URLS in dpuSyncAsync.api.ts.",
          "server",
        );
      }
    }
  }
  clearRequestMemo();

  let json: unknown;
  try {
    json = openDpuReply(parseGatewayText(text), 0, true);
  } catch (e) {
    if (e instanceof EmptyReplyError) {
      rememberTicks(villageId, farmerIds);
      return;
    }

    const t = text.trim();
    if (t && !t.startsWith("<") && !/^(error|fail|exception)/i.test(t)) {
      rememberTicks(villageId, farmerIds);
      return;
    }
    throw e;
  }
  if (isObj(json)) {
    const ok = json.Success ?? json.success;
    if (ok === false) {
      throw new ApiError(
        String(json.Message ?? json.message ?? "").trim() ||
          "The server could not update the Sync/Async status.",
        "server",
      );
    }
  } else if (
    typeof json === "string" &&
    /^(error|fail|exception)/i.test(json.trim())
  ) {
    throw new ApiError(json.trim(), "server");
  }
  rememberTicks(villageId, farmerIds);
}