// Turns the test results into plain text the user can paste. Leaves out file names and
// photo ids: only counts, timings and the shape of links.
import type { StorageInfo, WriteResult } from "./storage-probe";
import type { FullRead, ZipScan } from "./zip-probe";

export function bytes(n: number | null): string {
  if (n === null) return "unknown";
  if (n >= 2 ** 30) return `${(n / 2 ** 30).toFixed(2)} GB`;
  if (n >= 2 ** 20) return `${(n / 2 ** 20).toFixed(1)} MB`;
  if (n >= 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${n} B`;
}

export function duration(ms: number): string {
  if (ms >= 60000) return `${(ms / 60000).toFixed(1)} min`;
  if (ms >= 1000) return `${(ms / 1000).toFixed(1)} s`;
  return `${Math.round(ms)} ms`;
}

export function percent(part: number, whole: number): string {
  return whole === 0 ? "–" : `${Math.round((part / whole) * 100)}%`;
}

export function speed(n: number, ms: number): string {
  return ms > 0 ? `${(n / 2 ** 20 / (ms / 1000)).toFixed(0)} MB/s` : "–";
}

export type Crash = { phase: string; detail: string; file: string | null; at: number };

export function buildReport(input: {
  info: StorageInfo | null;
  scans: ZipScan[];
  reads: FullRead[];
  writes: WriteResult[];
  crash: Crash | null;
}): string {
  const { info, scans, reads, writes, crash } = input;
  const out: string[] = ["BEST SHOT · STEP 1 DEVICE TEST", new Date().toISOString(), ""];
  if (info) {
    out.push(
      "DEVICE",
      `Browser: ${info.userAgent}`,
      `Memory: ${info.deviceMemory ?? "unknown"} GB · cores: ${info.cores ?? "unknown"}`,
      `Installed app: ${info.installed ? "yes" : "no"}`,
      "",
    );
  }
  if (crash) {
    out.push(
      "PREVIOUS RUN DID NOT FINISH",
      `Stopped during: ${crash.phase} (${crash.detail})`,
      `At: ${new Date(crash.at).toISOString()}`,
      "",
    );
  }
  for (const s of scans) {
    const exts = Object.entries(s.extCounts)
      .map(([k, v]) => `${k} ${v}`)
      .join(", ");
    const keys = Object.entries(s.keyCounts)
      .map(([k, v]) => `${k} ${v}`)
      .join(", ");
    out.push(
      `ZIP · ${bytes(s.fileSize)}${s.zip64 ? " · zip64" : ""}`,
      `File list: ${s.entries} files in ${duration(s.directoryMs)}`,
      `Photos: ${s.images} (${bytes(s.imageBytes)}, largest ${bytes(s.largestImage)}) · videos: ${s.videos} · JSON: ${s.jsons} · other: ${s.others}`,
      `Photo types: ${exts || "none"}`,
      `Sidecars read: ${s.sidecars} in ${duration(s.sidecarMs)} · other JSON: ${s.otherJson}`,
      `With time taken: ${s.withTime} (${percent(s.withTime, s.sidecars)})`,
      `With Google Photos link: ${s.withPhotosUrl} (${percent(s.withPhotosUrl, s.sidecars)}) · other link: ${s.withOtherUrl}`,
      `Link shapes: ${s.urlShapes.join(", ") || "none"}`,
      `Sidecars matched to a photo: ${s.matched} · photos with a sidecar: ${s.imagesWithSidecar} of ${s.images} (${percent(s.imagesWithSidecar, s.images)})`,
      `Sidecar fields: ${keys || "none"}`,
      `Peak JS memory: ${bytes(s.peakHeap)}`,
      "Sample photos (type, size, position in zip, time, cached, displayed):",
      ...s.samples.map(
        (x) =>
          `  ${x.ext} ${bytes(x.size)} @${bytes(x.offset)} ${duration(x.ms)} cached=${x.cached ? "yes" : "no"} displayed=${x.decoded ? "yes" : "no"}${x.error ? ` (${x.error})` : ""}`,
      ),
      "",
    );
  }
  for (const r of reads) {
    out.push(
      `WHOLE-ZIP READ · ${bytes(r.totalBytes)}`,
      `Read ${bytes(r.bytes)} across ${r.entries} files in ${duration(r.ms)} (${speed(r.bytes, r.ms)})`,
      `Errors: ${r.errors}${r.firstError ? ` (first: ${r.firstError})` : ""} · peak JS memory: ${bytes(r.peakHeap)}`,
      "",
    );
  }
  if (info) {
    out.push(
      "STORAGE",
      `Allowed: ${bytes(info.quota)} · used: ${bytes(info.usage)}`,
      `Protected from clean-up: ${info.persisted === null ? "unknown" : info.persisted ? "yes" : "no"}`,
      `Private file storage (OPFS): ${info.opfs ? "yes" : "no"} · IndexedDB: ${info.indexedDb ? "yes" : "no"}`,
    );
  }
  for (const w of writes) {
    out.push(
      `Write test ${w.kind === "opfs" ? "OPFS" : "IndexedDB"}: ${bytes(w.written)} of ${bytes(w.target)} in ${duration(w.ms)} (${speed(w.written, w.ms)})${w.error ? ` · stopped by: ${w.error}` : " · no error"} · usage then: ${bytes(w.usageAfter)} of ${bytes(w.quotaAfter)}`,
    );
  }
  return out.join("\n").trim() + "\n";
}
