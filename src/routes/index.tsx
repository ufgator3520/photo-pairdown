import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from "react";

import { photosSearchUrl } from "@/lib/probe/photo-meta";
import { readPhoto, type PhotoResult, type Source } from "@/lib/probe/read-photo";
import { buildReport, bytes, when } from "@/lib/probe/report";

const DESCRIPTION =
  "Test page: pick photos and see what each file reveals, and whether anything links back to Google Photos.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Keeper · photo test" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Keeper · photo test" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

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

function Row({ label, value, tone }: { label: string; value: ReactNode; tone?: "ok" | "bad" }) {
  const color =
    tone === "ok" ? "text-success" : tone === "bad" ? "text-destructive" : "text-foreground";
  return (
    <tr className="border-b border-border last:border-0">
      <th
        scope="row"
        className="py-3 pr-4 text-left align-baseline text-sm font-normal text-muted-foreground"
      >
        {label}
      </th>
      <td className={`py-3 text-right align-baseline font-mono text-sm break-all ${color}`}>
        {value}
      </td>
    </tr>
  );
}

function PickButton({
  children,
  accept,
  quiet,
  disabled,
  onPick,
}: {
  children: ReactNode;
  accept: string;
  quiet?: boolean;
  disabled: boolean;
  onPick: (e: ChangeEvent<HTMLInputElement>) => void;
}) {
  return (
    <label
      className={`flex h-12 w-full cursor-pointer items-center justify-center rounded-lg px-4 text-sm font-medium focus-within:ring-3 focus-within:ring-ring ${
        quiet ? "bg-secondary text-secondary-foreground" : "bg-primary text-primary-foreground"
      } ${disabled ? "opacity-40" : ""}`}
    >
      {children}
      <input
        type="file"
        accept={accept}
        multiple
        className="sr-only"
        disabled={disabled}
        onChange={onPick}
      />
    </label>
  );
}

function Details({ summary, children }: { summary: string; children: ReactNode }) {
  return (
    <details className="rounded-lg bg-card px-4 py-3 text-sm">
      <summary className="text-muted-foreground">{summary}</summary>
      <div className="mt-2 font-mono text-xs break-all">{children}</div>
    </details>
  );
}

function Photo({ result, index }: { result: PhotoResult; index: number }) {
  const [thumbOk, setThumbOk] = useState(true);
  const m = result.meta;
  return (
    <article className="space-y-3" aria-label={`Photo ${index + 1}`}>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
        {thumbOk ? (
          <img
            src={result.thumb}
            alt=""
            onError={() => setThumbOk(false)}
            className="size-14 rounded-md object-cover"
          />
        ) : (
          <div className="grid size-14 place-items-center rounded-md bg-secondary text-[10px] text-muted-foreground">
            no preview
          </div>
        )}
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{result.name}</p>
          <p className="text-xs text-muted-foreground">Picked with the {result.source}</p>
        </div>
      </div>

      <table className="w-full rounded-lg bg-card">
        <tbody className="[&_td]:pr-4 [&_th]:pl-4">
          <Row label="File name" value={result.name} />
          <Row label="Size" value={bytes(result.size)} />
          <Row label="MIME type" value={result.type || "(empty)"} />
          <Row label="Last modified" value={when(result.lastModified)} />
          <Row label="Date taken" value={m?.dateTaken ?? "not in file"} />
          <Row label="Camera" value={m?.camera ?? "not in file"} />
          <Row
            label="GPS"
            value={m?.gps ? `${m.gps.lat.toFixed(5)}, ${m.gps.lon.toFixed(5)}` : "not in file"}
          />
          <Row
            label="Google Photos link in file"
            value={m && m.links.length > 0 ? m.links.map((t) => t.value).join(" ") : "none"}
            tone={m && m.links.length > 0 ? "ok" : "bad"}
          />
          <Row
            label="Other identifying tags"
            value={
              m && m.identifiers.length > 0
                ? m.identifiers.map((t) => `${t.name}: ${t.value}`).join(" · ")
                : "none"
            }
          />
        </tbody>
      </table>

      {result.error && (
        <p className="text-sm text-destructive">Photo details could not be read: {result.error}</p>
      )}

      <a
        href={photosSearchUrl(result.name)}
        target="_blank"
        rel="noreferrer"
        className="block rounded-lg bg-card px-4 py-3 text-sm underline underline-offset-4"
      >
        Try: search Google Photos for this file name
      </a>

      <Details summary="Raw File object">
        <ul className="space-y-1">
          {Object.entries(result.raw).map(([k, v]) => (
            <li key={k}>
              {k}: {v || "(empty)"}
            </li>
          ))}
        </ul>
      </Details>
      {m && m.tags.length > 0 && (
        <Details summary={`All ${m.tags.length} tags read from the photo`}>
          <ul className="space-y-1">
            {m.tags.map((t) => (
              <li key={`${t.group}.${t.name}`}>
                {t.group}.{t.name}: {t.value}
              </li>
            ))}
          </ul>
        </Details>
      )}
    </article>
  );
}

function Index() {
  const [results, setResults] = useState<PhotoResult[]>([]);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<"yes" | "manual" | null>(null);
  const live = useRef<PhotoResult[]>([]);
  live.current = results;

  useEffect(() => () => live.current.forEach((r) => URL.revokeObjectURL(r.thumb)), []);

  const pick = (source: Source) => async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const files = Array.from(input.files ?? []);
    if (files.length === 0) return;
    console.log("Keeper: input value", input.value, "files", input.files);
    setBusy(true);
    setCopied(null);
    results.forEach((r) => URL.revokeObjectURL(r.thumb));
    const next: PhotoResult[] = [];
    for (const [i, file] of files.entries()) next.push(await readPhoto(file, source, i));
    setResults(next);
    setBusy(false);
    input.value = ""; // so the same photos can be picked again
  };

  const report = buildReport(results, typeof navigator === "undefined" ? "" : navigator.userAgent);

  async function copy() {
    try {
      await navigator.clipboard.writeText(report);
      setCopied("yes");
    } catch {
      setCopied("manual");
    }
  }

  const withLink = results.filter((r) => (r.meta?.links.length ?? 0) > 0).length;

  return (
    <main className="mx-auto min-h-screen max-w-xl px-5 pt-10 pb-16">
      <header className="pb-8">
        <p className="text-xs font-medium tracking-widest text-muted-foreground uppercase">
          Keeper · photo test
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-balance">
          What does a picked photo tell us?
        </h1>
        <p className="mt-3 text-base text-muted-foreground">
          Pick a few photos from Google Photos. Everything stays on this device.
        </p>
      </header>

      <Section title="Pick photos">
        <PickButton accept="image/*" disabled={busy} onPick={pick("photo picker")}>
          Choose photos
        </PickButton>
        <PickButton
          accept=".jpg,.jpeg,.png,.webp,.heic,.heif,.avif,.gif,.dng"
          quiet
          disabled={busy}
          onPick={pick("file browser")}
        >
          Choose with the file browser instead
        </PickButton>
        <p className="text-sm text-muted-foreground">
          The two ways can hand over different file names and details, so try the same photo with
          both.
        </p>
        {busy && (
          <p role="status" className="text-sm text-muted-foreground">
            Reading photos…
          </p>
        )}
      </Section>

      {results.length > 0 && (
        <>
          <Section title="Can we link back?">
            {withLink > 0 ? (
              <p className="text-base leading-snug text-success">
                {withLink} of {results.length} files carry a Google Photos link.
              </p>
            ) : (
              <p className="text-base leading-snug">
                No file carries a Google Photos link. Tap “search Google Photos for this file name”
                under a photo to see whether the name alone finds it.
              </p>
            )}
          </Section>

          <Section title={`${results.length} ${results.length === 1 ? "file" : "files"}`}>
            <div className="space-y-10">
              {results.map((r, i) => (
                <Photo key={r.id} result={r} index={i} />
              ))}
            </div>
          </Section>

          <Section title="Report">
            <button
              type="button"
              onClick={() => void copy()}
              className="h-12 w-full rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground"
            >
              {copied === "yes" ? "Copied" : "Copy report"}
            </button>
            <p className="text-sm text-muted-foreground">
              The report includes file names and tags. Location is given only as present or absent.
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
        </>
      )}
    </main>
  );
}
