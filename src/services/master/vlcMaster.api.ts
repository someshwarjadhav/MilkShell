import { clearRequestMemo, listOf } from "../http/client";
import { dpuGet, dpuSaveAttempts, type SaveAttempt } from "../http/dpu";
import { ApiError, isEmptyReply } from "../http/errors";
import { encryptPayload, encryptXorPayload } from "../../lib/portal/crypto";
import { DPU } from "../http/dpuEndpoints";
import { isObj, norm, pick, type Obj } from "../utils/loose";
import { unwrapReply } from "./farmerMaster.api.ts";
import { getSession } from "../session";

const P = {
  route: "/Login/getMccRoute",
  max: "/Login/getMaxVlcc",
  create: "/Login/createVillage",
  update: "/Login/updateVillage",
  list: "/Login/getVillageDetails",
  one: "/Login/getVillageId",
};

export interface VlcRoute {
  routeId: string;
  routeName: string;
}

export interface VlcSlots {
  startId: string;
  endId: string;
  allocated: string;
  used: string;
  available: string;
  nextVillageId: string;
}

export interface VlcRecord {
  key: string;
  villageId: string;
  displayId: string;
  customId: string;
  villageName: string;
  agentName: string;
  contact: string;
  address: string;
  active: boolean;
  pcbNo: string;
  ekoPass: string;

  ekoNewPass: string;

  ekoPassFlag: string;
  type: string;
  routeId: string;
  rateId: string;
  dpuId: string;
  beneficiary: string;
  mccId: string;
}

export interface VlcInput {
  villageId: string;

  beneficiary: string;
  customerId: string;
  villageName: string;
  type: string;
  active: boolean;
  agentName: string;
  contact: string;
  pcbNo: string;
  currentPass: string;
  newPass: string;
  passApply: boolean;
}

export const DEFAULT_PASS = "000000";

export const PASS_MAX = 6;
export const cleanPass = (v: string) => v.replace(/\s/g, "").slice(0, PASS_MAX);

export const emptyVlc = (nextId = ""): VlcInput => ({
  villageId: nextId,
  beneficiary: "",
  customerId: "",
  villageName: "",
  type: "Cooperative Society",
  active: true,
  agentName: "",
  contact: "",
  pcbNo: "",
  currentPass: DEFAULT_PASS,
  newPass: DEFAULT_PASS,
  passApply: false,
});

export const VLC_TYPES = ["Cooperative Society", "Private", "Individual"];

const q = encodeURIComponent;

async function orNone<T>(
  call: () => Promise<unknown>,
  onData: (json: unknown) => T,
  none: T,
): Promise<T> {
  let json: unknown;
  try {
    json = await call();
  } catch (e) {
    if (isEmptyReply(e)) return none;
    throw e;
  }
  return onData(json);
}

const asObj = (json: unknown): Obj => {
  const j = unwrapReply(json);
  if (Array.isArray(j)) return (j.find(isObj) as Obj | undefined) ?? {};
  if (isObj(j)) {
    const inner = j.Data ?? j.data;
    if (isObj(inner)) return inner;
    if (Array.isArray(inner))
      return (inner.find(isObj) as Obj | undefined) ?? {};
    return j;
  }
  return {};
};

const rowsOf = (json: unknown): Obj[] => {
  try {
    return listOf<Obj>(json).filter(isObj);
  } catch (e) {
    if (e instanceof ApiError && e.kind === "parse") return [];
    throw e;
  }
};

export async function getMccRoute(
  mccid: string,
  plantid: string,
): Promise<VlcRoute[]> {
  return orNone<VlcRoute[]>(
    () => dpuGet(`${P.route}?mccid=${q(mccid)}&plantid=${q(plantid)}`, 0),
    (json) =>
      rowsOf(json)
        .map((r) => ({
          routeId: pick(r, ["routeid", "id"]),
          routeName: pick(r, ["routename", "name"]),
        }))
        .filter((r) => r.routeId),
    [],
  );
}

const num = (v: string) =>
  v !== "" && Number.isFinite(Number(v)) ? Number(v) : NaN;

function slotValue(
  o: Obj,
  exact: string[],
  like: string[],
  not: string[] = [],
) {
  const keys = Object.keys(o);
  for (const w of exact) {
    const k = keys.find((x) => norm(x) === w);
    if (k === undefined) continue;
    const v = o[k];
    if ((typeof v === "string" && v.trim()) || typeof v === "number")
      return String(v).trim();
  }
  for (const k of keys) {
    const n = norm(k);
    if (!like.some((l) => n.includes(l)) || not.some((x) => n.includes(x)))
      continue;
    const v = o[k];
    if ((typeof v === "string" && v.trim()) || typeof v === "number")
      return String(v).trim();
  }
  return "";
}

export async function getMaxVlcc(
  mccid: string,
  plantid: string,
): Promise<VlcSlots | null> {
  const json = await orNone<unknown>(
    () => dpuGet(`${P.max}?mccid=${q(mccid)}&plantid=${q(plantid)}`, 0),
    (j) => j,
    null,
  );
  const un = unwrapReply(json);
  let o = asObj(json);
  let scalarNext = "";
  if (typeof un === "number" && Number.isFinite(un)) scalarNext = String(un);
  else if (typeof un === "string" && /^\d{3,}$/.test(un.trim()))
    scalarNext = un.trim();
  if (scalarNext) o = { nextvillageid: scalarNext };
  const out: VlcSlots = {
    startId: slotValue(o, ["startid", "startstationid", "fromid"], ["start"]),
    endId: slotValue(o, ["endid", "endstationid", "toid"], ["end"]),
    allocated: slotValue(
      o,
      [
        "allocatedslots",
        "allocatedstationid",
        "allocated",
        "totalslots",
        "total",
      ],
      ["alloc", "total"],
    ),
    used: slotValue(
      o,
      ["usedslots", "usedstationid", "used"],
      ["used", "occupied"],
    ),
    available: slotValue(
      o,
      ["availableslots", "availablestationid", "available", "freeslots"],
      ["avail", "free", "remain", "balance"],
    ),
    nextVillageId: slotValue(
      o,
      [
        "nextvillageid",
        "nextvlccid",
        "nextvlcid",
        "nextstationid",
        "maxvillageid",
        "maxvlccid",
      ],
      ["next"],
    ),
  };

  let allocated = num(out.allocated);
  const used = num(out.used);
  let available = num(out.available);
  const start = num(out.startId);
  const end = num(out.endId);
  if (
    Number.isNaN(allocated) &&
    !Number.isNaN(start) &&
    !Number.isNaN(end) &&
    end >= start
  )
    allocated = end - start + 1;
  if (
    Number.isNaN(allocated) &&
    !Number.isNaN(used) &&
    !Number.isNaN(available)
  )
    allocated = used + available;
  if (
    Number.isNaN(available) &&
    !Number.isNaN(allocated) &&
    !Number.isNaN(used)
  )
    available = Math.max(allocated - used, 0);
  if (!Number.isNaN(allocated)) out.allocated = String(allocated);
  if (!Number.isNaN(available)) out.available = String(available);

  return Object.values(out).some(Boolean) ? out : null;
}

export function nextIdFromRows(
  rows: Array<{ villageId: string }>,
  startId?: string,
  endId?: string,
): string {
  const lo = Number(startId);
  const hi = Number(endId);
  const ids = rows
    .map((r) => r.villageId.trim())
    .filter((v) => /^\d{5,}$/.test(v))
    .map(Number)

    .filter(
      (n) =>
        (!Number.isFinite(lo) || lo <= 0 || n >= lo) &&
        (!Number.isFinite(hi) || hi <= 0 || hi < lo || n <= hi),
    );
  return ids.length ? String(Math.max(...ids) + 1) : "";
}

export const rowSignature = (r: VlcRecord): string =>
  [
    r.villageId,
    r.customId,
    r.villageName,
    r.agentName,
    r.contact,
    r.pcbNo,
    r.mccId,
  ]
    .map((v) => (v ?? "").trim().toLowerCase())
    .join("|");

const INACTIVE = /^(0|false|n|no|closed|(in|de)[\s_-]?active(d)?)$/i;
const flag = (v: string) => !INACTIVE.test(v.trim());

function mapVillage(r: Obj, i: number, routeId: string): VlcRecord {
  const villageId = pick(r, ["villageid", "vlccid", "vlcid"]);
  const status = pick(r, ["villagestatus", "status", "isactive"]);
  const ses = getSession();

  const beneficiaryRaw = pick(r, ["beneficiaryname"]);
  const fromBeneficiary =
    /^\d{3,}$/.test(beneficiaryRaw) && beneficiaryRaw !== villageId
      ? beneficiaryRaw
      : "";
  const customId =
    pick(r, ["customstationid", "customvillageid"]) ||
    fromBeneficiary ||
    ses?.stationByVlcc?.[villageId] ||
    "";
  const displayId = customId || pick(r, ["stationid"]) || villageId;
  const villageName =
    pick(r, ["villageagentaddress"]) ||
    ses?.vlccNames?.[villageId] ||
    pick(r, ["villagename", "vlcname", "name"]);
  const rawAgent = pick(r, ["villageagentname", "agentname"]);
  const agentName = rawAgent && rawAgent !== villageId ? rawAgent : "";

  return {
    key: `${villageId || "x"}:${i}`,
    villageId,
    displayId,
    customId: customId && customId !== villageId ? customId : "",
    villageName,
    agentName,
    contact: pick(r, ["villageagentcontact", "contact", "mobile"]),
    address: pick(r, ["villageagentaddress", "address"]),
    active: status === "" ? true : flag(status),
    pcbNo: pick(r, ["pcbsrno", "ekopcbno", "pcbno", "pcbserialno"]),
    // the server sends the current password as "euppass" and the pending one as "ekonewpass"
    ekoPass: pick(r, ["euppass", "ekopass"]),
    ekoNewPass: pick(r, ["ekonewpass"]),
    ekoPassFlag: pick(r, ["ekopassflag"]),
    type: pick(r, ["type", "vlctype"]),
    routeId: pick(r, ["routeid"]) || routeId,
    rateId: pick(r, ["villagerateid", "rateid"]),
    dpuId: pick(r, ["dpuid"]),
    beneficiary: pick(r, ["beneficiaryname"]),
    mccId: pick(r, ["mccid"]),
  };
}

async function listForm(
  mccid: string,
  routeParam: string,
  routeid: string,
): Promise<VlcRecord[]> {
  return orNone<VlcRecord[]>(
    () =>
      dpuGet(
        `${P.list}?mccid=${q(mccid)}&routeid=${q(routeParam)}`,
        0,
        undefined,
        true,
      ),
    (json) => {
      const un = unwrapReply(json);
      if (typeof un === "string" && un.trim() && !/no\s*record/i.test(un))
        throw new ApiError(un.trim(), "server");
      return rowsOf(json).map((x, i) => mapVillage(x, i, routeid));
    },
    [],
  );
}

/**
 * @param strict true = show exactly what the list API returns for this route (VLC Master page).
 *               false = also add centres found through the "all routes" lists (reports / dropdowns).
 */
export async function getVillageDetails(
  mccid: string,
  routeid: string,
  strict = false,
): Promise<VlcRecord[]> {
  let primary: VlcRecord[] = [];
  let firstError: unknown = null;
  for (const r of routeid.trim() ? [routeid, ` ${routeid}`] : []) {
    try {
      primary = await listForm(mccid, r, routeid);
      if (primary.length) break;
    } catch (e) {
      if (firstError === null) firstError = e;
    }
  }

  if (strict) {
    if (!primary.length && firstError) throw firstError;
    return primary.map((x, i) => ({ ...x, key: `${x.villageId || "x"}:${i}` }));
  }

  const all = await Promise.all(
    ["0"].map((r) => listForm(mccid, r, "").catch(() => [] as VlcRecord[])),
  );
  const have = new Set(primary.map(rowSignature));
  const extra: VlcRecord[] = [];
  for (const row of all.flat()) {
    if (!row.villageId) continue;
    const sig = rowSignature(row);

    if (have.has(sig)) continue;
    if (row.routeId && row.routeId !== routeid) continue;
    have.add(sig);
    extra.push({ ...row, routeId: routeid });
  }
  const merged = [...primary, ...extra].map((x, i) => ({
    ...x,
    key: `${x.villageId || "x"}:${i}`,
  }));
  if (!merged.length && firstError) throw firstError;
  return merged;
}

export async function getMccVillages(
  mccid: string,
  routeIds: string[],
): Promise<VlcRecord[]> {
  const perRoute = await Promise.all(
    routeIds.map((r) =>
      getVillageDetails(mccid, r, true).catch(() => [] as VlcRecord[]),
    ),
  );
  const all = await listForm(mccid, "0", "").catch(() => [] as VlcRecord[]);

  const seen = new Set<string>();
  const out: VlcRecord[] = [];
  for (const row of [...perRoute.flat(), ...all]) {
    if (!row.villageId) continue;
    const sig = rowSignature(row);
    if (seen.has(sig)) continue;
    seen.add(sig);
    out.push(row);
  }
  return out.map((x, i) => ({ ...x, key: `${x.villageId}:${i}` }));
}

const LOOKUP_TTL_MS = 60_000;
const LOOKUP_PARALLEL = 20;
const lookupCache = new Map<
  string,
  { at: number; p: Promise<VlcRecord | null> }
>();
export const clearVillageLookups = () => lookupCache.clear();
function cachedVillageById(id: string): Promise<VlcRecord | null> {
  const hit = lookupCache.get(id);
  if (hit && Date.now() - hit.at < LOOKUP_TTL_MS) return hit.p;
  const p = getVillageById(id);
  lookupCache.set(id, { at: Date.now(), p });
  p.catch(() => {
    if (lookupCache.get(id)?.p === p) lookupCache.delete(id);
  });
  return p;
}

export async function getVillageById(
  villageid: string,
): Promise<VlcRecord | null> {
  const json = await orNone<unknown>(
    () => dpuGet(`${P.one}?villageid=${q(villageid)}`, 0, undefined, true),
    (j) => j,
    null,
  );
  const o = asObj(json);
  return Object.keys(o).length ? mapVillage(o, 0, "") : null;
}

export async function findUnlistedVillages(
  known: VlcRecord[],
  opts: {
    mccid: string;
    routeId: string;
    startId?: string;
    endId?: string;

    ids?: string[];
  },
): Promise<VlcRecord[]> {
  const have = new Set(known.map((r) => r.villageId));
  const nums = known
    .map((r) => r.villageId.trim())
    .filter((v) => /^\d{5,}$/.test(v))
    .map(Number);
  const start = Number(opts.startId);
  const first =
    Number.isFinite(start) && start > 0
      ? start
      : nums.length
        ? Math.min(...nums)
        : 0;
  if (!first) return [];
  const last = nums.length ? Math.max(...nums) : first - 1;
  const endRaw = Number(opts.endId);
  const cap = Number.isFinite(endRaw) && endRaw >= first ? endRaw : Infinity;

  const mine = (r: VlcRecord | null, id: number): r is VlcRecord =>
    !!r &&
    r.villageId === String(id) &&
    (!opts.routeId || !r.routeId || r.routeId === opts.routeId) &&
    (!r.mccId || !opts.mccid || r.mccId === opts.mccid);

  const lookup = async (ids: number[]) =>
    (
      await Promise.all(
        ids.map(async (id) => {
          const r = await cachedVillageById(String(id)).catch(() => null);
          return mine(r, id) ? r : null;
        }),
      )
    ).filter((r): r is VlcRecord => r !== null);

  const out: VlcRecord[] = [];

  // 0. ids that the login record itself lists (SessionID) - the most reliable source
  const explicit = [...new Set(opts.ids ?? [])]
    .map((v) => v.trim())
    .filter((v) => /^\d{5,}$/.test(v) && !have.has(v))
    .map(Number);
  const notFound: number[] = [];
  const errored: number[] = [];
  const wrongRoute: number[] = [];
  for (let i = 0; i < explicit.length; i += LOOKUP_PARALLEL) {
    const chunk = explicit.slice(i, i + LOOKUP_PARALLEL);
    const got = await Promise.all(
      chunk.map(async (id) => {
        // a lookup that FAILS (timeout / busy server) is tried again, so one VLC is not lost by a hiccup
        let r: VlcRecord | null = null;
        let failed = false;
        for (let t = 0; t < 3; t++) {
          try {
            r = await cachedVillageById(String(id));
            failed = false;
            break;
          } catch {
            failed = true;
            await new Promise((ok) => setTimeout(ok, 400 * (t + 1)));
          }
        }
        if (failed) errored.push(id);
        return { id, r };
      }),
    );
    for (const { id, r } of got) {
      if (!r || r.villageId !== String(id)) notFound.push(id);
      // routeId "" = whole MCC: a VLC of another route is NOT left out
      else if (opts.routeId && r.routeId && r.routeId !== opts.routeId)
        wrongRoute.push(id);
      else {
        out.push(r);
        have.add(r.villageId);
      }
    }
  }

  const afterLogin = out
    .map((r) => Number(r.villageId))
    .filter(Number.isFinite);
  const lo = first;
  const hi = Math.min(
    cap,
    Math.max(
      lo,
      ...afterLogin,

      ...nums.filter((n) => n >= lo && n <= cap),
    ),
  );

  const knownSorted = [...new Set([...nums, ...afterLogin])].sort(
    (a, b) => a - b,
  );
  const NEAR = 10;
  const nearKnown = (id: number) => {
    let l = 0;
    let r = knownSorted.length - 1;
    while (l < r) {
      const m = (l + r) >> 1;
      if (knownSorted[m]! < id) l = m + 1;
      else r = m;
    }
    const a = knownSorted[l];
    const b = knownSorted[l - 1];
    return (
      (a !== undefined && Math.abs(a - id) <= NEAR) ||
      (b !== undefined && Math.abs(b - id) <= NEAR)
    );
  };
  const gaps: number[] = [];
  for (let id = lo; id <= hi && gaps.length < 300; id++)
    if (!have.has(String(id)) && nearKnown(id)) gaps.push(id);
  for (let i = 0; i < gaps.length; i += LOOKUP_PARALLEL) {
    const got = await lookup(gaps.slice(i, i + LOOKUP_PARALLEL));
    for (const r of got) have.add(r.villageId);
    out.push(...got);
  }

  const foundNums = out.map((r) => Number(r.villageId)).filter(Number.isFinite);
  let next = Math.max(last, first - 1, ...foundNums) + 1;
  for (let w = 0; w < 6 && next <= cap; w++) {
    const ids: number[] = [];
    for (let i = 0; i < 10 && next + i <= cap; i++) ids.push(next + i);
    const found = await lookup(ids.filter((id) => !have.has(String(id))));
    if (!found.length) break;
    for (const r of found) have.add(r.villageId);
    out.push(...found);
    next += 10;
  }
  return out.map((r, i) => ({
    ...r,
    key: `${r.villageId}:u${i}`,
    routeId: r.routeId || opts.routeId,
  }));
}

export async function findFreeVillageId(
  start: string,
  end: string,
): Promise<string> {
  const first = Number(start);
  if (!Number.isFinite(first) || first <= 0) return start;
  const last = Number(end) > first ? Number(end) : first + 40;
  for (let id = first, tries = 0; id <= last && tries < 40; id++, tries++) {
    const found = await getVillageById(String(id)).catch(() => null);
    if (!found || found.villageId !== String(id)) return String(id);
  }
  return "";
}

const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export function toPayload(
  f: VlcInput,
  ctx: {
    mccid: string;
    routeid: string;
    userId: string;
    rateId?: string;
    dpuId?: string;
  },
) {
  const today = new Date();
  const close = new Date(today);
  close.setFullYear(today.getFullYear() + 1);
  const name = f.villageName.trim();
  return {
    villageid: f.villageId.trim(),

    beneficiaryname:
      f.customerId.trim() || f.beneficiary.trim() || f.villageId.trim(),
    villagename: name,
    villageagentname: f.agentName.trim(),
    villageagentaddress: name,
    villageagentcontact: f.contact.trim(),
    routeid: ctx.routeid,
    mccid: ctx.mccid,
    villageopendate: ymd(today),
    villageclosedate: ymd(close),
    villagestatus: f.active ? "1" : "0",
    villagerateid: ctx.rateId || "0",
    createdby: ctx.userId || "web",
    createddate: ymd(today),
    type: f.type,
    dpuId: ctx.dpuId || "0",
    ekopcbno: f.pcbNo.trim(),
    // current password: never sent empty ("0" / blank means the default 000000)
    ekopass:
      !f.currentPass.trim() || f.currentPass.trim() === "0"
        ? DEFAULT_PASS
        : f.currentPass.trim(),
    // new password: only used when "Password Apply" is ticked, otherwise 000000
    ekonewpass: f.passApply ? f.newPass.trim() : DEFAULT_PASS,
    ekopassflag: f.passApply ? "1" : "0",
  };
}

type Ctx = Parameters<typeof toPayload>[1];

function attempts(path: string, row: Record<string, unknown>): SaveAttempt[] {
  return [
    { label: "xor-object", path, body: { payload: encryptXorPayload(row) } },
    { label: "plain-object", path, body: row },
    { label: "xor-array", path, body: { payload: encryptXorPayload([row]) } },
  ];
}

export const isAlreadyExists = (e: unknown): boolean =>
  e instanceof Error && /already\s+exist|duplicate/i.test(e.message);

export async function createVillage(f: VlcInput, ctx: Ctx): Promise<string> {
  const msg = await dpuSaveAttempts(
    "createVillage",
    attempts(P.create, toPayload(f, ctx)),
    "POST",
  );
  clearVillageLookups();
  clearRequestMemo();
  return msg;
}

export async function updateVillage(f: VlcInput, ctx: Ctx): Promise<string> {
  const row = toPayload(f, ctx);
  let msg: string;
  try {
    msg = await dpuSaveAttempts(
      "updateVillage",
      attempts(P.update, row),
      "PUT",
    );
  } catch (e) {
    // some servers only accept POST on this route
    if (!(e instanceof Error) || !/error (404|405)\b/.test(e.message)) throw e;
    msg = await dpuSaveAttempts(
      "updateVillagePost",
      attempts(P.update, row),
      "POST",
    );
  }
  clearVillageLookups();
  clearRequestMemo();
  return msg;
}

export async function putVillageStations(
  stationIds: string[],
  customStationIds: string[],
  loginId: string,
): Promise<void> {
  if (!stationIds.length) return;
  const row = {
    Request: stationIds.join(","),
    CustomStationId: customStationIds.join(","),
    LoginId: String(loginId),
  };
  const path = DPU.putVillage;
  const list: SaveAttempt[] = [];
  try {
    list.push({
      label: "aes-object",
      path,
      body: { Payload: encryptPayload(row) },
    });
  } catch {
    /* no encryption key: only the plain layout is tried */
  }
  list.push({ label: "plain-object", path, body: row });
  await dpuSaveAttempts("putVillageStations", list, "POST");
  clearRequestMemo();
}

export const assertConfigured = (mccid: string, plantid: string) => {
  if (!mccid || !plantid)
    throw new ApiError(
      "MCC id / Plant id is missing in your login record. Please sign in again.",
      "config",
    );
};
