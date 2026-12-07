# Keeper

Pick the keepers from a batch of near-duplicate photos. A mobile-first web app you can install
on Android Chrome.

- **Private.** Nothing is uploaded. Your photos are read on your phone, in your browser.
- **No account.** No Google sign-in, no API keys, no backend. Fork it and host it yourself.
- **Simple.** You choose a handful of photos of the same moment; that batch is the group.

## Status: photo test page

The app is being built in steps. Right now it is a small test page that answers one question on
a real phone before the rest is built: **does a photo picked from Google Photos carry anything
that links back to the original?**

Pick photos and, for each file, the page shows:

- file name, size, MIME type and last-modified date
- date taken, camera and GPS position, when the photo holds them
- whether any tag inside the file is a Google Photos link, and any other identifying tags
- every property the browser exposes on the file, and every tag that was read (also logged to
  the browser console)
- a link that searches Google Photos for the file name, to try by hand

There are two pick buttons, because Android can hand over different file names and details
depending on the picker: **Choose photos** opens the photo picker, **Choose with the file
browser instead** opens the file browser.

**Copy report** puts the results on your clipboard as plain text. It includes file names and
tags; location is given only as present or absent.

### Planned (not built yet)

- Two photos side by side: tap the winner, the winner faces the next photo. More than one keeper
  is allowed.
- A final review and confirm; nothing counts as rejected before that.
- The rejected photos as a list: Google Photos links if the test shows they are possible,
  otherwise thumbnails and file names so you can find and delete them yourself.

The app never changes or deletes your photos.

## How to use it

1. Open the app in Chrome on Android. To install it, open Chrome's menu and choose
   **Add to Home screen** → **Install**.
2. Tap **Choose photos** and pick a few photos.
3. Read the results, then **Copy report** if you want to share them.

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

- **Photo details:** [exifr](https://github.com/MikeKovarik/exifr) reads EXIF, GPS, XMP and IPTC
  tags from the picked file, in the browser.
- **Code:** `src/lib/probe/` holds the reading and report logic, `src/routes/index.tsx` the
  screen.

## Limits to know about

- Tested target is Chrome on Android. Other browsers may work but are not the goal.
- HEIC photos usually cannot be previewed by Chrome; their details are still read.
- Android's photo picker may remove the location from photos before the app sees them.
- The installed app needs a connection to open: it does not work offline yet.
