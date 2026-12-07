import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { buildReport, bytes, duration, percent, speed, type Crash } from "@/lib/probe/report";
import {
  requestPersist,
  storageInfo,
  writeTest,
  type StorageInfo,
  type WriteKind,
  type WriteResult,
} from "@/lib/probe/storage-probe";
import {
  readWholeZip,
  scanZip,
  type FullRead,
  type Progress,
  type ZipScan,
} from "@/lib/probe/zip-probe";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Best Shot · device test" },
      {
        name: "description",
        content:
          "Step 1 test: can this phone stream Google Takeout zips, find Google Photos links and cache photos?",
      },
      { property: "og:title", content: "Best Shot · device test" },
      {
        property: "og:description",
        content:
          "Step 1 test: can this phone stream Google Takeout zips, find Google Photos links and cache photos?",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

const CHECKPOINT = "best-shot:probe-checkpoint";
const TARGETS = [
  { label: "256 MB", value: 256 * 2 ** 20 },
  { label: "1 GB", value: 2 ** 30 },
  { label: "4 GB", value: 4 * 2 ** 30 },
];

type Job = "scan" | "read" | WriteKind;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-border py-6">
      <h2 className="text-xs font-medium tracking-widest text-muted-foreground uppercase">
        {title}
      </h2>
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

function Rows({ children }: { children: ReactNode }) {
  return <dl className="divide-y divide-border rounded-lg bg-card px-4">{children}</dl>;
}

function Row({ label, value, tone }: { label: string; value: ReactNode; tone?: "ok" | "bad" }) {
  const color =
    tone === "ok" ? "text-success" : tone === "bad" ? "text-destructive" : "text-foreground";
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-4 py-3">
      <dt className="min-w-0 text-sm text-muted-foreground">{label}</dt>
      <dd className={`max-w-[60vw] text-right font-mono text-sm break-words ${color}`}>{value}</dd>
    </div>
  );
}

function Button({
  children,
  onClick,
  disabled,
  quiet,
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  quiet?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`h-12 w-full rounded-lg px-4 text-sm font-medium disabled:opacity-40 ${
        quiet ? "bg-secondary text-secondary-foreground" : "bg-primary text-primary-foreground"
      }`}
    >
      {children}
    </button>
  );
}

function Verdict({ tone, children }: { tone: "ok" | "bad"; children: ReactNode }) {
  return (
    <p className={`text-base leading-snug ${tone === "ok" ? "text-success" : "text-destructive"}`}>
      {children}
    </p>
  );
}

function ZipResult({ scan, read }: { scan: ZipScan; read: FullRead | undefined }) {
  const deepest = scan.samples.reduce((m, s) => Math.max(m, s.offset), 0);
  const failed = scan.samples.filter((s) => !s.cached && s.error && !s.error.startsWith("cannot"));
  const undisplayable = [
    ...new Set(scan.samples.filter((s) => !s.decoded && s.cached).map((s) => s.ext)),
  ];
  return (
    <div className="space-y-4">
      <p className="truncate text-sm text-muted-foreground">{scan.fileName}</p>
      {failed.length === 0 ? (
        <Verdict tone="ok">
          Opened without trouble. Photos were pulled from as deep as {bytes(deepest)} into the file.
        </Verdict>
      ) : (
        <Verdict tone="bad">
          {failed.length} of {scan.samples.length} sample photos could not be read.
        </Verdict>
      )}
      <Rows>
        <Row label="Zip size" value={`${bytes(scan.fileSize)}${scan.zip64 ? " · zip64" : ""}`} />
        <Row label="File list read in" value={duration(scan.directoryMs)} />
        <Row label="Photos" value={`${scan.images} · ${bytes(scan.imageBytes)}`} />
        <Row label="Largest photo" value={bytes(scan.largestImage)} />
        <Row
          label="Photo types"
          value={
            Object.entries(scan.extCounts)
              .map(([k, v]) => `${k} ${v}`)
              .join(", ") || "none"
          }
        />
        <Row label="Videos / other files" value={`${scan.videos} / ${scan.others}`} />
        <Row
          label="Samples cached / shown"
          value={`${scan.samples.filter((s) => s.cached).length} / ${scan.samples.filter((s) => s.decoded).length} of ${scan.samples.length}`}
          tone={scan.samples.every((s) => s.decoded) ? "ok" : "bad"}
        />
        {undisplayable.length > 0 && (
          <Row label="Types this browser cannot show" value={undisplayable.join(", ")} tone="bad" />
        )}
        <Row label="Peak memory in use" value={bytes(scan.peakHeap)} />
        {read && (
          <>
            <Row
              label="Whole zip read"
              value={`${bytes(read.bytes)} in ${duration(read.ms)} · ${speed(read.bytes, read.ms)}`}
              tone={read.errors === 0 && read.bytes === read.totalBytes ? "ok" : "bad"}
            />
            <Row
              label="Read errors"
              value={read.errors === 0 ? "none" : `${read.errors} · ${read.firstError ?? ""}`}
              tone={read.errors === 0 ? "ok" : "bad"}
            />
            <Row label="Peak memory, whole read" value={bytes(read.peakHeap)} />
          </>
        )}
      </Rows>
      {scan.thumbs.length > 0 && (
        <div className="grid grid-cols-4 gap-1">
          {scan.thumbs.map((src) => (
            <img
              key={src}
              src={src}
              alt="Sample photo read back from the cache"
              loading="lazy"
              className="aspect-square w-full rounded-sm object-cover"
            />
          ))}
        </div>
      )}
    </div>
  );
}

function LinksResult({ scan }: { scan: ZipScan }) {
  const share = scan.sidecars === 0 ? 0 : scan.withPhotosUrl / scan.sidecars;
  return (
    <div className="space-y-4">
      <p className="truncate text-sm text-muted-foreground">{scan.fileName}</p>
      {scan.sidecars === 0 ? (
        <Verdict tone="bad">No photo details files were found in this zip.</Verdict>
      ) : share > 0.95 ? (
        <Verdict tone="ok">
          Google Photos links are included. Tap one below to check it opens your photo.
        </Verdict>
      ) : share > 0 ? (
        <Verdict tone="bad">Only some photos have a Google Photos link.</Verdict>
      ) : (
        <Verdict tone="bad">
          No Google Photos links found. The app would fall back to a list of filenames.
        </Verdict>
      )}
      <Rows>
        <Row label="Details files read" value={`${scan.sidecars} in ${duration(scan.sidecarMs)}`} />
        <Row
          label="With a Google Photos link"
          value={`${scan.withPhotosUrl} · ${percent(scan.withPhotosUrl, scan.sidecars)}`}
          tone={share > 0.95 ? "ok" : "bad"}
        />
        {scan.withOtherUrl > 0 && (
          <Row label="With another kind of link" value={scan.withOtherUrl} />
        )}
        <Row
          label="With time taken"
          value={`${scan.withTime} · ${percent(scan.withTime, scan.sidecars)}`}
          tone={scan.withTime === scan.sidecars && scan.sidecars > 0 ? "ok" : "bad"}
        />
        <Row
          label="Photos matched to their details"
          value={`${scan.imagesWithSidecar} of ${scan.images} · ${percent(scan.imagesWithSidecar, scan.images)}`}
        />
        <Row label="Other JSON files" value={scan.otherJson} />
      </Rows>
      {scan.urlExamples.length > 0 && (
        <ul className="divide-y divide-border rounded-lg bg-card px-4">
          {scan.urlExamples.map((url, i) => (
            <li key={url}>
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="block py-3 text-sm underline underline-offset-4"
              >
                Open example photo {i + 1} in Google Photos
              </a>
            </li>
          ))}
        </ul>
      )}
      {scan.unmatchedExamples.length > 0 && (
        <details className="rounded-lg bg-card px-4 py-3 text-sm">
          <summary className="text-muted-foreground">Details files with no matching photo</summary>
          <ul className="mt-2 space-y-1 font-mono text-xs break-all">
            {scan.unmatchedExamples.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </details>
      )}
      {scan.sampleJson && (
        <details className="rounded-lg bg-card px-4 py-3 text-sm">
          <summary className="text-muted-foreground">One details file, as found</summary>
          <pre className="mt-2 overflow-x-auto font-mono text-xs">{scan.sampleJson}</pre>
        </details>
      )}
    </div>
  );
}

function Index() {
  const [files, setFiles] = useState<File[]>([]);
  const [scans, setScans] = useState<ZipScan[]>([]);
  const [reads, setReads] = useState<FullRead[]>([]);
  const [writes, setWrites] = useState<WriteResult[]>([]);
  const [info, setInfo] = useState<StorageInfo | null>(null);
  const [target, setTarget] = useState(2 ** 30);
  const [job, setJob] = useState<Job | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [crash, setCrash] = useState<Crash | null>(null);
  const [copied, setCopied] = useState<"yes" | "manual" | null>(null);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => {
    void storageInfo().then(setInfo);
    try {
      const raw = localStorage.getItem(CHECKPOINT);
      if (raw) setCrash(JSON.parse(raw) as Crash);
    } catch {
      /* no checkpoint */
    }
  }, []);

  // Runs one job with a stop button, a screen wake lock and a checkpoint that survives a crash.
  async function run(
    kind: Job,
    work: (signal: AbortSignal, note: (p: Progress, file: string | null) => void) => Promise<void>,
  ) {
    const controller = new AbortController();
    abort.current = controller;
    setJob(kind);
    setError(null);
    setCopied(null);
    let lock: WakeLockSentinel | null = null;
    try {
      lock = await navigator.wakeLock.request("screen");
    } catch {
      /* the screen may sleep; the test still runs */
    }
    const note = (p: Progress, file: string | null) => {
      setProgress(p);
      const mark: Crash = { phase: p.phase, detail: p.detail, file, at: Date.now() };
      localStorage.setItem(CHECKPOINT, JSON.stringify(mark));
    };
    try {
      await work(controller.signal, note);
    } catch (e) {
      if (!controller.signal.aborted) {
        setError(e instanceof Error ? `${e.name}: ${e.message}` : String(e));
      }
    } finally {
      localStorage.removeItem(CHECKPOINT);
      void lock?.release();
      setJob(null);
      setProgress(null);
      void storageInfo().then(setInfo);
    }
  }

  const runScan = () =>
    run("scan", async (signal, note) => {
      scans.forEach((s) => s.thumbs.forEach((u) => URL.revokeObjectURL(u)));
      setScans([]);
      setReads([]);
      for (const file of files) {
        const scan = await scanZip(file, (p) => note(p, file.name), signal);
        setScans((prev) => [...prev, scan]);
      }
    });

  const runRead = () =>
    run("read", async (signal, note) => {
      setReads([]);
      for (const file of files) {
        const read = await readWholeZip(file, (p) => note(p, file.name), signal);
        setReads((prev) => [...prev, read]);
      }
    });

  const runWrite = (kind: WriteKind) =>
    run(kind, async (signal, note) => {
      const phase = kind === "opfs" ? "Writing to file storage" : "Writing to IndexedDB";
      const result = await writeTest(
        kind,
        target,
        (written) =>
          note(
            { phase, detail: `${bytes(written)} of ${bytes(target)}`, fraction: written / target },
            null,
          ),
        signal,
      );
      setWrites((prev) => [...prev.filter((w) => w.kind !== kind), result]);
    });

  const report = buildReport({ info, scans, reads, writes, crash });
  const hasResults = scans.length > 0 || writes.length > 0 || crash !== null;

  async function copy() {
    try {
      await navigator.clipboard.writeText(report);
      setCopied("yes");
    } catch {
      setCopied("manual");
    }
  }

  const busy = job !== null;

  return (
    <main className="mx-auto min-h-screen max-w-xl px-5 pt-10 pb-16">
      <header className="pb-8">
        <p className="text-xs font-medium tracking-widest text-muted-foreground uppercase">
          Best Shot · Step 1
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-balance">
          Can this phone handle your Takeout?
        </h1>
        <p className="mt-3 text-base text-muted-foreground">
          Three quick tests. Everything stays on this device.
        </p>
      </header>

      {crash && (
        <div className="mb-6 space-y-3 rounded-lg border border-destructive p-4">
          <p className="text-sm text-destructive">
            The last test did not finish. It stopped during “{crash.phase}” ({crash.detail}). That
            usually means the browser ran out of memory or the page was closed.
          </p>
          <Button
            quiet
            onClick={() => {
              localStorage.removeItem(CHECKPOINT);
              setCrash(null);
            }}
          >
            Dismiss
          </Button>
        </div>
      )}

      <Section title="1 · Takeout zip">
        <label className="flex h-12 w-full cursor-pointer items-center justify-center rounded-lg bg-secondary px-4 text-sm font-medium text-secondary-foreground focus-within:ring-3 focus-within:ring-ring">
          {files.length === 0 ? "Choose zip files" : "Choose different zip files"}
          <input
            type="file"
            accept=".zip,application/zip"
            multiple
            className="sr-only"
            disabled={busy}
            onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
          />
        </label>
        {files.length > 0 && (
          <ul className="space-y-1 text-sm text-muted-foreground">
            {files.map((f) => (
              <li key={f.name} className="grid grid-cols-[minmax(0,1fr)_auto] gap-4">
                <span className="truncate">{f.name}</span>
                <span className="font-mono">{bytes(f.size)}</span>
              </li>
            ))}
          </ul>
        )}
        <Button onClick={runScan} disabled={busy || files.length === 0}>
          Run zip test
        </Button>
        {scans.length > 0 && (
          <Button quiet onClick={runRead} disabled={busy}>
            Read every byte of the zip (slow)
          </Button>
        )}
        {scans.map((s) => (
          <ZipResult
            key={s.fileName}
            scan={s}
            read={reads.find((r) => r.fileName === s.fileName)}
          />
        ))}
      </Section>

      <Section title="2 · Google Photos links">
        {scans.length === 0 ? (
          <p className="text-sm text-muted-foreground">Filled in by the zip test.</p>
        ) : (
          scans.map((s) => <LinksResult key={s.fileName} scan={s} />)
        )}
      </Section>

      <Section title="3 · Storage">
        {info && (
          <Rows>
            <Row label="Space this browser allows" value={bytes(info.quota)} />
            <Row label="Used now" value={bytes(info.usage)} />
            <Row
              label="Private file storage (OPFS)"
              value={info.opfs ? "available" : "not available"}
              tone={info.opfs ? "ok" : "bad"}
            />
            <Row
              label="IndexedDB"
              value={info.indexedDb ? "available" : "not available"}
              tone={info.indexedDb ? "ok" : "bad"}
            />
            <Row
              label="Protected from automatic clean-up"
              value={info.persisted === null ? "unknown" : info.persisted ? "yes" : "no"}
            />
            <Row
              label="Device memory"
              value={info.deviceMemory ? `${info.deviceMemory} GB` : "unknown"}
            />
            <Row label="Opened as installed app" value={info.installed ? "yes" : "no"} />
          </Rows>
        )}
        {info && info.persisted === false && (
          <Button
            quiet
            disabled={busy}
            onClick={() => void requestPersist().then(() => storageInfo().then(setInfo))}
          >
            Ask to protect stored data
          </Button>
        )}
        <div>
          <p className="text-sm text-muted-foreground">
            Write test: fills storage up to this size, then deletes it again.
          </p>
          <div
            className="mt-3 grid grid-cols-3 gap-2"
            role="radiogroup"
            aria-label="Write test size"
          >
            {TARGETS.map((t) => (
              <button
                key={t.value}
                type="button"
                role="radio"
                aria-checked={target === t.value}
                disabled={busy}
                onClick={() => setTarget(t.value)}
                className={`h-11 rounded-lg border text-sm font-medium disabled:opacity-40 ${
                  target === t.value
                    ? "border-primary text-foreground"
                    : "border-border text-muted-foreground"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button quiet onClick={() => runWrite("opfs")} disabled={busy || !info?.opfs}>
            Test file storage
          </Button>
          <Button quiet onClick={() => runWrite("idb")} disabled={busy || !info?.indexedDb}>
            Test IndexedDB
          </Button>
        </div>
        {writes.length > 0 && (
          <Rows>
            {writes.map((w) => (
              <Row
                key={w.kind}
                label={w.kind === "opfs" ? "File storage write" : "IndexedDB write"}
                value={
                  <>
                    {bytes(w.written)} · {speed(w.written, w.ms)}
                    {w.error && <span className="block">{w.error}</span>}
                  </>
                }
                tone={w.error === null && w.written >= w.target ? "ok" : "bad"}
              />
            ))}
          </Rows>
        )}
      </Section>

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-destructive p-4 text-sm text-destructive"
        >
          The test stopped with an error: {error}
        </p>
      )}

      {hasResults && !busy && (
        <Section title="Report">
          <Button onClick={() => void copy()}>{copied === "yes" ? "Copied" : "Copy report"}</Button>
          <p className="text-sm text-muted-foreground">
            The report holds counts and timings only: no file names and no photo links.
          </p>
          {copied === "manual" && (
            <textarea
              readOnly
              value={report}
              aria-label="Report text"
              rows={12}
              onFocus={(e) => e.currentTarget.select()}
              className="w-full rounded-lg border border-border bg-card p-3 font-mono text-xs"
            />
          )}
        </Section>
      )}

      {busy && progress && (
        <div
          role="status"
          className="fixed inset-x-0 bottom-0 border-t border-border bg-background px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
        >
          <div className="mx-auto grid max-w-xl grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{progress.phase}</p>
              <p className="truncate font-mono text-xs text-muted-foreground">{progress.detail}</p>
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-secondary">
                <div
                  className="h-full bg-primary"
                  style={{ width: `${Math.round((progress.fraction ?? 0) * 100)}%` }}
                />
              </div>
            </div>
            <button
              type="button"
              onClick={() => abort.current?.abort()}
              className="h-11 rounded-lg bg-secondary px-4 text-sm font-medium text-secondary-foreground"
            >
              Stop
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
