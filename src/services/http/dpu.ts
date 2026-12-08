import { gatewayText, parseGatewayText, type Priority } from "./client";
import { getSession } from "../session";
import { ApiError, EmptyReplyError } from "./errors";
import {
  decryptPayload,
  decryptXorPayload,
  encryptPayload,
  encryptXorPayload,
  hasEncryptionKey,
} from "../../lib/portal/crypto";
import { DPU_HOST } from "./dpuEndpoints";

export const DPU_BASE = (
  import.meta.env.VITE_DPU_BASE_URL || `${DPU_HOST}/api`
).replace(/\/+$/, "");

export const dpuUrl = (path: string): string =>
  `${DPU_BASE}${path.startsWith("/") ? "" : "/"}${path}`;

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const B64 = /^[A-Za-z0-9+/_-]{16,}={0,2}$/;
const AES_PACKED = /^[A-Za-z0-9+/=]{8,}:[A-Za-z0-9+/=]{16,}$/;

const B64_SHORT = /^[A-Za-z0-9+/_-]{2,}={0,2}$/;

const looksJson = (t: string) => /^[[{]/.test(t.trim());

function parseCutOffJson(
  text: string,
): { value: unknown; complete: boolean } | undefined {
  const t = text.trim();
  try {
    return { value: JSON.parse(t), complete: true };
  } catch {
    /* fall through: try to repair */
  }
  const stack: string[] = [];
  let inStr = false;
  let esc = false;
  let cut: { at: number; open: string[] } | undefined;
  for (let i = 0; i < t.length; i++) {
    const c = t[i]!;
    if (inStr) {
      if (esc) esc = false;
      else if (c === "\\") esc = true;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') inStr = true;
    else if (c === "{" || c === "[") stack.push(c);
    else if (c === "}" || c === "]") {
      stack.pop();
      cut = { at: i + 1, open: [...stack] };
    }
  }
  if (!cut) return undefined;
  const closers = [...cut.open]
    .reverse()
    .map((o) => (o === "{" ? "}" : "]"))
    .join("");
  try {
    return { value: JSON.parse(t.slice(0, cut.at) + closers), complete: false };
  } catch {
    return undefined;
  }
}

export function openDpuReply(v: unknown, depth = 0, salvage = false): unknown {
  if (depth > 6) return v;
  if (typeof v === "string") {
    if (looksJson(v)) {
      const got = salvage
        ? parseCutOffJson(v)
        : (() => {
            try {
              return { value: JSON.parse(v) as unknown, complete: true };
            } catch {
              return undefined;
            }
          })();
      if (!got) return v;
      if (!got.complete) {
      }
      return openDpuReply(got.value, depth + 1, salvage);
    }
    const t = v.replace(/\s+/g, "");
    let opened: unknown = v;
    try {
      if (AES_PACKED.test(t)) opened = decryptPayload(t);
      else if (B64.test(t) || (depth > 0 && B64_SHORT.test(t)))
        opened = decryptXorPayload(t);
    } catch {
      return v;
    }
    if (typeof opened === "string")
      return looksJson(opened) ? openDpuReply(opened, depth + 1, salvage) : v;
    return typeof opened === "object" && opened !== null
      ? openDpuReply(opened, depth + 1, salvage)
      : v;
  }
  if (isObj(v)) {
    for (const k of Object.keys(v)) {
      if (!["data", "response", "result", "payload"].includes(k.toLowerCase()))
        continue;
      const inner = v[k];
      if (typeof inner !== "string") continue;
      const opened = openDpuReply(inner, depth + 1, salvage);
      if (opened !== inner) return opened;
    }
  }
  return v;
}

function stillEncrypted(reply: unknown): boolean {
  if (!isObj(reply)) return false;
  return Object.keys(reply).some((k) => {
    if (!["data", "response", "result", "payload"].includes(k.toLowerCase()))
      return false;
    const inner = reply[k];
    if (typeof inner !== "string") return false;
    const t = inner.replace(/\s+/g, "");
    return AES_PACKED.test(t) || B64.test(t);
  });
}

const SHOW = 400;
const cut = (t: string, n = SHOW) =>
  t.length > n ? `${t.slice(0, n)}... (${t.length} chars)` : t;

export function plainBody(body: BodyInit | null | undefined): string {
  if (body === undefined || body === null) return "(no body)";
  if (typeof body !== "string") return "[non-text body]";
  try {
    const j: unknown = JSON.parse(body);
    if (isObj(j)) {
      const k = Object.keys(j).find((x) => x.toLowerCase() === "payload");
      if (k && typeof j[k] === "string") {
        const opened = openDpuReply(j[k]);
        if (opened !== j[k]) return JSON.stringify(opened, null, 2);
      }
    }
    return JSON.stringify(j, null, 2);
  } catch {
    return cut(body);
  }
}

async function loggedText(
  _label: string,
  path: string,
  init: RequestInit,
  priority: Priority,
  timeoutMs?: number,
): Promise<string> {
  const url = dpuUrl(path);
  try {
    const text = await gatewayText(
      url,
      init,
      priority,
      true,
      timeoutMs ? { timeoutMs } : {},
    );
    return text;
  } catch (e) {
    throw e;
  }
}

async function dpuSend(
  path: string,
  init: RequestInit,
  priority: Priority,
  timeoutMs?: number,
): Promise<unknown> {
  const label = `[dpu] ${init.method ?? "GET"} ${path}`;
  const text = await loggedText(label, path, init, priority, timeoutMs);
  const reply = openDpuReply(parseGatewayText(text), 0, true);
  if (stillEncrypted(reply)) {
    throw new ApiError(
      "The DPU reply is encrypted and could not be decrypted. Check VITE_ENCRYPTION_KEY in .env.local.",
      "parse",
    );
  }
  return reply;
}

export const dpuGet = (
  path: string,
  priority: Priority = 1,
  
  timeoutMs?: number,

  fresh = false,
): Promise<unknown> =>
  dpuSend(
    path,
    fresh ? { method: "GET", cache: "no-store" } : { method: "GET" },
    priority,
    timeoutMs,
  );

export const dpuPostJson = (
  path: string,
  body: Record<string, unknown>,
  priority: Priority = 1,
): Promise<unknown> =>
  dpuSend(
    path,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
    priority,
  );

export async function dpuWrite(
  path: string,
  init: RequestInit,
  priority: Priority,
): Promise<unknown> {
  const label = `[dpu] ${init.method ?? "POST"} ${path}`;
  const text = await loggedText(label, path, init, priority);
  let reply: unknown;
  try {
    reply = openDpuReply(parseGatewayText(text), 0, true);
  } catch (e) {
    if (e instanceof EmptyReplyError) throw e;
    if (
      e instanceof ApiError &&
      e.kind === "parse" &&
      text.trim() &&
      !text.trim().startsWith("<")
    ) {
      
      return openDpuReply(text.trim(), 0, true);
    }
    throw e;
  }
  if (stillEncrypted(reply)) {
    throw new ApiError(
      "The DPU reply is encrypted and could not be decrypted. Check VITE_ENCRYPTION_KEY in .env.local.",
      "parse",
    );
  }
  return reply;
}

export const dpuPost = (
  path: string,
  body?: BodyInit,
  priority: Priority = 1,
): Promise<unknown> =>
  dpuWrite(
    path,
    body === undefined ? { method: "POST" } : { method: "POST", body },
    priority,
  );

export const dpuPut = (
  path: string,
  body?: BodyInit,
  priority: Priority = 1,
): Promise<unknown> =>
  dpuWrite(
    path,
    body === undefined ? { method: "PUT" } : { method: "PUT", body },
    priority,
  );

export async function dpuSave(
  path: string,
  body?: BodyInit,
  method: "POST" | "PUT" | "DELETE" = "POST",
  headers?: Record<string, string>,
): Promise<string> {
  let reply: unknown;
  try {
    const init: RequestInit = { method };
    if (body !== undefined) init.body = body;
    if (headers) init.headers = headers;
    reply = await dpuWrite(path, init, 1);
  } catch (e) {
    if (e instanceof EmptyReplyError) return "";
    throw e;
  }
  if (typeof reply === "string") {
    if (/^(error|fail|exception)/i.test(reply.trim()) ||
        /already\s+exists|duplicate|already\s+registered/i.test(reply.trim()))
      throw new ApiError(reply.trim(), "server");
    return reply.trim();
  }
  if (typeof reply === "number") return String(reply); 
  if (!isObj(reply)) return "";
  const inner = reply.data ?? reply.Data;
  const message = String(
    reply.Message ??
      reply.message ??
      (typeof inner === "string" ? inner : "") ??
      "",
  ).trim();
  const flag = reply.Success ?? reply.success ?? reply.status ?? reply.Status;
  if (
    flag === false &&
    !/^(done|success|saved|ok|insert|record)/i.test(message)
  ) {
    throw new ApiError(
      message || "The portal did not save this entry.",
      "server",
    );
  }
  return message;
}

export async function dpuSaveJson(
  path: string,
  variants: unknown[],
  method: "POST" | "PUT" = "POST",
): Promise<string> {
  let last: unknown;
  for (let i = 0; i < variants.length; i++) {
    try {
      return await dpuSave(path, JSON.stringify(variants[i]), method, {
        "Content-Type": "application/json",
      });
    } catch (e) {
      last = e;
      const refused =
        e instanceof ApiError &&
        /error (400|415|422)\b|^no\s*data\b/i.test(e.message.trim());
      if (!refused) throw e;
    }
  }
  throw last;
}

export const withNumbers = (
  rows: Array<Record<string, unknown>>,
  names: string[],
): Array<Record<string, unknown>> =>
  rows.map((r) => {
    const o: Record<string, unknown> = { ...r };
    for (const n of names) {
      const v = o[n];
      if (
        typeof v === "string" &&
        v.trim() !== "" &&
        Number.isFinite(Number(v))
      )
        o[n] = Number(v);
    }
    return o;
  });

export function encryptedShapes(...values: unknown[]): unknown[] {
  if (!hasEncryptionKey())
    throw new ApiError(
      "VITE_ENCRYPTION_KEY is missing in .env.local. Add it and restart `npm run dev`.",
      "config",
    );
  return values.map((v) => ({ Payload: encryptPayload(v) }));
}

export interface SaveAttempt {
  label: string;
  path: string;
  body: unknown;
}

const winningLabel = new Map<string, string>();
const REFUSED = /error (400|415|422)\b|^no\s*data\b/i;
const LAYOUT_REFUSAL =
  /error (400|415|422)\b|^no\s*data\b|^error\.?$|could not be converted|json value|json request|base-?64|payload|is required|unsupported media|not a valid|unexpected character|deserializ/i;

export async function dpuSaveAttempts(
  key: string,
  attempts: SaveAttempt[],
  method: "POST" | "PUT" | "DELETE" = "POST",

  alsoRefused?: RegExp,
): Promise<string> {
  const first = winningLabel.get(key);
  const ordered = first
    ? [...attempts].sort(
        (a, b) => Number(b.label === first) - Number(a.label === first),
      )
    : attempts;
  const log: Array<{ attempt: string; server: string }> = [];
  for (let n = 0; n < ordered.length; n++) {
    const a = ordered[n]!;
    try {
      const token = getSession()?.token;
      const message = await dpuSave(a.path, JSON.stringify(a.body), method, {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      });
      winningLabel.set(key, a.label);
      return message;
    } catch (e) {
      const text = e instanceof Error ? e.message : String(e);
      log.push({ attempt: a.label, server: text });

      const refused =
        e instanceof ApiError &&
        e.kind === "server" &&
        (LAYOUT_REFUSAL.test(text.trim()) || !!alsoRefused?.test(text.trim()));
      if (!refused && !(e instanceof ApiError && REFUSED.test(text.trim())))
        throw e;
    }
  }

  const distinct = [...new Set(log.map((l) => l.server))];
  throw new ApiError(
    distinct.length === 1
      ? `The server answered "${distinct[0]}" to all ${log.length} request layouts, so nothing was saved.`
      : `The server refused all ${log.length} request layouts, so nothing was saved. Server said: ` +
          distinct.map((m, i) => `(${i + 1}) ${m}`).join(" "),
    "server",
  );
}

export async function dpuReadAttempts<T>(
  key: string,
  attempts: SaveAttempt[],
  parse: (reply: unknown) => T,
  method: "POST" | "PUT" = "POST",
): Promise<T> {
  const memoKey = `read:${key}`;
  const first = winningLabel.get(memoKey);
  const ordered = first
    ? [...attempts].sort(
        (a, b) => Number(b.label === first) - Number(a.label === first),
      )
    : attempts;
  const log: Array<{ attempt: string; server: string }> = [];
  for (const a of ordered) {
    try {
      const token = getSession()?.token;
      const reply = await dpuWrite(
        a.path,
        {
          method,
          body: JSON.stringify(a.body),
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        },
        1,
      );
      const out = parse(reply);
      winningLabel.set(memoKey, a.label);
      return out;
    } catch (e) {
      const text = e instanceof Error ? e.message : String(e);
      log.push({ attempt: a.label, server: text });
      const refused =
        e instanceof ApiError &&
        (e.kind === "server" || e.kind === "parse") &&
        !/error 5\d\d\b/.test(text);
      if (!refused) throw e;
    }
  }
  const distinct = [...new Set(log.map((l) => l.server))];
  throw new ApiError(
    distinct.length === 1
      ? distinct[0]!
      : `The server refused all ${log.length} request layouts. Server said: ` +
          distinct.map((m, i) => `(${i + 1}) ${m}`).join(" "),
    "server",
  );
}


const READ_REFUSED = /invalid\s*encrypted|decrypt|payload\s*field\s*is\s*required/i;

export function dpuReadEncrypted(
  key: string,
  path: string,
  value: Record<string, unknown>,
): Promise<unknown> {
  if (!hasEncryptionKey())
    throw new ApiError(
      "VITE_ENCRYPTION_KEY is missing in .env.local. Add it and restart `npm run dev`.",
      "config",
    );
  const attempts: SaveAttempt[] = [
    { label: "aes", path, body: { Payload: encryptPayload(value) } },
    { label: "xor", path, body: { payload: encryptXorPayload(value) } },
    { label: "xor-capital", path, body: { Payload: encryptXorPayload(value) } },
  ];
  return dpuReadAttempts(
    key,
    attempts,
    (reply) => {
      // some layouts answer 200 with { Success: false, Message: "Invalid encrypted payload." }: treat as refused
      if (isObj(reply)) {
        const ok = reply.Success ?? reply.success;
        const msg = String(reply.Message ?? reply.message ?? "").trim();
        if (
          (ok === false || String(ok).toLowerCase() === "false") &&
          READ_REFUSED.test(msg)
        )
          throw new ApiError(msg, "server");
      }
      if (typeof reply === "string" && READ_REFUSED.test(reply))
        throw new ApiError(reply.trim().slice(0, 200), "server");
      return reply;
    },
    "POST",
  );
}
