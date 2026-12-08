import { DPU, DPU_HOST } from "./http/dpuEndpoints";
export const BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "").replace(
  /\/+$/,
  "",
);

const STIPL_DIRECT = "https://stipldrive.ddns.net";
const STIPL_ENV = (import.meta.env.VITE_STIPL_BASE_URL || STIPL_DIRECT).replace(
  /\/+$/,
  "",
);
// "/stipl" is only a Vite dev-server proxy (npm run dev). The deployed site has no such path
// (it returned 404 for /stipl/home/UpdateFarmerBuff), so a build always calls the real STIPL host.
export const STIPL_BASE =
  !import.meta.env.DEV && STIPL_ENV.startsWith("/") ? STIPL_DIRECT : STIPL_ENV;

export const REPORT_CONFIG_URL =
  import.meta.env.VITE_REPORT_CONFIG_URL ||
  `${DPU_HOST}/api${DPU.userReportConfig}`;

export const MENU_URL =
  import.meta.env.VITE_MENU_URL ||
  "https://dpu.shivinfotech.co.in/api/Login/getmenu";

export const environment = {
  staticIP: STIPL_BASE,
};

export const REQUEST_TIMEOUT_MS = 90_000;

export const MAX_PARALLEL_REQUESTS = 12;

export const FRESH_FOR_MS = 5 * 60_000;

export const DATE_FORMAT = import.meta.env.VITE_API_DATE_FORMAT || "yyyy-MM-dd";

export const ALL_MILK_CODE = import.meta.env.VITE_ALL_MILK_CODE || "";

export const FARMER_MILK_CODES = (
  import.meta.env.VITE_FARMER_MILK_CODES || "C,B,M"
)
  .split(",")
  .map((c: string) => c.trim().toUpperCase())
  .filter(Boolean);

export const ENV_VLCC_IDS = import.meta.env.VITE_VLCC_IDS || "";
export const ENV_STATION_ID = import.meta.env.VITE_STATION_ID || "";
export const ENV_MCC_ID = import.meta.env.VITE_MCC_ID || "";

export const ENV_RATE_ID = import.meta.env.VITE_RATE_ID || "";

export const DEV_EMAIL = import.meta.env.DEV
  ? import.meta.env.VITE_DEV_EMAIL || ""
  : "";
export const DEV_PASSWORD = import.meta.env.DEV
  ? import.meta.env.VITE_DEV_PASSWORD || ""
  : "";

export const PORTAL_URL = (
  import.meta.env.VITE_PORTAL_URL ||
  "https://smartx.shivinfotech.co.in/prodigy/#"
).replace(/\/+$/, "");

export const SHOW_CUSTOMER_ID =
  (import.meta.env.VITE_SHOW_CUSTOMER_ID ?? "true").toString().toLowerCase() !==
  "false";

export const WARM_OTHER_CENTRES = false;

export const MAX_WARM_CENTRES = 40;