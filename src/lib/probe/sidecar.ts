// Pure helpers for Google Takeout file names and JSON sidecars. No browser APIs here.

const IMAGE_EXT = new Set([
  "jpg",
  "jpeg",
  "png",
  "webp",
  "heic",
  "heif",
  "gif",
  "avif",
  "bmp",
  "tif",
  "tiff",
  "dng",
  "cr2",
  "nef",
  "arw",
  "raw",
]);
const VIDEO_EXT = new Set(["mp4", "mov", "m4v", "3gp", "avi", "mkv", "webm", "mpg", "mts"]);

export type EntryKind = "image" | "video" | "json" | "other";

export function extOf(path: string): string {
  const name = path.slice(path.lastIndexOf("/") + 1);
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
}

export function classify(path: string): EntryKind {
  const ext = extOf(path);
  if (ext === "json") return "json";
  if (IMAGE_EXT.has(ext)) return "image";
  if (VIDEO_EXT.has(ext)) return "video";
  return "other";
}

export type Sidecar = {
  title: string | null;
  /** Seconds since epoch, from photoTakenTime. */
  takenAt: number | null;
  url: string | null;
  keys: string[];
};

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Returns null for JSON that is not a per-photo sidecar (album metadata, print orders...). */
export function parseSidecar(text: string): Sidecar | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isRecord(data)) return null;
  const taken = data["photoTakenTime"];
  if (!isRecord(taken) && !isRecord(data["creationTime"])) return null;
  const ts = isRecord(taken) ? Number(taken["timestamp"]) : NaN;
  const title = data["title"];
  const url = data["url"];
  return {
    title: typeof title === "string" ? title : null,
    takenAt: Number.isFinite(ts) && ts > 0 ? ts : null,
    url: typeof url === "string" && url.length > 0 ? url : null,
    keys: Object.keys(data),
  };
}

export function isPhotosUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && u.hostname === "photos.google.com";
  } catch {
    return false;
  }
}

/** Hides the photo's id so a link shape can be shared in a report. */
export function maskUrl(url: string): string {
  try {
    const u = new URL(url);
    const first = u.pathname.split("/").filter(Boolean)[0] ?? "";
    return `${u.origin}/${first}/…`;
  } catch {
    return "(not a valid URL)";
  }
}

function withCounter(name: string, counter: string): string {
  if (!counter) return name;
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(0, dot) + counter + name.slice(dot) : name + counter;
}

/**
 * Paths of the photo a sidecar may describe, most likely first. Takeout names sidecars
 * "IMG.jpg.json" or "IMG.jpg.supplemental-metadata.json", cuts the long suffix short on long
 * names, and writes the duplicate counter at the end: "IMG.jpg(1).json" belongs to "IMG(1).jpg".
 */
export function sidecarTargets(jsonPath: string, title: string | null): string[] {
  const slash = jsonPath.lastIndexOf("/");
  const dir = jsonPath.slice(0, slash + 1);
  let base = jsonPath.slice(slash + 1).replace(/\.json$/i, "");
  let counter = "";
  const c = /\(\d+\)$/.exec(base);
  if (c) {
    counter = c[0];
    base = base.slice(0, c.index);
  }
  const dot = base.lastIndexOf(".");
  if (dot > 0) {
    const tail = base.slice(dot + 1);
    if (tail === "" || (tail.startsWith("s") && "supplemental-metadata".startsWith(tail))) {
      base = base.slice(0, dot);
    }
  }
  const out = [dir + withCounter(base, counter)];
  if (title) out.push(dir + withCounter(title, counter), dir + title);
  return [...new Set(out)];
}
