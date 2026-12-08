/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly DEV: boolean;
  readonly PROD: boolean;
  readonly MODE: string;
  readonly VITE_API_BASE_URL: string;
  readonly VITE_LOGIN_PATH: string;
  readonly VITE_DPU_MENU_URL?: string;
  readonly VITE_ENCRYPTION_KEY: string;
  readonly VITE_GATEWAY_PATH?: string;
  readonly VITE_REPORT_CONFIG_URL?: string;
  readonly VITE_API_DATE_FORMAT?: string;
  readonly VITE_ALL_MILK_CODE?: string;
  readonly VITE_VLCC_IDS?: string;
  readonly VITE_STATION_ID?: string;
  readonly VITE_CENTER_ID_FIELD?: string;
  readonly VITE_MENU_ONLY?: string;
  readonly VITE_MCC_ID?: string;
  readonly VITE_PORTAL_URL?: string;
  readonly VITE_CLEANING_REPORT_PATH?: string;
  readonly VITE_MILK_RECONCILIATION_PATH?: string;
  readonly VITE_EKO_CALIBRATION_PATH?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
