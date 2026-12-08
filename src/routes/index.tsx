import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from "react";

import { PhotoTest } from "@/components/keeper/PhotoTest";
import { LifetimeBadges } from "@/components/keeper/LifetimeBadges";
import { newlyEarnedBadges, type Badge } from "@/lib/keeper/badges";
import { NO_ZOOM, ZoomPane, type View } from "@/components/keeper/ZoomPane";
import { choose, start, type Choice, type Game } from "@/lib/keeper/game";
import { loadShots, releaseShots, type Shot } from "@/lib/keeper/load";
import { deleted, formatBytes, totals, type Cleanup, type Tally } from "@/lib/keeper/stats";
import { addCleanup, readCleanups } from "@/lib/keeper/stats-store";
import { registerShareWorker } from "@/lib/pwa/register";
import { openedByShare, takeSharedPhotos } from "@/lib/pwa/shared-photos";
import {
  formatTaken,
  fromNewest,
  googlePhotosSearch,
  instruction,
  ordinal,
} from "@/lib/keeper/timeline";

const DESCRIPTION =
  "Pick a few near-duplicate photos, tap the better one of each pair, and get a short list of the ones to delete.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Keeper · keep the best shot" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Keeper · keep the best shot" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

type Stage = "test" | "start" | "loading" | "compare" | "review" | "done" | "stats";

function Action({
  children,
  onClick,
  quiet,
}: {
  children: ReactNode;
  onClick: () => void;
  quiet?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-12 w-full rounded-lg px-4 text-sm font-medium ${
        quiet ? "bg-secondary text-secondary-foreground" : "bg-primary text-primary-foreground"
      }`}
    >
      {children}
    </button>
  );
}

function Page({ children }: { children: ReactNode }) {
  return <main className="mx-auto min-h-dvh max-w-xl px-5 pt-10 pb-10">{children}</main>;
}

function Figures({ title, tally }: { title: string; tally: Tally }) {
  return (
    <section className="rounded-lg bg-card p-5">
      <h2 className="text-sm text-muted-foreground">{title}</h2>
      <dl className="mt-4 grid grid-cols-2 gap-4">
        <div>
          <dd className="text-3xl font-semibold tracking-tight tabular-nums">{tally.photos}</dd>
          <dt className="mt-1 text-sm text-muted-foreground">
            {tally.photos === 1 ? "photo deleted" : "photos deleted"}
          </dt>
        </div>
        <div>
          <dd className="text-3xl font-semibold tracking-tight tabular-nums">
            {formatBytes(tally.bytes)}
          </dd>
          <dt className="mt-1 text-sm text-muted-foreground">space saved</dt>
        </div>
      </dl>
    </section>
  );
}

function Index() {
  const [stage, setStage] = useState<Stage>("start");
  const [shots, setShots] = useState<Shot[]>([]);
  const [history, setHistory] = useState<Game[]>([]);
  const [keep, setKeep] = useState<boolean[]>([]);
  const [views, setViews] = useState<[View, View]>([NO_ZOOM, NO_ZOOM]);
  const [together, setTogether] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [log, setLog] = useState<Cleanup[]>([]);
  const [unsaved, setUnsaved] = useState(false);
  const [newBadges, setNewBadges] = useState<Badge[]>([]);
  const live = useRef<Shot[]>([]);
  live.current = shots;

  useEffect(() => () => releaseShots(live.current), []);

  async function open(files: File[]) {
    if (files.length < 2) {
      setNotice("Pick at least two photos to compare.");
      setStage("start");
      return;
    }
    setNotice(null);
    setStage("loading");
    try {
      const next = await loadShots(files);
      releaseShots(live.current);
      setShots(next);
      setHistory([start(next.length)]);
      setViews([NO_ZOOM, NO_ZOOM]);
      setStage("compare");
    } catch {
      setNotice("Those photos could not be opened. Please try again.");
      setStage("start");
    }
  }

  function pick(e: ChangeEvent<HTMLInputElement>) {
    const input = e.currentTarget;
    const files = Array.from(input.files ?? []);
    input.value = ""; // so the same photos can be picked again
    if (files.length > 0) void open(files);
  }

  // Photos sent from Android's Share menu arrive here instead of through the picker.
  const openShared = useRef(open);
  openShared.current = open;
  useEffect(() => {
    void registerShareWorker();
    if (!openedByShare()) return;
    setStage("loading");
    void takeSharedPhotos().then((files) => {
      if (files.length > 0) {
        void openShared.current(files);
        return;
      }
      setNotice("The shared photos did not arrive. Share them again, or choose them here.");
      setStage("start");
    });
  }, []);

  function reset() {
    releaseShots(shots);
    setShots([]);
    setHistory([]);
    setStage("start");
  }

  function showStats() {
    setLog(readCleanups());
    setUnsaved(false);
    setNewBadges([]);
    setStage("stats");
  }

  // The batch is counted only here, once the user says the photos are really gone,
  // and then cleared so it cannot be counted twice.
  function confirmDeleted() {
    const tally = deleted(
      keep,
      shots.map((s) => s.size),
    );
    if (tally.photos > 0) {
      const result = addCleanup(tally, new Date());
      const before = totals(result.log.slice(0, -1), new Date()).lifetime;
      const after = totals(result.log, new Date()).lifetime;
      setNewBadges(newlyEarnedBadges(before, after));
      setLog(result.log);
      setUnsaved(!result.saved);
    } else {
      setLog(readCleanups());
      setUnsaved(false);
      setNewBadges([]);
    }
    releaseShots(shots);
    setShots([]);
    setHistory([]);
    setKeep([]);
    setStage("stats");
  }

  const game = history.at(-1);

  function decide(choice: Choice) {
    if (!game) return;
    const next = choose(game, choice);
    setHistory([...history, next]);
    if (next.done) {
      setKeep(shots.map((_, i) => next.keepers.includes(i)));
      setStage("review");
    }
  }

  function undo() {
    if (history.length > 1) setHistory(history.slice(0, -1));
    setStage("compare");
  }

  const zoom = (slot: 0 | 1) => (update: (v: View) => View) =>
    setViews(([a, b]) => {
      if (together) {
        const v = update(a);
        return [v, v];
      }
      return slot === 0 ? [update(a), b] : [a, update(b)];
    });

  if (stage === "test") return <PhotoTest onBack={() => setStage("start")} />;

  if (stage === "stats") {
    const now = new Date();
    const { month, lifetime } = totals(log, now);
    return (
      <Page>
        <h1 className="text-3xl font-semibold tracking-tight">Your cleanup</h1>
        <div className="mt-6 space-y-3">
          <Figures
            title={now.toLocaleDateString(undefined, { month: "long", year: "numeric" })}
            tally={month}
          />
          <Figures title="Lifetime" tally={lifetime} />
        </div>
        {unsaved && (
          <p role="alert" className="mt-4 text-sm text-destructive">
            This browser would not save your stats, so this batch will not be remembered.
          </p>
        )}
        <p className="mt-4 text-sm text-muted-foreground">
          Counted when you confirm a batch is deleted, from the size of the photos you picked. Saved
          on this device only.
        </p>
        <LifetimeBadges lifetime={lifetime} newlyEarned={newBadges} />
        <div className="mt-6">
          <Action onClick={() => setStage("start")}>New batch</Action>
        </div>
      </Page>
    );
  }

  if (stage === "start" || stage === "loading") {
    return (
      <Page>
        <div className="flex min-h-[70dvh] flex-col justify-center">
          <h1 className="text-4xl font-semibold tracking-tight">Keeper</h1>
          <p className="mt-3 text-base text-balance text-muted-foreground">
            Pick a few photos of the same moment. Tap the better one of each pair. Keep the best.
          </p>
          <div className="mt-10 space-y-4">
            {stage === "loading" ? (
              <p
                role="status"
                className="grid h-12 place-items-center text-sm text-muted-foreground"
              >
                Opening photos…
              </p>
            ) : (
              <label className="flex h-12 w-full cursor-pointer items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground focus-within:ring-3 focus-within:ring-ring">
                Choose photos
                <input type="file" accept="image/*" multiple className="sr-only" onChange={pick} />
              </label>
            )}
            {notice && (
              <p role="alert" className="text-sm text-destructive">
                {notice}
              </p>
            )}
            <p className="text-sm text-muted-foreground">
              Your photos stay on this device. Keeper never deletes anything.
            </p>
          </div>
        </div>
        <div className="flex gap-5">
          <button
            type="button"
            onClick={showStats}
            className="text-xs text-muted-foreground underline underline-offset-4"
          >
            Your stats
          </button>
          <button
            type="button"
            onClick={() => setStage("test")}
            className="text-xs text-muted-foreground underline underline-offset-4"
          >
            Photo test page
          </button>
        </div>
      </Page>
    );
  }

  const left = game ? shots[game.left] : undefined;
  const right = game ? shots[game.right] : undefined;

  if (stage === "compare" && game && left && right) {
    // Wide photos sit one above the other on an upright phone so each stays as large as possible.
    const stacked = left.landscape && right.landscape;
    return (
      <main className="mx-auto flex h-dvh max-w-3xl flex-col gap-3 px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center text-sm">
          <button
            type="button"
            onClick={history.length > 1 ? undo : reset}
            className="h-10 justify-self-start px-2 text-muted-foreground"
          >
            {history.length > 1 ? "Undo" : "Cancel"}
          </button>
          <p className="text-muted-foreground" aria-live="polite">
            {game.next - 1} of {game.count - 1}
          </p>
          <button
            type="button"
            aria-pressed={together}
            onClick={() => {
              setTogether(!together);
              setViews(([a]) => [a, a]);
            }}
            className={`h-10 justify-self-end px-2 ${together ? "text-foreground" : "text-muted-foreground"}`}
          >
            Zoom together: {together ? "on" : "off"}
          </button>
        </div>
        <div
          className={`flex min-h-0 flex-1 gap-2 ${stacked ? "flex-col landscape:flex-row" : ""}`}
        >
          <ZoomPane
            key={left.url}
            src={left.url}
            label="Choose the first photo"
            view={views[0]}
            onView={zoom(0)}
            onPick={() => decide("left")}
          />
          <ZoomPane
            key={right.url}
            src={right.url}
            label="Choose the second photo"
            view={views[1]}
            onView={zoom(1)}
            onPick={() => decide("right")}
          />
        </div>
        <p className="text-center text-sm text-muted-foreground">
          Tap the better photo. Pinch to zoom.
        </p>
        <Action quiet onClick={() => decide("both")}>
          Keep both
        </Action>
      </main>
    );
  }

  const newestFirst = shots.map((_, i) => i).reverse();
  const kept = keep.filter(Boolean).length;

  if (stage === "review") {
    return (
      <Page>
        <h1 className="text-3xl font-semibold tracking-tight">
          Keeping {kept} of {shots.length}
        </h1>
        <p className="mt-3 text-base text-muted-foreground">
          Tap a photo to change it. Nothing is final until you confirm.
        </p>
        <ul className="mt-6 grid grid-cols-2 gap-2">
          {newestFirst.map((i) => {
            const on = keep[i] ?? false;
            return (
              <li key={i}>
                <button
                  type="button"
                  aria-pressed={on}
                  aria-label={`${ordinal(fromNewest(i, shots.length))} photo`}
                  onClick={() => setKeep(keep.map((k, j) => (j === i ? !k : k)))}
                  className="relative block w-full overflow-hidden rounded-lg bg-card"
                >
                  <img
                    src={shots[i]?.thumb}
                    alt=""
                    className={`aspect-square w-full object-cover ${on ? "" : "opacity-30"}`}
                  />
                  <span
                    className={`absolute bottom-2 left-2 rounded-md px-2 py-1 text-xs font-medium ${
                      on
                        ? "bg-primary text-primary-foreground"
                        : "bg-background text-muted-foreground"
                    }`}
                  >
                    {on ? "Keep" : "Remove"}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <div className="mt-6 space-y-2">
          <Action onClick={() => setStage("done")}>Confirm</Action>
          <Action quiet onClick={undo}>
            Back to comparing
          </Action>
        </div>
      </Page>
    );
  }

  const newest = shots.at(-1);
  const day = formatTaken(newest?.taken ?? null)?.date;
  const photoSearch = googlePhotosSearch(newest?.taken ?? null);
  const toDelete = shots.length - kept;
  return (
    <Page>
      <h1 className="text-3xl font-semibold tracking-tight text-balance">{instruction(keep)}</h1>
      <p className="mt-3 text-base text-muted-foreground">
        Counted from the newest, the way Google Photos shows them{day ? `. Taken ${day}.` : "."}
      </p>
      <div className="mt-6">
        {photoSearch ? (
          <>
            <a
              href={photoSearch.url}
              target="_blank"
              rel="noreferrer"
              className="flex h-12 w-full items-center justify-center rounded-lg bg-primary px-4 text-center text-sm font-medium text-primary-foreground"
            >
              Find {day} in Google Photos
            </a>
            <p className="mt-3 text-sm text-muted-foreground">
              Opens photos from that date in Chrome. Long-press the first photo marked Delete below,
              tap the others, then tap Delete.
            </p>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            These photos have no readable date. Open Google Photos yourself and match the thumbnails
            below.
          </p>
        )}
      </div>
      <ol className="mt-6 divide-y divide-border rounded-lg bg-card px-4">
        {newestFirst.map((i) => {
          const on = keep[i] ?? false;
          const time = formatTaken(shots[i]?.taken ?? null)?.time;
          return (
            <li
              key={i}
              className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 py-3"
            >
              <img
                src={shots[i]?.thumb}
                alt=""
                className={`size-16 rounded-md object-cover ${on ? "opacity-40" : ""}`}
              />
              <div className="min-w-0">
                <p className="text-base font-medium">{ordinal(fromNewest(i, shots.length))}</p>
                <p className="font-mono text-xs text-muted-foreground">{time ?? "time unknown"}</p>
              </div>
              <p
                className={`text-sm font-medium ${on ? "text-muted-foreground" : "text-destructive"}`}
              >
                {on ? "Keep" : "Delete"}
              </p>
            </li>
          );
        })}
      </ol>
      <p className="mt-4 text-sm text-muted-foreground">
        Keeper has not deleted anything. Delete these in Google Photos yourself.
      </p>
      <div className="mt-6 space-y-2">
        <Action onClick={confirmDeleted}>{toDelete > 0 ? "I\u2019ve deleted them" : "Done"}</Action>
        <Action quiet onClick={() => setStage("review")}>
          Change choices
        </Action>
        <Action quiet onClick={reset}>
          New batch
        </Action>
      </div>
    </Page>
  );
}
