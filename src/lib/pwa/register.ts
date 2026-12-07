import { isPreviewHost } from "./hosts";

// The only place the share worker is registered. It exists so Android's Share menu can hand
// photos to Keeper; it caches nothing.

function allowed(): boolean {
  if (!import.meta.env.PROD) return false;
  if (window.self !== window.top) return false;
  if (isPreviewHost(window.location.hostname)) return false;
  return new URLSearchParams(window.location.search).get("sw") !== "off";
}

export async function registerShareWorker(): Promise<void> {
  if (!("serviceWorker" in navigator)) return;
  const base = import.meta.env.BASE_URL;
  const script = new URL(`${base}sw.js`, window.location.origin).href;
  try {
    if (allowed()) {
      await navigator.serviceWorker.register(script, { scope: base });
      return;
    }
    const registrations = await navigator.serviceWorker.getRegistrations();
    for (const r of registrations) {
      const worker = r.active ?? r.waiting ?? r.installing;
      if (worker?.scriptURL === script) await r.unregister();
    }
  } catch {
    /* sharing into Keeper is an extra: the app works without it */
  }
}
