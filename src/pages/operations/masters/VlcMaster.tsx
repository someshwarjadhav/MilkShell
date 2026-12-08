import type * as React from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Building2,
  CheckCircle2,
  Hash,
  Layers,
  Eye,
  EyeOff,
  Pencil,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
} from "lucide-react";
import { Card, CardHeader } from "../../../components/operations/ui/Card";
import { Button } from "../../../components/operations/ui/Button";
import { Badge } from "../../../components/operations/ui/Badge";
import { StatCard } from "../../../components/operations/ui/StatCard";
import { Field, Input, Select } from "../../../components/operations/ui/Fields";
import {
  DataTable,
  type Column,
} from "../../../components/operations/ui/DataTable";
import { ErrorBlock } from "../../../components/operations/Widget";
import { MilkLoader } from "../../../components/operations/MilkLoader";
import {
  CardTitle,
  ReportBar,
  ReportPage,
  Reveal,
} from "../../../components/operations/ReportKit";
import { useToast } from "../../../context/ToastContext";
import { getSession, patchSessionVlcc } from "../../../services/session";
import { useAuth } from "../../../context/AuthContext";
import { loginApi } from "../../../services/auth/auth.api";
import { AuthorizeModal } from "../../../components/operations/ui/AuthorizeModal";
import {
  getLoginUsername,
  getLoginStationLists,
  getLoginVlccIds,
  addCenterLocally,
  refreshSessionCenters,
  saveLoginStationLists,
} from "../../../services/bootstrap";
import { addStationToLists } from "../../../services/stationLists";
import { SHOW_CUSTOMER_ID } from "../../../services/config";
import { ApiError } from "../../../services/http/errors";
import { GLOBALS } from "../../../lib/portal/global";
import {
  assertConfigured,
  cleanPass,
  createVillage,
  DEFAULT_PASS,
  emptyVlc,
  getMaxVlcc,
  PASS_MAX,
  getMccRoute,
  getMccVillages,
  getVillageById,
  findFreeVillageId,
  findUnlistedVillages,
  isAlreadyExists,
  nextIdFromRows,
  putVillageStations,
  rowSignature,
  updateVillage,
  VLC_TYPES,
  type VlcInput,
  type VlcRecord,
  type VlcRoute,
  type VlcSlots,
} from "../../../services/master/vlcMaster.api.ts";
import { exportVlcMaster } from "../../../assets/excel/vlcMaster.excel.ts";

const msg = (e: unknown, fallback: string) => {
  const m = e instanceof ApiError ? e.message : "";
  if (!m) return fallback;

  if (/truncat/i.test(m)) return "";
  return m;
};

const digits = (v: string, max: number) => v.replace(/\D/g, "").slice(0, max);
const randomPass = () => String(Math.floor(100000 + Math.random() * 900000));

const Err: React.FC<{ text?: string; float?: boolean }> = ({ text, float }) =>
  text ? (
    <span
      role="alert"
      className={`mt-1 block text-xs font-semibold leading-tight text-danger ${
        float ? "md:absolute md:left-0 md:top-full md:whitespace-nowrap" : ""
      }`}
    >
      {text}
    </span>
  ) : null;

const invalid = (e?: string) =>
  e ? "border-danger focus:border-danger focus:ring-danger/20" : "";

const Section: React.FC<{ title: string; hint?: string }> = ({
  title,
  hint,
}) => (
  <div className="flex items-center gap-3">
    <p className="shrink-0 text-xs font-bold uppercase tracking-wider text-brand">
      {title}
    </p>
    <span
      className="h-px flex-1 bg-gradient-to-r from-line to-transparent"
      aria-hidden
    />
    {hint && <p className="hidden text-xs text-mute sm:block">{hint}</p>}
  </div>
);

const PassInput: React.FC<{
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
  label: string;

  revealed: boolean;

  onRequestReveal: () => void;
  onHide: () => void;
}> = ({
  value,
  onChange,
  disabled,
  label,
  revealed,
  onRequestReveal,
  onHide,
}) => (
  <div className="relative">
    <Input
      type={revealed ? "text" : "password"}
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      aria-label={label}
      autoComplete="new-password"
      maxLength={PASS_MAX}
      disabled={disabled}
      value={value}
      className="pr-10"
      onChange={(e) => onChange(cleanPass(e.target.value))}
    />
    <button
      type="button"
      aria-label={
        revealed ? "Hide password" : "Show password (needs authorization)"
      }
      onClick={() => (revealed ? onHide() : onRequestReveal())}
      className="absolute right-3 top-1/2 -translate-y-1/2 text-mute hover:text-ink"
    >
      {revealed ? <EyeOff size={16} /> : <Eye size={16} />}
    </button>
  </div>
);

const listCache = new Map<string, VlcRecord[]>();

const VlcMaster: React.FC = () => {

  const toast = useToast();
  const [banner, setBanner] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const { user } = useAuth();
  const sess = getSession();

  type PassKey = "current" | "new";
  const [authFor, setAuthFor] = useState<PassKey | null>(null);
  const [revealed, setRevealed] = useState<Record<PassKey, boolean>>({
    current: false,
    new: false,
  });
  const hideBoth = () => setRevealed({ current: false, new: false });
  const verifyPassword = async (pw: string): Promise<true | string> => {
    const username = getLoginUsername() || user?.email || "";
    if (!username) return "Session expired. Please sign in again.";
    try {
      await loginApi(username, pw);
      return true;
    } catch (e) {
      return e instanceof ApiError ? e.message : "Incorrect password";
    }
  };

  const mccid =
    sess?.mccLoginId ||
    GLOBALS.mccLoginId ||
    sess?.mccId ||
    GLOBALS.mccid ||
    "";
  const plantid = GLOBALS.plantid || "";
  const userId = GLOBALS.userid || "";

  const [routes, setRoutes] = useState<VlcRoute[]>([]);
  const [routeId, setRouteId] = useState("");
  const [slots, setSlots] = useState<VlcSlots | null>(null);
  const [slotsLoading, setSlotsLoading] = useState(true);

  const [rows, setRows] = useState<VlcRecord[]>(() => listCache.get(mccid) ?? []);
  const [listLoading, setListLoading] = useState(() => !listCache.has(mccid));
  const [moreLoading, setMoreLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const [seqError, setSeqError] = useState("");

  const [form, setForm] = useState<VlcInput>(emptyVlc());
  const [editing, setEditing] = useState<VlcRecord | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [opening, setOpening] = useState<string | null>(null);
  const formRef = useRef<HTMLDivElement>(null);

  const set = <K extends keyof VlcInput>(k: K, v: VlcInput[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  useEffect(() => {
    let alive = true;
    setError(null);
    setSeqError("");
    setSlotsLoading(true);
    (async () => {
      try {
        assertConfigured(mccid, plantid);
        const [r, s] = await Promise.all([
          getMccRoute(mccid, plantid),
          getMaxVlcc(mccid, plantid).catch((e) => {
            if (alive) setSeqError(e instanceof ApiError ? e.message : "");
            return null;
          }),
        ]);
        if (!alive) return;
        setRoutes(r);
        setSlots(s);
        setSlotsLoading(false);
        setRouteId((cur) =>
          r.some((x) => x.routeId === cur) ? cur : (r[0]?.routeId ?? ""),
        );
      } catch (e) {
        if (alive) {
          setSlotsLoading(false);
          setError(msg(e, "The MCC / route list could not be loaded."));
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, [mccid, plantid, tick]);

  useEffect(() => {
    if (slotsLoading) return;
    if (!routes.length) {
      setRows([]);
      setListLoading(false);
      return;
    }
    let alive = true;
    const cached = listCache.has(mccid);
    setListLoading(!cached);
    setMoreLoading(true);
    (async () => {
      const base = await getMccVillages(
        mccid,
        routes.map((r) => r.routeId),
      ).catch(() => [] as VlcRecord[]);
      if (alive && !cached) {
        setRows(base);
        setListLoading(false);
      }
      const more = await findUnlistedVillages(base, {
        mccid,
        routeId: "",
        startId: slots?.startId,
        endId: slots?.endId,
        ids: getLoginVlccIds(),
      }).catch(() => [] as VlcRecord[]);
      if (alive) {
        const seen = new Set(base.map(rowSignature));
        const extra = more.filter((r) => {
          const sig = rowSignature(r);
          if (seen.has(sig)) return false;
          seen.add(sig);
          return true;
        });
        const all = [...base, ...extra];
        listCache.set(mccid, all);
        setRows(all);
      }
    })().finally(() => {
      if (!alive) return;
      setListLoading(false);
      setMoreLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [mccid, routes, slotsLoading, slots?.startId, slots?.endId, tick]);

  const stat = useMemo(() => {
    const n = (v?: string) =>
      v !== undefined && v !== "" && Number.isFinite(Number(v))
        ? Number(v)
        : null;
    const used = n(slots?.used) ?? (slots ? null : rows.length);
    const allocated = n(slots?.allocated);
    const available =
      n(slots?.available) ??
      (allocated !== null && used !== null
        ? Math.max(allocated - used, 0)
        : null);
    return {
      allocated: allocated ?? 0,
      used: used ?? 0,
      available: available ?? 0,
    };
  }, [slots, rows.length]);

  const SLOT_FULL_MSG =
    "You cannot add further villages, your slot has been fulfilled.";
  const slotsFull =
    !slotsLoading && stat.allocated > 0 && stat.used >= stat.allocated;

  const warnedFull = useRef("");
  useEffect(() => {
    if (slotsFull && !editing && warnedFull.current !== routeId) {
      warnedFull.current = routeId;
      toast(SLOT_FULL_MSG, "error");
    }
  }, [slotsFull, editing, routeId, toast]);

  const nextId = useMemo(() => {
    const fromServer = slots?.nextVillageId || "";
    const fromRows = nextIdFromRows(rows, slots?.startId, slots?.endId);
    if (!fromServer) return fromRows;
    if (!fromRows) return fromServer;
    return Number(fromRows) > Number(fromServer) ? fromRows : fromServer;
  }, [slots?.nextVillageId, slots?.startId, slots?.endId, rows]);

  const [minNext, setMinNext] = useState(0);
  const autoId = useMemo(() => {
    if (minNext > 0 && (!nextId || Number(nextId) < minNext))
      return String(minNext);
    return nextId;
  }, [nextId, minNext]);

  const customTouched = useRef(false);
  const lastAuto = useRef("");
  useEffect(() => {
    if (editing || customTouched.current || !autoId) return;
    const prevAuto = lastAuto.current;
    setForm((f) =>
      (!f.villageId || f.villageId === prevAuto) &&
      f.villageId !== autoId
        ? { ...f, villageId: autoId }
        : f,
    );
    lastAuto.current = autoId;
  }, [editing, autoId, form.villageId]);

  const errors = useMemo(() => {
    const e: Partial<Record<keyof VlcInput, string>> = {};
    const typed = form.villageId.trim();
    if (!typed && (editing || !autoId)) e.villageId = "VLC id is required";
    else if (typed &&
      rows.some(
        (r) =>
          r.villageId !== editing?.villageId &&
          (r.villageId === typed || r.displayId === typed),
      )
    )
      e.villageId = "This VLC id already exists";
    if (!form.villageName.trim()) e.villageName = "VLC name is required";
    if (form.contact && !/^\d{10}$/.test(form.contact))
      e.contact = "Enter a 10 digit number";
    return e;
  }, [form, rows, editing, autoId]);
  const shown = (k: keyof VlcInput) => (submitted ? errors[k] : undefined);

  const resetForm = useCallback(() => {
    customTouched.current = false;
    setBanner(null);
    hideBoth();
    setEditing(null);
    setSubmitted(false);
    setForm(emptyVlc());
  }, []);

  const refresh = () => setTick((t) => t + 1);

  const syncStations = async (
    saved: VlcInput,
    wasEdit: boolean,
    prevCustom: string,
  ) => {
    const id = saved.villageId.trim();
    const customId =
      saved.customerId.trim() || (wasEdit ? prevCustom : "") || id;
    const prev = getSession();
    const known = prevCustom || prev?.stationByVlcc?.[id] || "";
    const changed = !wasEdit || customId !== (known || id);

    patchSessionVlcc({
      villageId: id,
      name: saved.villageName.trim(),
      customId: customId !== id || known ? customId : undefined,
    });
    addCenterLocally({
      id,
      name: saved.villageName.trim(),
      stationId: customId !== id ? customId : undefined,
      routeId: editing?.routeId || routeId,
      active: saved.active,
    });

    if (SHOW_CUSTOMER_ID && changed) {

      const next = addStationToLists(getLoginStationLists(), id, customId);
      const ses = getSession();
      const loginId = GLOBALS.userid || ses?.mccLoginId || "";
      if (!loginId) throw new Error("Login id is missing");
      await putVillageStations(next.ids, next.customs, String(loginId));
      saveLoginStationLists(next);
    }
    void refreshSessionCenters();
  };

  const submit = async () => {
    setBanner(null);
    if (!editing && slotsFull) {
      toast(SLOT_FULL_MSG, "error");
      return;
    }
    setSubmitted(true);

    if (Object.values(errors)[0]) return;
    if (!routeId) {
      setBanner({ tone: "error", text: "Select an MCC/BMC first." });
      return;
    }
    if (saving) return;
    if (!editing && /sequence/i.test(seqError)) {
      setBanner({ tone: "error", text: `${seqError} Ask the admin to allocate station ids.` });
      return;
    }
    if (!editing && !autoId && !/^\d{5,}$/.test(form.villageId.trim())) {
      setBanner({ tone: "error", text: "Enter a valid VLC id (at least 5 digits)." });
      return;
    }
    if (
      !editing &&
      rows.some(
        (r) =>
          r.villageName.trim().toLowerCase() ===
          form.villageName.trim().toLowerCase(),
      )
    ) {
      setBanner({ tone: "error", text: "A VLC with this name already exists." });
      return;
    }
    setSaving(true);
    try {
      const ctx = {
        mccid,

        routeid: editing?.routeId || routeId,
        userId,
        rateId: editing?.rateId,
        dpuId: editing?.dpuId,
      };
      const typed = form.villageId.trim();

      let freshNext = autoId;
      if (!editing) {
        const fresh = await getMaxVlcc(mccid, plantid).catch(() => null);
        if (fresh) {
          setSlots(fresh);
          const n = fresh.nextVillageId;
          if (n && (!freshNext || Number(n) > Number(freshNext))) freshNext = n;
        }
      }
      let stationId = editing ? editing.villageId : freshNext || typed;
      if (!editing && /^\d{5,}$/.test(stationId)) {
        const free = await findFreeVillageId(stationId, slots?.endId ?? "");
        if (!free) {
          setBanner({ tone: "error", text: "No free station id could be found." });
          return;
        }
        stationId = free;
      }
      const saved: VlcInput = {
        ...form,
        villageId: stationId,

        customerId:
          typed !== stationId && typed !== autoId && typed !== lastAuto.current
            ? typed
            : "",
      };
      if (editing) await updateVillage(saved, ctx);
      else {

        let tries = 0;
        for (;;) {
          try {
            await createVillage(saved, ctx);
            break;
          } catch (e) {
            if (
              !isAlreadyExists(e) ||
              tries >= 30 ||
              !/^\d+$/.test(saved.villageId)
            )
              throw e;
            tries++;
            saved.villageId = String(Number(saved.villageId) + 1);
          }
        }
      }
      const done = editing ? "VLC updated successfully!" : "VLC saved successfully!";
      try {
        await syncStations(saved, !!editing, editing?.customId ?? "");
      } catch {
        toast("VLC saved, but the station list of the login could not be updated.", "error");
      }
      hideBoth();
      customTouched.current = false;
      if (!editing && /^\d+$/.test(saved.villageId))
        setMinNext(Number(saved.villageId) + 1);
      setEditing(null);
      setSubmitted(false);
      setForm(emptyVlc());
      toast(done);
      refresh();
    } catch (e) {
      const text = msg(e, "The VLC could not be saved. Please try again.");
      setBanner(text ? { tone: "error", text } : null);
    } finally {
      setSaving(false);
    }
  };

  const edit = async (r: VlcRecord) => {
    setOpening(r.key);
    let rec = r;
    try {
      const got = await getVillageById(r.villageId);
      if (got) {
        const sameIdCount = rows.filter((x) => x.villageId === r.villageId).length;
        const gotClean = Object.fromEntries(
          Object.entries(got).filter(([, v]) => v !== ""),
        );

        rec =
          sameIdCount > 1
            ? ({
                ...gotClean,
                ...Object.fromEntries(
                  Object.entries(r).filter(([, v]) => v !== ""),
                ),
              } as VlcRecord)
            : ({ ...r, ...gotClean } as VlcRecord);
      }
    } catch {}
    setOpening(null);
    setBanner(null);
    hideBoth();
    setEditing(rec);
    setSubmitted(false);
    if (rec.routeId && routes.some((x) => x.routeId === rec.routeId))
      setRouteId(rec.routeId);

    const applied = rec.ekoPassFlag === "1";
    const current = !rec.ekoPass || rec.ekoPass === "0" ? DEFAULT_PASS : rec.ekoPass;
    setForm({
      villageId: rec.villageId,
      beneficiary: rec.beneficiary ?? "",
      customerId: "",
      villageName: rec.villageName,
      type: rec.type || VLC_TYPES[0],
      active: rec.active,
      agentName: rec.agentName,
      contact: rec.contact,
      pcbNo: rec.pcbNo,
      currentPass: current,
      newPass: applied ? rec.ekoNewPass : DEFAULT_PASS,
      passApply: applied,
    });
    window.setTimeout(
      () =>
        formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
      50,
    );
  };

  const [needle, setNeedle] = useState("");
  const visibleRows = useMemo(() => {
    const n = needle.trim().toLowerCase();
    if (!n) return rows;
    return rows.filter((r) =>
      [
        r.displayId,
        r.villageId,
        r.customId,
        r.villageName,
        routes.find((x) => x.routeId === r.routeId)?.routeName || r.routeId,
        r.agentName,
        r.contact,
        r.active ? "active" : "inactive",
        r.pcbNo,
        r.type,
      ]
        .join(" ")
        .toLowerCase()
        .includes(n),
    );
  }, [rows, routes, needle]);

  const exportList = async () => {
    if (!visibleRows.length) return;
    await exportVlcMaster(visibleRows, "VillageMaster");
  };

  const cols: Column<VlcRecord>[] = [
    {
      key: "id",
      header: "Village Id",
      sort: (r) => Number(r.villageId) || 0,
      cell: (r) => r.displayId || r.villageId || "—",
    },
    {
      key: "name",
      header: "Village Name",
      sort: (r) => r.villageName,
      cell: (r) => r.villageName || "—",
    },
    {
      key: "route",
      header: "Route",
      cell: (r) =>
        routes.find((x) => x.routeId === r.routeId)?.routeName || r.routeId || "—",
    },
    { key: "agent", header: "Agent Name", cell: (r) => r.agentName || "—" },
    { key: "contact", header: "Contact", cell: (r) => r.contact || "—" },
    {
      key: "st",
      header: "Status",
      cell: (r) =>
        r.active ? (
          <Badge tone="ok" dot>
            Active
          </Badge>
        ) : (
          <Badge tone="neutral" dot>
            Inactive
          </Badge>
        ),
    },
    { key: "pcb", header: "PCB No", cell: (r) => r.pcbNo || "—" },
    {
      key: "pass",
      header: "EUP Pass",
      cell: (r) =>
        r.ekoPass && r.ekoPass !== "0" && r.ekoPass !== DEFAULT_PASS
          ? r.ekoPass
          : "—",
    },
    {
      key: "act",
      header: "Action",
      cell: (r) => (
        <button
          aria-label={`Edit ${r.villageName}`}
          title="Edit"
          disabled={opening === r.key}
          onClick={() => void edit(r)}
          className="text-brand hover:opacity-70 disabled:opacity-40"
        >
          <Pencil size={16} />
        </button>
      ),
    },
  ];

  return (
    <ReportPage
      title="VLC Master"
      subtitle="Create and edit collection centres (VLCs), their contact, device serial and login password."
    >
      {error ? (
        <Card>
          <ErrorBlock message={error} onRetry={refresh} />
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
            <StatCard
              compact
              tone="text-brand"
              label="Allocated Station Id"
              icon={<Hash />}
              value={stat.allocated}
              loading={slotsLoading}
              hint="Station ids given to this MCC/BMC"
            />
            <StatCard
              compact
              tone="text-warn"
              label="Used Station Id"
              icon={<Layers />}
              value={stat.used}
              loading={slotsLoading}
              hint="Already linked to a VLC"
            />
            <StatCard
              compact
              tone="text-ok"
              label="Available Station Id"
              icon={<CheckCircle2 />}
              value={stat.available}
              loading={slotsLoading}
              hint="Free to give to a new VLC"
            />
            <StatCard
              compact
              tone="text-brand"
              label="VLCs Listed"
              icon={<Building2 />}
              value={rows.length}
              loading={listLoading}
              hint="Centres under this MCC/BMC"
            />
          </div>

          {!editing && /sequence/i.test(seqError) && (
            <div className="rounded-xl border border-warn/40 bg-warn/10 px-4 py-3 text-sm font-semibold text-warn">
              {seqError} Ask the admin to allocate station ids to this MCC/BMC
              before adding a new VLC.
            </div>
          )}

          <Reveal delay={0.05}>
            <div ref={formRef} className="scroll-mt-4">
              <Card>
                <CardHeader
                  title={
                    <CardTitle icon={Building2}>
                      {editing
                        ? `Edit VLC ${editing.displayId || editing.villageId}`
                        : "VLC (Village Level Center)"}
                    </CardTitle>
                  }
                  action={
                    editing ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        icon={<RotateCcw size={14} />}
                        onClick={resetForm}
                      >
                        Cancel edit
                      </Button>
                    ) : undefined
                  }
                />
                <div className="space-y-5 px-5 pb-5 pt-3 sm:px-6 sm:pb-6">
                  <div className="flex flex-wrap items-end gap-x-8 gap-y-3">
                    <Field
                      label="MCC/BMC Name"
                      className="w-full max-w-md flex-1"
                    >
                      <Select
                        value={routeId}
                        disabled={!!editing}
                        onChange={(e) => setRouteId(e.target.value)}
                      >
                        {routes.length === 0 && (
                          <option value="">-- no MCC / BMC --</option>
                        )}
                        {routes.map((r) => (
                          <option key={r.routeId} value={r.routeId}>
                            {r.routeName || r.routeId}
                          </option>
                        ))}
                      </Select>
                    </Field>
                  </div>

                  <Section
                    title="Centre details"
                    hint="Id, name and type of the VLC"
                  />

                  <div className="grid items-end gap-4 md:grid-cols-[10rem_minmax(0,1fr)_minmax(0,16rem)_auto] md:pb-4">
                    <Field label="VLC ID">
                      <div className="relative">
                        <Input
                          inputMode="numeric"

                          value={form.villageId}
                          placeholder={autoId || "VLC id"}
                          title="Filled automatically - you can change it and type your own id."
                          className={invalid(shown("villageId"))}
                          onChange={(e) => {
                            customTouched.current = true;
                            set("villageId", digits(e.target.value, 12));
                          }}
                        />
                        <Err float text={shown("villageId")} />
                      </div>
                    </Field>
                    <Field label="VLC Name">
                      <div className="relative">
                        <Input
                          value={form.villageName}
                          maxLength={60}
                          className={invalid(shown("villageName"))}
                          onChange={(e) => set("villageName", e.target.value)}
                        />
                        <Err float text={shown("villageName")} />
                      </div>
                    </Field>
                    <Field label="VLC Type">
                      <Select
                        value={form.type}
                        onChange={(e) => set("type", e.target.value)}
                      >
                        {!VLC_TYPES.includes(form.type) && form.type && (
                          <option value={form.type}>{form.type}</option>
                        )}
                        {VLC_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <label className="flex h-10 cursor-pointer items-center gap-2.5 text-sm font-semibold">
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded border-line accent-brand"
                        checked={form.active}
                        onChange={(e) => set("active", e.target.checked)}
                      />
                      VLC Active
                    </label>
                  </div>

                  <Section title="Contact" />
                  <div className="grid gap-4 md:grid-cols-2 md:pb-4">
                    <Field label="Contact Person">
                      <Input
                        value={form.agentName}
                        maxLength={60}
                        onChange={(e) => set("agentName", e.target.value)}
                      />
                    </Field>
                    <Field label="Contact">
                      <div className="relative">
                        <Input
                          inputMode="numeric"
                          value={form.contact}
                          className={invalid(shown("contact"))}
                          onChange={(e) =>
                            set("contact", digits(e.target.value, 10))
                          }
                        />
                        <Err float text={shown("contact")} />
                      </div>
                    </Field>
                  </div>

                  <Section
                    title="Device & password"
                    hint="PCB serial and login password for the machine"
                  />
                  <div className="grid items-end gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
                    <Field label="PCB SerialNo">
                      <Input
                        inputMode="numeric"
                        value={form.pcbNo}
                        maxLength={15}
                        onChange={(e) =>
                          set("pcbNo", digits(e.target.value, 15))
                        }
                      />
                    </Field>
                    <Field label="Current Password">
                      <PassInput
                        label="Current password"
                        value={form.currentPass}
                        onChange={(v) => set("currentPass", v)}
                        revealed={revealed.current}
                        onRequestReveal={() => setAuthFor("current")}
                        onHide={() =>
                          setRevealed((r) => ({ ...r, current: false }))
                        }
                      />
                    </Field>
                    <Field label="New Password">
                      <div className="flex items-center gap-2">
                        <div className="min-w-0 flex-1">
                          <PassInput
                            label="New password"
                            disabled={!form.passApply}
                            value={form.newPass}
                            onChange={(v) => set("newPass", v)}
                            revealed={revealed.new}
                            onRequestReveal={() => setAuthFor("new")}
                            onHide={() =>
                              setRevealed((r) => ({ ...r, new: false }))
                            }
                          />
                        </div>
                        <button
                          type="button"
                          title="Generate password"
                          aria-label="Generate password"
                          disabled={!form.passApply}
                          onClick={() => set("newPass", randomPass())}
                          className="text-brand hover:opacity-70 disabled:opacity-40"
                        >
                          <RefreshCw size={18} />
                        </button>
                      </div>
                    </Field>
                    <label className="flex h-10 cursor-pointer items-center gap-2.5 text-sm font-semibold">
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded border-line accent-brand"
                        checked={form.passApply}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            passApply: e.target.checked,

                            newPass: e.target.checked
                              ? f.newPass === DEFAULT_PASS
                                ? ""
                                : f.newPass
                              : DEFAULT_PASS,
                          }))
                        }
                      />
                      Password Apply
                    </label>
                  </div>

                  {banner && (
                    <div
                      role={banner.tone === "error" ? "alert" : "status"}
                      className={`rounded-xl border px-4 py-3 text-sm font-semibold ${
                        banner.tone === "error"
                          ? "border-danger/40 bg-danger/10 text-danger"
                          : "border-ok/40 bg-ok/10 text-ok"
                      }`}
                    >
                      {banner.text}
                    </div>
                  )}

                  <div className="grid gap-4 sm:grid-cols-2">
                    <Button
                      size="lg"
                      className="h-11 w-full bg-gradient-to-r from-brand to-glow"
                      icon={<Save size={15} />}
                      loading={saving}
                      disabled={!routeId}
                      onClick={() => void submit()}
                    >
                      {editing ? "Update" : "Submit"}
                    </Button>
                    <Button
                      size="lg"
                      className="h-11 w-full"
                      variant="outline"
                      icon={<RotateCcw size={15} />}
                      onClick={resetForm}
                    >
                      Reset
                    </Button>
                  </div>
                </div>
              </Card>
            </div>
          </Reveal>

          <Reveal delay={0.1}>
            <Card>
              <CardHeader
                title={<CardTitle icon={Building2}>VLC list</CardTitle>}
                subtitle={
                  rows.length
                    ? needle.trim()
                      ? `${visibleRows.length} of ${rows.length} centres match your search`
                      : `${rows.length} centres under this MCC/BMC${moreLoading ? " · checking for more…" : ""}`
                    : undefined
                }
              />
              {listLoading ? (
                <div className="px-5 pb-8 sm:px-6">
                  <MilkLoader variant="image" label="Loading VLC list…" />
                </div>
              ) : (
                <>
                  <ReportBar
                    count={visibleRows.length}
                    hideCount
                    disabled={visibleRows.length === 0}
                    kinds={["xls"]}
                    onExport={() => void exportList()}
                    left={
                      <div className="w-56 max-w-full">
                        <Input
                          icon={<Search size={16} />}
                          placeholder="Search any column"
                          aria-label="Search VLC list"
                          value={needle}
                          onChange={(e) => setNeedle(e.target.value)}
                        />
                      </div>
                    }
                  />
                  {rows.length > 0 && visibleRows.length === 0 ? (
                    <p className="px-6 py-10 text-center text-sm text-mute">
                      Nothing matches your search.
                    </p>
                  ) : (
                    <DataTable
                      key="mcc"
                      columns={cols}
                      rows={visibleRows}
                      rowKey={(r) => r.key}
                      pageSizes={[10, 25, 50, 100]}
                    />
                  )}
                </>
              )}
            </Card>
          </Reveal>
        </>
      )}

      <AuthorizeModal
        open={authFor !== null}
        onClose={() => setAuthFor(null)}
        verify={verifyPassword}
        onAuthorized={() => {
          if (authFor) setRevealed((r) => ({ ...r, [authFor]: true }));
        }}
      />
    </ReportPage>
  );
};

export default VlcMaster;