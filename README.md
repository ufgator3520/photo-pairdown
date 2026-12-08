# Keeper

Pick the keepers from a batch of near-duplicate photos. A mobile-first web app you can install
on Android Chrome.

- **Private.** Nothing is uploaded. Your photos are read on your phone, in your browser.
- **No account.** No Google sign-in, no API keys, no backend. Fork it and host it yourself.
- **Simple.** You choose a handful of photos of the same moment; that batch is the group.

## How to use it

1. Open the app in Chrome on Android. To install it, open Chrome's menu and choose
   **Add to Home screen** → **Install**.
2. Tap **Choose photos** and pick 2 or more photos of the same moment, straight from Google
   Photos. The batch you pick is the group; there is no automatic grouping.
   Or start in Google Photos: see **Share from Google Photos** below.
3. Two photos face each other, oldest first. **Tap the better one**: it stays and meets the next
   photo. **Keep both** when you cannot choose. **Undo** steps back. Pinch to zoom; with **Zoom
   together** on, both photos zoom and move as one.
4. Review: every photo is marked Keep or Remove. Tap a photo to change it, then **Confirm**.
   Nothing counts as rejected before this.
5. The last screen tells you what to delete, for example **"Keep the 3rd. Delete the 1st, 2nd
   and 4th."** Photos are counted from the newest, the way Google Photos shows a moment, and
   each one is listed with its thumbnail and the time it was taken. Tap **Find … in Google
   Photos** to search for the batch's date, then long-press the first photo marked Delete, tap
   the others and delete them yourself.
6. Back in Keeper, tap **I've deleted them**. That adds the batch to your stats: photos deleted
   and space saved, for this month and for all time. **Your stats** on the start screen shows
   them any time.

Keeper never changes or deletes your photos, and it keeps none of them: closing the page ends
the session. The only thing saved is your stats (a date, a photo count and a size per batch), in
this browser on this device. Clearing the site's data or switching phones starts them again.

### Share from Google Photos

Once Keeper is installed from a hosted copy, it appears in Android's Share menu.

1. In Google Photos, long-press a photo and select the rest of the batch.
2. Tap **Share**, then **Keeper** (under **More** if it is not in the first row).
3. Keeper opens with those photos already facing each other.

The photos are handed over on your phone; nothing is uploaded. Two things to know:

- Keeper only joins the Share menu when it is **installed** (not just opened in Chrome). If you
  installed it before this feature existed, remove it from the home screen and install it again.
- It does not work in a Lovable preview link, only on a hosted copy such as GitHub Pages.

**Returning to Google Photos.** Keeper cannot restore or change your original Google Photos
selection. On the last screen, **Find … in Google Photos** opens a search for the batch's date
in Chrome instead of dropping you at the top of the home page. Match the positions and times on
Keeper's last screen, long-press the first photo marked Delete, tap the others, then delete them.
If you instead press Android's **Back** button or switch apps, Google Photos may or may not still
have the batch selected; Keeper does not rely on that.

### Why there are no links to Google Photos

A photo handed over by Android's picker carries nothing that points back to Google Photos: the
file name is replaced, the modified date is the moment you picked it, and the location is
removed. Only the date taken and the camera survive. That is why Keeper names photos by their
place in the timeline instead. If you pick only some photos of a moment, count among the ones
you picked, using the times shown.

The **Photo test page** (linked at the bottom of the start screen) shows what your
own phone hands over: file name, size, type, dates, camera, GPS, every tag in the file and the
raw file properties, with a **Copy report** button.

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

- **Order:** [exifr](https://github.com/MikeKovarik/exifr) reads the date taken from each
  photo, in the browser, and photos are sorted by it.
- **Sharing:** the manifest's `share_target` posts the photos to `share-target`. A tiny service
  worker (`public/share-target.js`, loaded by the generated `sw.js`) answers that post, since a
  static host cannot, and passes the photos to the page in memory. It caches nothing.
- **Stats:** each confirmed batch is added to `localStorage` by `src/lib/keeper/stats-store.ts`.
  Space saved is the size of the files Keeper was given, which can differ a little from what
  Google Photos frees.
- **Code:** `src/lib/keeper/` holds the picking, timeline and stats rules, `src/routes/index.tsx` the
  screens, `src/components/keeper/ZoomPane.tsx` the zoomable photo, and `src/lib/probe/` with
  `src/components/keeper/PhotoTest.tsx` the test page.

## Limits to know about

- Tested target is Chrome on Android. Other browsers may work but are not the goal.
- HEIC photos usually cannot be shown by Chrome.
- Photos with no date taken are placed last, in the order they were picked.
- The installed app needs a connection to open: it does not work offline yet.
