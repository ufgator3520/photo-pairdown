// Reads a Takeout zip straight from disk with zip.js + BlobReader: only the byte ranges
// being read are in memory, never the whole file.
import type { FileEntry } from "@zip.js/zip.js";

import { classify, extOf, isPhotosUrl, maskUrl, parseSidecar, sidecarTargets } from "./sidecar";

export type Progress = { phase: string; detail: string; fraction: number | null };
type OnProgress = (p: Progress) => void;

export type SampleResult = {
  ext: string;
  size: number;
  offset: number;
  ms: number;
  cached: boolean;
  decoded: boolean;
  error: string | null;
};

export type ZipScan = {
  fileName: string;
  fileSize: number;
  directoryMs: number;
  entries: number;
  images: number;
  videos: number;
  jsons: number;
  others: number;
  zip64: boolean;
  imageBytes: number;
  largestImage: number;
  extCounts: Record<string, number>;
  sidecarMs: number;
  sidecars: number;
  otherJson: number;
  withTime: number;
  withPhotosUrl: number;
  withOtherUrl: number;
  matched: number;
  imagesWithSidecar: number;
  keyCounts: Record<string, number>;
  urlExamples: string[];
  urlShapes: string[];
  unmatchedExamples: string[];
  sampleJson: string | null;
  samples: SampleResult[];
  thumbs: string[];
  peakHeap: number | null;
};

export type FullRead = {
  fileName: string;
  bytes: number;
  totalBytes: number;
  entries: number;
  errors: number;
  firstError: string | null;
  ms: number;
  peakHeap: number | null;
};

const SAMPLE_COUNT = 8;
const SAMPLE_DIR = "probe-samples";

function heap(): number | null {
  const m = (performance as { memory?: { usedJSHeapSize: number } }).memory;
  return m ? m.usedJSHeapSize : null;
}

function check(signal: AbortSignal) {
  if (signal.aborted) throw new DOMException("Stopped", "AbortError");
}

function throttle(fn: OnProgress, ms = 200): OnProgress {
  let last = 0;
  return (p) => {
    const now = performance.now();
    if (now - last < ms && p.fraction !== 1) return;
    last = now;
    fn(p);
  };
}

function message(e: unknown): string {
  return e instanceof Error ? `${e.name}: ${e.message}` : String(e);
}

async function sampleDir(): Promise<FileSystemDirectoryHandle | null> {
  try {
    const root = await navigator.storage.getDirectory();
    await root.removeEntry(SAMPLE_DIR, { recursive: true }).catch(() => undefined);
    return await root.getDirectoryHandle(SAMPLE_DIR, { create: true });
  } catch {
    return null;
  }
}

function pickSamples(images: FileEntry[]): FileEntry[] {
  const sorted = [...images].sort((a, b) => a.offset - b.offset);
  if (sorted.length <= SAMPLE_COUNT) return sorted;
  const out: FileEntry[] = [];
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    // Evenly spread, and the last pick is the image stored deepest in the file.
    const e = sorted[Math.round((i * (sorted.length - 1)) / (SAMPLE_COUNT - 1))];
    if (e) out.push(e);
  }
  return out;
}

export async function scanZip(
  file: File,
  onProgress: OnProgress,
  signal: AbortSignal,
): Promise<ZipScan> {
  const zip = await import("@zip.js/zip.js");
  const report = throttle(onProgress);
  const reader = new zip.ZipReader(new zip.BlobReader(file));
  const scan: ZipScan = {
    fileName: file.name,
    fileSize: file.size,
    directoryMs: 0,
    entries: 0,
    images: 0,
    videos: 0,
    jsons: 0,
    others: 0,
    zip64: false,
    imageBytes: 0,
    largestImage: 0,
    extCounts: {},
    sidecarMs: 0,
    sidecars: 0,
    otherJson: 0,
    withTime: 0,
    withPhotosUrl: 0,
    withOtherUrl: 0,
    matched: 0,
    imagesWithSidecar: 0,
    keyCounts: {},
    urlExamples: [],
    urlShapes: [],
    unmatchedExamples: [],
    sampleJson: null,
    samples: [],
    thumbs: [],
    peakHeap: heap(),
  };
  const bump = () => {
    const h = heap();
    if (h !== null && (scan.peakHeap === null || h > scan.peakHeap)) scan.peakHeap = h;
  };

  try {
    // 1. Directory: the list of files at the end of the zip.
    let t = performance.now();
    const imageEntries: FileEntry[] = [];
    const jsonEntries: FileEntry[] = [];
    const imagePaths = new Set<string>();
    for await (const entry of reader.getEntriesGenerator()) {
      check(signal);
      if (entry.directory) continue;
      scan.entries++;
      if (entry.zip64) scan.zip64 = true;
      const kind = classify(entry.filename);
      if (kind === "image") {
        scan.images++;
        scan.imageBytes += entry.uncompressedSize;
        scan.largestImage = Math.max(scan.largestImage, entry.uncompressedSize);
        const ext = extOf(entry.filename);
        scan.extCounts[ext] = (scan.extCounts[ext] ?? 0) + 1;
        imageEntries.push(entry);
        imagePaths.add(entry.filename);
      } else if (kind === "json") {
        scan.jsons++;
        jsonEntries.push(entry);
      } else if (kind === "video") scan.videos++;
      else scan.others++;
      report({ phase: "Reading file list", detail: `${scan.entries} files`, fraction: null });
    }
    scan.directoryMs = performance.now() - t;
    bump();

    // 2. Sidecars: every JSON, read one at a time.
    t = performance.now();
    const covered = new Set<string>();
    const shapes = new Set<string>();
    let done = 0;
    for (const entry of jsonEntries) {
      check(signal);
      const text = await entry.getData(new zip.TextWriter(), { useWebWorkers: false, signal });
      done++;
      report({
        phase: "Reading photo details",
        detail: `${done} of ${jsonEntries.length}`,
        fraction: done / jsonEntries.length,
      });
      const side = parseSidecar(text);
      if (!side) {
        scan.otherJson++;
        continue;
      }
      scan.sidecars++;
      if (side.takenAt !== null) scan.withTime++;
      for (const k of side.keys) scan.keyCounts[k] = (scan.keyCounts[k] ?? 0) + 1;
      if (side.url !== null) {
        if (isPhotosUrl(side.url)) {
          scan.withPhotosUrl++;
          if (scan.urlExamples.length < 3) scan.urlExamples.push(side.url);
        } else scan.withOtherUrl++;
        shapes.add(maskUrl(side.url));
      }
      if (scan.sampleJson === null) scan.sampleJson = text;
      const target = sidecarTargets(entry.filename, side.title).find((p) => imagePaths.has(p));
      if (target) {
        scan.matched++;
        covered.add(target);
      } else if (classify(side.title ?? "") !== "video" && scan.unmatchedExamples.length < 5) {
        scan.unmatchedExamples.push(entry.filename.slice(entry.filename.lastIndexOf("/") + 1));
      }
      if (done % 500 === 0) bump();
    }
    scan.sidecarMs = performance.now() - t;
    scan.imagesWithSidecar = covered.size;
    scan.urlShapes = [...shapes].slice(0, 5);

    // 3. Samples: pull a few photos out, cache them, read them back and decode them.
    const dir = await sampleDir();
    const picks = pickSamples(imageEntries);
    for (const [i, entry] of picks.entries()) {
      check(signal);
      report({
        phase: "Extracting sample photos",
        detail: `${i + 1} of ${picks.length}`,
        fraction: i / picks.length,
      });
      const res: SampleResult = {
        ext: extOf(entry.filename),
        size: entry.uncompressedSize,
        offset: entry.offset,
        ms: 0,
        cached: false,
        decoded: false,
        error: null,
      };
      const start = performance.now();
      try {
        let blob: Blob = await entry.getData(new zip.BlobWriter(), {
          useWebWorkers: false,
          signal,
        });
        if (dir) {
          const handle = await dir.getFileHandle(`sample-${i}`, { create: true });
          const w = await handle.createWritable();
          await w.write(blob);
          await w.close();
          blob = await handle.getFile();
          res.cached = blob.size === entry.uncompressedSize;
        }
        res.ms = performance.now() - start;
        try {
          const bmp = await createImageBitmap(blob);
          bmp.close();
          res.decoded = true;
          scan.thumbs.push(URL.createObjectURL(blob));
        } catch (e) {
          res.error = `cannot display: ${message(e)}`;
        }
      } catch (e) {
        if (signal.aborted) throw e;
        res.ms = performance.now() - start;
        res.error = message(e);
      }
      scan.samples.push(res);
      bump();
    }
    return scan;
  } finally {
    await reader.close().catch(() => undefined);
  }
}

/** Streams every byte of every file in the zip and throws the bytes away. */
export async function readWholeZip(
  file: File,
  onProgress: OnProgress,
  signal: AbortSignal,
): Promise<FullRead> {
  const zip = await import("@zip.js/zip.js");
  const report = throttle(onProgress, 400);
  const reader = new zip.ZipReader(new zip.BlobReader(file));
  const res: FullRead = {
    fileName: file.name,
    bytes: 0,
    totalBytes: 0,
    entries: 0,
    errors: 0,
    firstError: null,
    ms: 0,
    peakHeap: heap(),
  };
  const start = performance.now();
  try {
    const entries: FileEntry[] = [];
    for await (const entry of reader.getEntriesGenerator()) {
      check(signal);
      if (entry.directory) continue;
      entries.push(entry);
      res.totalBytes += entry.uncompressedSize;
    }
    for (const entry of entries) {
      check(signal);
      const sink = new WritableStream<Uint8Array>({
        write(chunk) {
          res.bytes += chunk.byteLength;
          report({
            phase: "Reading whole zip",
            detail: `${(res.bytes / 2 ** 30).toFixed(2)} of ${(res.totalBytes / 2 ** 30).toFixed(2)} GB`,
            fraction: res.totalBytes ? res.bytes / res.totalBytes : null,
          });
        },
      });
      try {
        await entry.getData(sink, { useWebWorkers: false, signal });
      } catch (e) {
        if (signal.aborted) throw e;
        res.errors++;
        res.firstError ??= message(e);
      }
      res.entries++;
      const h = heap();
      if (h !== null && (res.peakHeap === null || h > res.peakHeap)) res.peakHeap = h;
    }
    res.ms = performance.now() - start;
    return res;
  } finally {
    await reader.close().catch(() => undefined);
  }
}
