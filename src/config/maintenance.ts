import { DPU_HOST } from '../services/http/dpuEndpoints';

/**
 * Maintenance page = shown automatically when the SmartX login server is down.
 * Nothing to switch on or off by hand.
 */

/** the address that is pinged to find out whether the server is up (same server the sign-in uses) */
export const HEALTH_URL = `${DPU_HOST}/api/login/userlogin`;

/** how long one check may take before the server is called down */
export const HEALTH_TIMEOUT_MS = 8_000;

/** while the maintenance page is open, the server is checked again this often, and the login page comes back by itself */
export const HEALTH_RECHECK_MS = 15_000;

/**
 * Testing: open the site with ?maintenance=1 (e.g. http://localhost:5173/prodigy/?maintenance=1)
 * to see the maintenance page without stopping any server.
 */
export function isMaintenancePreview(): boolean {
  try {
    return new URLSearchParams(window.location.search).has('maintenance');
  } catch {
    return false;
  }
}
