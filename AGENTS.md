<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- The app is a static site with no server code: no server functions, server routes or backend
  calls. Why: it must run from GitHub Pages and any fork.
- `/` is prerendered (vite.config.ts) and every public URL is built from
  `import.meta.env.BASE_URL` or is relative. Why: forks are served from `/<repo-name>/`.
- Photos come from a file input or from Android's Share menu (both end in the same `open(files)`
  in `src/routes/index.tsx`); metadata is read with `exifr`, imported with
  `await import()` inside the function that uses it. Why: keep it out of prerender.
- Picking and timeline rules live in `src/lib/keeper/` (`game.ts`, `timeline.ts`) and the test
  page's metadata rules in `src/lib/probe/photo-meta.ts`; these stay free of browser APIs and are
  unit-tested in `src/test/`. Why: the screens stay thin and the rules stay checkable.
- The app is the single route `/`; other screens (the photo test included) are views inside it.
  Why: a second prerendered route failed with a redirect loop, and GitHub Pages serves only
  prerendered files.
- Lists show the small copies made in `src/lib/keeper/load.ts`; only the two compared photos use
  the full files. Why: a dozen 10 MB photos decoded at once can crash a phone browser.
- A session's photos are held in memory only. The one thing saved is the cleanup record (date,
  photo count, bytes per confirmed batch) in localStorage, read and written only through
  `src/lib/keeper/stats-store.ts` from event handlers; its rules are in `stats.ts`. Why: stats
  must survive visits, but there is no backend and nothing about the photos may be kept.
- The only service worker is the generated `sw.js` (vite-plugin-pwa `generateSW` in
  vite.config.ts) that loads `public/share-target.js`; it caches nothing and is registered only by
  `src/lib/pwa/register.ts`, never in dev, an iframe or a Lovable preview. Why: a static host
  cannot answer the Share menu's form post, and offline use has not been asked for.
- Shared photos pass from the worker to the page by message, held in memory, never in a cache or
  IndexedDB. Why: nothing is stored.
- No analytics, remote fonts or third-party requests. Why: nothing about the user's photos
  leaves the device.
- Lifetime badge rules are browser-free in `src/lib/keeper/badges.ts` and derive from cleanup
  totals, with no separate saved badge state. Why: existing records earn badges automatically.
