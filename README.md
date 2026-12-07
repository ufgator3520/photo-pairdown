# Best Shot

Clean up near-duplicate photos from a Google Takeout export by choosing the best shot in each
group. A mobile-first web app you can install on Android Chrome.

- **Private.** Nothing is uploaded. Your zips are read on your phone, in your browser.
- **No account.** No Google sign-in, no API keys, no backend. Fork it and host it yourself.
- **Built for big exports.** Takeout zips of 2–4 GB are streamed from disk, never loaded whole
  into memory.

## Status: Step 1, device test

The app is being built in steps. Right now it is a small prototype that answers three questions
on a real phone before the rest is built:

| Test | What it does | What it tells you |
| --- | --- | --- |
| 1 · Takeout zip | Reads the zip's file list, then pulls 8 photos from across the file (including the one stored deepest), saves them to the browser's storage, reads them back and shows them. Optionally reads every byte of the zip. | Whether a multi-GB zip can be streamed without the browser crashing, how fast, and which photo types the browser can show. |
| 2 · Google Photos links | Reads every JSON "sidecar" file in the zip. | How many photos have a time taken and a `photos.google.com` link, with example links to tap. |
| 3 · Storage | Shows how much space the browser allows, then (on request) writes 256 MB, 1 GB or 4 GB to OPFS or IndexedDB and deletes it again. | Real storage limits on the device. |

If a test crashes the browser, reopen the app: it shows what it was doing when it stopped.

**Copy report** puts the results on your clipboard as plain text. The report holds counts and
timings only: no file names and no photo links.

### Planned (not built yet)

- Group photos taken within a few seconds of each other.
- Compare two photos side by side, tap the winner, pinch to zoom (optionally in sync).
- Summary of everything kept, a final confirm, then a list of links to the rejected photos in
  Google Photos so you can delete them there yourself.

## How to use it

1. Export your library at [takeout.google.com](https://takeout.google.com): choose **Google
   Photos** only, file type **.zip**. Download the zip parts to your phone.
2. Open the app in Chrome on Android. To install it, open Chrome's menu and choose
   **Add to Home screen** → **Install**.
3. Tap **Choose zip files**, pick one or more parts, then **Run zip test**.
4. Run the storage tests if you like, then **Copy report**.

The app can only delete what it stored itself. It never changes your zips or your Google Photos
library.

## Host your own copy on GitHub Pages

1. Fork this repository.
2. In your fork: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Push to `main` (or run the **Deploy to GitHub Pages** workflow by hand). Your copy appears at
   `https://<your-user>.github.io/<repo-name>/`.

There is nothing to configure: no keys, no accounts. The workflow sets the sub-folder
(`BASE_PATH`) from the repository name.

## Run it locally

Needs [Bun](https://bun.sh).

```sh
bun install
bun run dev      # development server
bun run test     # unit tests
bun run build    # static site in dist/client
```

To build for a sub-folder: `BASE_PATH=/my-repo/ bun run build`. Only `dist/client` needs to be
hosted; any static host works.

## How it works

- **Zip reading:** [zip.js](https://gildas-lormeau.github.io/zip.js/) with `BlobReader`. The
  browser hands the app a reference to the file; zip.js asks for small byte ranges as needed.
- **Sidecars:** Takeout puts a JSON file next to each photo (`IMG.jpg.json` or
  `IMG.jpg.supplemental-metadata.json`, sometimes cut short). The app reads `photoTakenTime` and
  `url` from it.
- **Cache:** extracted photos go to the Origin Private File System (OPFS), storage that only
  this site can see.
- **Code:** `src/lib/probe/` holds the tests, `src/routes/index.tsx` the screen.

## Limits to know about

- Tested target is Chrome on Android. Other browsers may work but are not the goal.
- HEIC photos usually cannot be shown by Chrome; the zip test reports this.
- Videos are counted and otherwise ignored.
- The installed app needs a connection to open: it does not work offline yet.
