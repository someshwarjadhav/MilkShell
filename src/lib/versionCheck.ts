declare const __BUILD_ID__: string;

const CURRENT = typeof __BUILD_ID__ === "undefined" ? "dev" : __BUILD_ID__;
const CHECK_EVERY_MS = 5 * 60 * 1000;
let updatePending = false;

async function checkForUpdate(): Promise<void> {
  if (CURRENT === "dev") return;
  try {
    const res = await fetch(
      `${import.meta.env.BASE_URL}version.json?t=${Date.now()}`,
      { cache: "no-store" },
    );
    if (!res.ok) return;
    const { buildId } = (await res.json()) as { buildId?: string };
    if (buildId && buildId !== CURRENT) updatePending = true;
  } catch {
    /* offline or server busy: try again later */
  }
}

function reloadFresh(): void {
  // Loop guard: never reload more than once per 30s.
  const last = Number(sessionStorage.getItem("smartx:reloadAt") || 0);
  if (Date.now() - last < 30_000) return;
  sessionStorage.setItem("smartx:reloadAt", String(Date.now()));
  window.location.reload();
}

export function startVersionCheck(): void {
  if (CURRENT === "dev") return;
  void checkForUpdate();
  setInterval(() => {
    if (!document.hidden) void checkForUpdate();
  }, CHECK_EVERY_MS);

  // Reload only at safe moments (returning to the tab, or moving to another page) so typed data isn't lost.
  document.addEventListener("visibilitychange", async () => {
    if (document.hidden) return;
    await checkForUpdate();
    if (updatePending) reloadFresh();
  });
  window.addEventListener("hashchange", () => {
    if (updatePending) reloadFresh();
  });

  // An old tab asking for a JS chunk that no longer exists on the server.
  window.addEventListener("vite:preloadError", (e) => {
    e.preventDefault();
    reloadFresh();
  });
}
