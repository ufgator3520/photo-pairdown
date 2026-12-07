// Collects the photos Android's Share menu handed to the share worker (public/share-target.js).

export function openedByShare(): boolean {
  return new URLSearchParams(window.location.search).has("shared");
}

/** Resolves with the shared photos, or an empty list when none arrive. */
export async function takeSharedPhotos(): Promise<File[]> {
  // Drop the marker so a reload does not ask again.
  window.history.replaceState(null, "", window.location.pathname);
  if (!("serviceWorker" in navigator)) return [];
  const worker = navigator.serviceWorker.controller;
  if (!worker) return [];
  return new Promise<File[]>((resolve) => {
    const finish = (files: File[]) => {
      window.clearTimeout(timer);
      navigator.serviceWorker.removeEventListener("message", onMessage);
      resolve(files);
    };
    const onMessage = (event: MessageEvent) => {
      const data = event.data as { type?: unknown; files?: unknown } | null;
      if (data?.type !== "keeper-shared-photos") return;
      const files = Array.isArray(data.files) ? data.files : [];
      finish(files.filter((f): f is File => f instanceof File));
    };
    const timer = window.setTimeout(() => finish([]), 10_000);
    navigator.serviceWorker.addEventListener("message", onMessage);
    worker.postMessage("keeper-share-ready");
  });
}
