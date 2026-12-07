import { GLOBALS } from "../lib/portal/global";
import {
  DATA_KEY,
  LOGIN_KEY,
  MENU_KEY,
  vaultClear,
  vaultLoad,
  vaultSave,
} from "../lib/portal/vault";
import { mapLoginResponse, type LoginProfile } from "./auth/auth.api.ts";
import {
  cleanCentreName,
  getCenter,
  getDpuCenter,
  parseCenters,
} from "./center/center.api.ts";
import { readStationLists, type StationLists } from "./stationLists";
import { parseMenu, getMenu, type MenuNode } from "./menu/menu.api.ts";
import {
  EMPTY_REPORT_CONFIG,
  getReportAccess,
  parseReportConfig,
  type ReportConfig,
} from "./report/report.api.ts";
import { setSession } from "./session";
import {
  clearPlantSettings,
  restorePlantSettings,
} from "./settings/plantSettings.api.ts";
import type { Center } from "./mappers/center.mapper.ts";
import {
  findUnlistedVillages,
  getMaxVlcc,
  getMccRoute,
  getVillageDetails,
  type VlcRecord,
} from "./master/vlcMaster.api.ts";

interface SessionData {
  centers: Center[];
  menu: MenuNode[];
  report: ReportConfig;
}
interface RawData {
  centers: unknown;
  menu: unknown;
  report: unknown;

  stations?: Record<string, string> | null;

  extra?: ExtraCentre[] | null;

  
  names?: Record<string, string> | null;
}
interface ExtraCentre {
  id: string;
  name: string;
  stationId?: string;
  routeId?: string;
}
interface StoredLogin {
  username: string;
  record: unknown;
}
interface StoredData {
  userId: string;
  raw: RawData;
}
interface StoredMenu {
  userId: string;
  raw: unknown;
}

const EMPTY: SessionData = {
  centers: [],
  menu: [],
  report: EMPTY_REPORT_CONFIG,
};
let data: SessionData = EMPTY;
let loaded = false;
let rawData: RawData | null = null;
let errors: Record<string, string> = {};
let masterStations: Record<string, string> = {};
let masterNames: Record<string, string> = {};



export const getCenters = (): Center[] => data.centers;
export const getMenuTree = (): MenuNode[] => data.menu;

const listeners = new Set<() => void>();
export const subscribeMenu = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};

function persist(userId: string, raw: RawData) {
  vaultSave(DATA_KEY, {
    userId,
    raw: { ...raw, menu: null },
  } satisfies StoredData);
  if (raw.menu !== null && raw.menu !== undefined)
    vaultSave(MENU_KEY, { userId, raw: raw.menu } satisfies StoredMenu);
}

export async function refreshMenu(userId: string): Promise<void> {
  try {
    const raw = await getMenu(userId);
    if (!rawData) return;
    rawData = { ...rawData, menu: raw };
    data = { ...data, menu: parseMenu(raw) };
    persist(userId, rawData);
    listeners.forEach((fn) => fn());
  } catch (e) {}
}

let menuTried = false;
export async function ensureMenu(userId: string): Promise<void> {
  if (
    menuTried ||
    !rawData ||
    (rawData.menu !== null && rawData.menu !== undefined)
  )
    return;
  menuTried = true;
  await refreshMenu(userId);
}
export const getReportConfig = (): ReportConfig => data.report;

export const getSessionErrors = () => errors;
export const getRawSessionData = (): RawData | null => rawData;
export const getSavedLoginRecord = (): unknown =>
  vaultLoad<StoredLogin>(LOGIN_KEY)?.record ?? null;
export const isSessionDataLoaded = () => loaded;

export function getLoginVlccIds(): string[] {
  const record = getSavedLoginRecord();
  if (!record) return [];
  try {
    return (
      mapLoginResponse(
        record,
        vaultLoad<StoredLogin>(LOGIN_KEY)?.username || "",
      ).vlccIds ?? []
    );
  } catch {
    return [];
  }
}

type LoginObj = Record<string, unknown>;
const isLoginObj = (v: unknown): v is LoginObj =>
  typeof v === "object" && v !== null && !Array.isArray(v);

function loginUserRow(record: unknown): LoginObj | null {
  const outer = Array.isArray(record) ? record[0] : record;
  if (!isLoginObj(outer)) return null;
  const dataKey = Object.keys(outer).find((k) => k.toLowerCase() === "data");
  if (!dataKey) return outer;
  const inner = outer[dataKey];
  const first = Array.isArray(inner) ? inner[0] : inner;
  return isLoginObj(first) ? first : null;
}

const keyOf = (row: LoginObj, name: string) =>
  Object.keys(row).find((k) => k.toLowerCase() === name.toLowerCase());


export function getLoginStationLists(): StationLists {
  const row = loginUserRow(getSavedLoginRecord());
  if (!row) return { ids: [], customs: [] };
  const sid = keyOf(row, "SessionID");
  const cid = keyOf(row, "CustomStationId");
  return readStationLists(sid ? row[sid] : "", cid ? row[cid] : "");
}

export function saveLoginStationLists(lists: StationLists) {
  const login = vaultLoad<StoredLogin>(LOGIN_KEY);
  if (!login || !("record" in login)) return;
  const record = JSON.parse(JSON.stringify(login.record ?? null));
  const row = loginUserRow(record);
  if (!row) return;
  row[keyOf(row, "SessionID") ?? "SessionID"] = lists.ids.join(",");
  row[keyOf(row, "CustomStationId") ?? "CustomStationId"] = lists.customs.join(",");
  vaultSave(LOGIN_KEY, { ...login, record } satisfies StoredLogin);
}

async function loadMasterVillages(profile: LoginProfile): Promise<VlcRecord[]> {
  const mccid = (profile.mccId ?? "").trim();
  const plantid = (profile.plantId ?? "").trim();
  if (!mccid) return [];
  const routes = await getMccRoute(mccid, plantid);

  const slots = await getMaxVlcc(mccid, plantid).catch(() => null);
  const lists = await Promise.all(
    routes.map(async (r) => {
      const listed = await getVillageDetails(mccid, r.routeId).catch(
        () => [] as VlcRecord[],
      );
      const unlisted = await findUnlistedVillages(listed, {
        mccid,
        routeId: r.routeId,
        startId: slots?.startId,
        endId: slots?.endId,
        ids: profile.vlccIds,
      }).catch(() => [] as VlcRecord[]);
      return [...listed, ...unlisted];
    }),
  );
  const seen = new Set<string>();
  const out: VlcRecord[] = [];
  for (const list of lists)
    for (const v of list)
      if (v.villageId && !seen.has(v.villageId)) {
        seen.add(v.villageId);
        out.push(v);
      }
  return out;
}

const stationCodesOf = (villages: VlcRecord[]): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const v of villages)
    if (v.villageId && v.customId && v.customId !== v.villageId)
      out[v.villageId] = v.customId;
  return out;
};

const missingFromCentres = (
  villages: VlcRecord[],
  centers: Center[],
): ExtraCentre[] => {
  const have = new Set(centers.map((c) => c.id));
  const out: ExtraCentre[] = [];
  for (const v of villages) {
    if (!v.active || !v.villageId || have.has(v.villageId)) continue;
    have.add(v.villageId);
    out.push({
      id: v.villageId,
      name: v.villageName,
      stationId: v.customId || undefined,
      routeId: v.routeId || undefined,
    });
  }
  return out;
};

const extraToCenters = (extra: ExtraCentre[] | null | undefined): Center[] =>
  (extra ?? []).map((e) => ({
    id: e.id,
    name: e.name,
    label: e.name || e.id,
    stationId: e.stationId,
    routeId: e.routeId,
  }));

const idsWithMaster = (profile: LoginProfile, villages: VlcRecord[]): string =>
  [
    ...new Set([
      ...(profile.vlccIds ?? []),
      ...villages.map((v) => v.villageId),
    ]),
  ]
    .filter(Boolean)
    .join(",");


const masterNamesOf = (villages: VlcRecord[]): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const v of villages) {
    const n = cleanCentreName(v.address || v.villageName || "");
    if (v.villageId && n) out[v.villageId] = n;
  }
  return out;
};


const loginNamesOf = (profile: LoginProfile): Record<string, string> => {
  const src = profile.vlccNames ?? {};
  const count = new Map<string, number>();
  for (const n of Object.values(src)) {
    const k = n.trim().toLowerCase();
    count.set(k, (count.get(k) ?? 0) + 1);
  }
  const hints = new Set(
    [profile.mccName, profile.dairyName]
      .map((x) => (x ?? "").trim().toLowerCase())
      .filter(Boolean),
  );
  const out: Record<string, string> = {};
  for (const [id, n] of Object.entries(src)) {
    const k = n.trim().toLowerCase();
    if (!k || hints.has(k) || (count.get(k) ?? 0) > 1) continue;
    out[id] = n;
  }
  return out;
};


const withMasterName = (c: Center): Center => {
  const n = masterNames[c.id];
  return n ? { ...c, name: n, label: n } : c;
};

function hydrate(raw: RawData) {
  rawData = raw;
  masterStations = raw.stations ?? {};
  masterNames = raw.names ?? {};
  const fromApi = raw.centers ? parseCenters(raw.centers) : [];
  const known = new Set(fromApi.map((c) => c.id));
  data = {
    centers: [
      ...fromApi,
      ...extraToCenters(raw.extra).filter((c) => !known.has(c.id)),
    ].map(withMasterName),
    menu: raw.menu ? parseMenu(raw.menu) : [],
    report: raw.report ? parseReportConfig(raw.report) : EMPTY_REPORT_CONFIG,
  };
}

export function applySession(profile: LoginProfile) {
  const centers = data.centers;
  // weakest -> strongest: login names, getCenter names, VLC master names
  const names: Record<string, string> = { ...loginNamesOf(profile) };
  for (const c of centers) if (c.name) names[c.id] = c.name;
  Object.assign(names, masterNames);

  const stationByVlcc: Record<string, string> = {
    ...(profile.stationByVlcc ?? {}),
  };
  for (const c of centers)
    if (c.stationId && c.stationId !== c.id) stationByVlcc[c.id] = c.stationId;
  Object.assign(stationByVlcc, masterStations);
  setSession({
    ...profile,
    vlccIds: centers.length ? centers.map((c) => c.id) : profile.vlccIds,
    vlccNames: names,
    stationByVlcc,
  });
  Object.assign(GLOBALS, {
    centerdata: centers,
    userid: profile.userId ?? null,
    stationid: profile.centerStationId ?? null,
  });
}

async function loadCenters(
  profile: LoginProfile,
  villagesP: Promise<VlcRecord[]>,
): Promise<unknown> {
  const villages = await villagesP.catch(() => [] as VlcRecord[]);

  const candidates = [
    idsWithMaster(profile, villages),
    profile.vlccIds?.join(","),
    profile.centerStationId,
    profile.mccId,
    profile.stationId,
  ]
    .map((x) => (x ?? "").trim())
    .filter((x, i, all) => x && all.indexOf(x) === i);
  if (!candidates.length) throw new Error("no station id in the login record");
  let answeredEmpty: unknown = null;
  let lastError: unknown;
  for (const id of candidates) {
    try {
      const reply = await getCenter(id);
      if (parseCenters(reply).length > 0) {
        return reply;
      }
      answeredEmpty = reply;
    } catch (e) {
      lastError = e;
    }
  }
  if (answeredEmpty !== null) return answeredEmpty;
  throw lastError ?? new Error("the portal returned no centres");
}

export async function loadSessionData(profile: LoginProfile): Promise<void> {
  const { userId, centerStationId } = profile;
  errors = {};
  const missing = (what: string) =>
    Promise.reject(new Error(`no ${what} in the login record`));
  const villagesP = loadMasterVillages(profile);
  const [c, m, r, st, vl] = await Promise.allSettled([
    centerStationId || profile.vlccIds?.length
      ? loadCenters(profile, villagesP)
      : missing("station id"),
    userId ? getMenu(userId) : missing("user id"),
    userId ? getReportAccess(userId) : missing("user id"),
    villagesP.then(stationCodesOf),
    villagesP,
  ]);
  const value = (res: PromiseSettledResult<unknown>, name: string) => {
    if (res.status === "fulfilled") return res.value;
    const why =
      res.reason instanceof Error ? res.reason.message : String(res.reason);
    errors[name] = why;
    return null;
  };
  const centersRaw = value(c, "getCenter");
  const extra = missingFromCentres(
    vl.status === "fulfilled" ? vl.value : [],
    centersRaw ? parseCenters(centersRaw) : [],
  );
  const raw: RawData = {
    centers: centersRaw,
    menu: value(m, "getMenu"),
    report: value(r, "getReportAccess"),
    extra: extra.length ? extra : null,
    stations:
      st.status === "fulfilled" && Object.keys(st.value).length
        ? st.value
        : null,
    names: null,
  };
  if (vl.status === "fulfilled") {
    const names = masterNamesOf(vl.value);
    raw.names = Object.keys(names).length ? names : null;
  } else {
    errors["getVillageDetails"] =
      vl.reason instanceof Error ? vl.reason.message : String(vl.reason);
  }
  hydrate(raw);

  loaded = raw.centers !== null || !centerStationId;
  persist(userId ?? "", raw);
  menuTried = false;
}

export function saveLogin(username: string, record: unknown) {
  vaultSave(LOGIN_KEY, { username, record } satisfies StoredLogin);
}

export function getLoginUsername(): string {
  const login = vaultLoad<StoredLogin>(LOGIN_KEY);
  return (
    login && typeof login.username === "string" ? login.username : ""
  ).trim();
}

export function restoreSession(): LoginProfile | null {
  const login = vaultLoad<StoredLogin>(LOGIN_KEY);
  if (!login || !("record" in login)) return null;
  let profile: LoginProfile;
  try {
    profile = mapLoginResponse(login.record, login.username || "");
  } catch {
    return null;
  }
  const saved = vaultLoad<StoredData>(DATA_KEY);
  if (saved && saved.userId === (profile.userId ?? "") && saved.raw) {
    const menu = vaultLoad<StoredMenu>(MENU_KEY);
    const raw =
      menu && menu.userId === (profile.userId ?? "") && menu.raw
        ? { ...saved.raw, menu: menu.raw }
        : saved.raw;
    hydrate(raw);
    loaded = raw.centers !== null || !profile.centerStationId;
  } else {
    data = EMPTY;
    loaded = false;
    rawData = null;
  }
  applySession(profile);
  restorePlantSettings(profile.plantId);
  return profile;
}

export function clearSessionData() {
  clearPlantSettings();
  data = EMPTY;
  loaded = false;
  rawData = null;
  menuTried = false;
  vaultClear();
  Object.assign(GLOBALS, { userid: null, stationid: null });
}


export function addCenterLocally(c: {
  id: string;
  name: string;
  stationId?: string;
  routeId?: string;
  active?: boolean;
}): void {
  const id = c.id.trim();
  if (!id) return;
  const name = cleanCentreName(c.name || "") || c.name.trim();
  const known = data.centers.some((x) => x.id === id);
  if (!known && c.active === false) return;
  const extra: ExtraCentre = {
    id,
    name,
    stationId: c.stationId || undefined,
    routeId: c.routeId || undefined,
  };
  data = {
    ...data,
    centers: known
      ? data.centers.map((x) =>
          x.id === id
            ? {
                ...x,
                name: name || x.name,
                label: name || x.label,
                stationId: c.stationId ?? x.stationId,
              }
            : x,
        )
      : [...data.centers, ...extraToCenters([extra])],
  };
  if (c.stationId && c.stationId !== id)
    masterStations = { ...masterStations, [id]: c.stationId };
  if (name) masterNames = { ...masterNames, [id]: name };
  if (rawData) {
    rawData = {
      ...rawData,
      extra: [...(rawData.extra ?? []).filter((e) => e.id !== id), extra],
      stations: Object.keys(masterStations).length ? masterStations : null,
      names: Object.keys(masterNames).length ? masterNames : null,
    };
    persist(vaultLoad<StoredData>(DATA_KEY)?.userId ?? "", rawData);
  }
  listeners.forEach((fn) => fn());
}

export async function refreshSessionCenters(): Promise<void> {
  const record = getSavedLoginRecord();
  if (!record) return;
  let profile: LoginProfile;
  try {
    profile = mapLoginResponse(
      record,
      vaultLoad<StoredLogin>(LOGIN_KEY)?.username || "",
    );
  } catch {
    return;
  }
  const villages = await loadMasterVillages(profile).catch(
    () => [] as VlcRecord[],
  );
  const ids = [
    idsWithMaster(profile, villages),
    profile.vlccIds?.join(","),
    profile.centerStationId,
    profile.mccId,
    profile.stationId,
  ]
    .map((x) => (x ?? "").trim())
    .filter((x, i, all) => x && all.indexOf(x) === i);
  for (const id of ids) {
    try {
      const centers = await getDpuCenter(id);
      const parsed = parseCenters(centers);
      if (!parsed.length) continue;
      const fresh = stationCodesOf(villages);
      if (Object.keys(fresh).length) masterStations = fresh;
      const freshNames = masterNamesOf(villages);
      if (Object.keys(freshNames).length) masterNames = freshNames;
      const extra = missingFromCentres(villages, parsed);
      data = {
        ...data,
        centers: [...parsed, ...extraToCenters(extra)].map(withMasterName),
      };
      rawData = {
        ...(rawData ?? { centers: null, menu: null, report: null }),
        centers,
        extra: extra.length ? extra : null,
        stations: Object.keys(masterStations).length ? masterStations : null,
        names: Object.keys(masterNames).length ? masterNames : null,
      };
      persist(profile.userId ?? "", rawData);
      applySession(profile);
      listeners.forEach((fn) => fn());
      return;
    } catch (e) {}
  }
}