// Loaded by the generated service worker (see vite.config.ts).
// Android's Share menu sends the chosen photos to "share-target" as a form post. A static host
// cannot answer a post, so it is answered here: the photos are held in memory, the app is
// opened, and the photos are handed to it once it asks. Nothing is stored or sent anywhere.

let shared = null;

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "POST") return;
  if (!new URL(event.request.url).pathname.endsWith("/share-target")) return;
  shared = event.request
    .formData()
    .then((form) => form.getAll("photos").filter((entry) => entry instanceof File))
    .catch(() => []);
  // Relative to this worker, so it also works from a sub-folder.
  event.respondWith(Response.redirect("./?shared", 303));
  event.waitUntil(shared);
});

self.addEventListener("message", (event) => {
  if (event.data !== "keeper-share-ready" || !event.source) return;
  const waiting = shared ?? Promise.resolve([]);
  shared = null;
  const source = event.source;
  event.waitUntil(
    waiting.then((files) => source.postMessage({ type: "keeper-shared-photos", files })),
  );
});
