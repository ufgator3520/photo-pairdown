import { sortByTaken } from "./timeline";

export interface Shot {
  name: string;
  /** The full photo, for comparing. */
  url: string;
  /** A small copy for lists, so a dozen large photos are never decoded at once. */
  thumb: string;
  taken: string | null;
  landscape: boolean;
  /** File size in bytes, for the space-saved total. */
  size: number;
}

async function small(file: File): Promise<{ thumb: string; landscape: boolean } | null> {
  try {
    const bitmap = await createImageBitmap(file, { resizeWidth: 480, resizeQuality: "medium" });
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0);
    const landscape = bitmap.width > bitmap.height;
    bitmap.close();
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.8));
    return blob ? { thumb: URL.createObjectURL(blob), landscape } : null;
  } catch {
    return null;
  }
}

/** Reads the picked photos and returns them oldest first. */
export async function loadShots(files: File[]): Promise<Shot[]> {
  // Loaded on demand so the reader stays out of the prerendered page.
  const { default: exifr } = await import("exifr");
  const shots: Shot[] = [];
  for (const file of files) {
    let taken: string | null = null;
    try {
      const tags = (await exifr.parse(file, {
        pick: ["DateTimeOriginal", "SubSecTimeOriginal", "CreateDate"],
        reviveValues: false,
      })) as Record<string, unknown> | undefined;
      const stamp = tags?.["DateTimeOriginal"] ?? tags?.["CreateDate"];
      if (typeof stamp === "string") {
        const sub = tags?.["SubSecTimeOriginal"];
        taken = `${stamp}.${typeof sub === "string" || typeof sub === "number" ? sub : "0"}`;
      }
    } catch {
      /* no readable details: the photo keeps its picked order */
    }
    const url = URL.createObjectURL(file);
    const preview = await small(file);
    shots.push({
      name: file.name,
      url,
      thumb: preview?.thumb ?? url,
      taken,
      landscape: preview?.landscape ?? false,
      size: file.size,
    });
  }
  return sortByTaken(shots);
}

export function releaseShots(shots: Shot[]): void {
  for (const s of shots) {
    URL.revokeObjectURL(s.url);
    if (s.thumb !== s.url) URL.revokeObjectURL(s.thumb);
  }
}
