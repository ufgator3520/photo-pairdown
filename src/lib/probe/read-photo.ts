import { summarize, type PhotoMeta, type Segments } from "./photo-meta";

export type Source = "photo picker" | "file browser";

export interface PhotoResult {
  id: string;
  source: Source;
  name: string;
  size: number;
  type: string;
  lastModified: number;
  /** Every non-function property the browser exposes on the File object. */
  raw: Record<string, string>;
  meta: PhotoMeta | null;
  error: string | null;
  thumb: string;
}

function rawProps(file: File): Record<string, string> {
  const bag = file as unknown as Record<string, unknown>;
  const out: Record<string, string> = {};
  for (const key in file) {
    const value = bag[key];
    if (typeof value !== "function") out[key] = String(value);
  }
  return out;
}

export async function readPhoto(file: File, source: Source, index: number): Promise<PhotoResult> {
  const raw = rawProps(file);
  let meta: PhotoMeta | null = null;
  let error: string | null = null;
  try {
    // Loaded on demand so the reader stays out of the prerendered page.
    const { default: exifr } = await import("exifr");
    const segments = (await exifr.parse(file, {
      tiff: true,
      exif: true,
      gps: true,
      xmp: true,
      iptc: true,
      interop: false,
      icc: false,
      jfif: false,
      ihdr: false,
      makerNote: false,
      userComment: true,
      mergeOutput: false,
      reviveValues: false,
    })) as Segments | undefined;
    meta = summarize(segments ?? {});
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }
  // The request was to log the raw object, so it is in the console as well as on screen.
  console.log("Keeper: picked file", file, raw, meta);
  return {
    id: `${Date.now()}-${index}`,
    source,
    name: file.name,
    size: file.size,
    type: file.type,
    lastModified: file.lastModified,
    raw,
    meta,
    error,
    thumb: URL.createObjectURL(file),
  };
}
