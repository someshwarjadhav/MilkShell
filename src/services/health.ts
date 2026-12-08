import { HEALTH_TIMEOUT_MS, HEALTH_URL } from '../config/maintenance';

/** fired when a sign-in attempt shows that the server is down; ServerGate then shows the maintenance page */
export const SERVER_DOWN_EVENT = 'smartx:server-down';

export function reportServerDown(): void {
  // someone whose own internet is off is not a server problem
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  window.dispatchEvent(new Event(SERVER_DOWN_EVENT));
}

/**
 * true  = the server answered (any answer), or the person is offline (that is not the server's fault)
 * false = the server could not be reached at all (stopped, not responding, timed out)
 * "no-cors" is used so the check never depends on the server's CORS rules; it only cares whether something answers.
 */
export async function isServerReachable(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), HEALTH_TIMEOUT_MS);
  try {
    await fetch(HEALTH_URL, { method: 'GET', mode: 'no-cors', cache: 'no-store', signal: controller.signal });
    return true;
  } catch {
    return false;
  } finally {
    window.clearTimeout(timer);
  }
}
