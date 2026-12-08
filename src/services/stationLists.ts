export const splitList = (v: unknown): string[] => {
  if (v === null || v === undefined) return [];
  const parts = Array.isArray(v) ? v : [v];
  const out: string[] = [];
  for (const p of parts) {
    if (typeof p !== 'string' && typeof p !== 'number') continue;
    for (const s of String(p).split(',')) {
      const t = s.trim();
      if (t) out.push(t);
    }
  }
  return out;
};

export interface StationLists {
  ids: string[];
  customs: string[];
}

/** Lists as they came from the login JSON. No custom list at all -> every station is its own custom id. */
export function readStationLists(sessionId: unknown, customStationId: unknown): StationLists {
  const ids = splitList(sessionId);
  const customs = splitList(customStationId);
  return { ids, customs: customs.length ? customs : [...ids] };
}


export function addStationToLists(current: StationLists, stationId: string, customId: string): StationLists {
  const id = stationId.trim();
  const custom = (customId || '').trim() || id;
  const ids = [...current.ids];
  // keep both lists the same length (a missing custom id is the station id itself), so the
  // custom id always lands next to its own station id
  const customs = ids.map((v, i) => current.customs[i] ?? v);
  if (!id) return { ids, customs };

  const at = ids.findIndex((v) => v === id);
  if (at >= 0) {
    customs[at] = custom;
    return { ids, customs };
  }
  ids.push(id);
  customs.push(custom);
  return { ids, customs };
}