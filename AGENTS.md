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
- Zips are read only through zip.js `BlobReader`, imported with `await import()` inside the
  function that uses it. Why: never hold a multi-GB zip in memory, and keep it out of prerender.
- Zip, sidecar and storage logic lives in `src/lib/probe/`; `sidecar.ts` stays free of browser
  APIs so it is unit-tested in `src/test/`. Why: the screen stays thin and the parsing rules
  stay checkable.
- Installability is manifest-only (`public/manifest.webmanifest`); no service worker.
  Why: offline use has not been asked for.
- No analytics, remote fonts or third-party requests. Why: nothing about the user's photos
  leaves the device.
