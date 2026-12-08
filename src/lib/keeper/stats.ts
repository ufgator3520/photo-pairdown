// The cleanup record: one entry each time the user confirms they deleted a batch's
// rejected photos. Only a date, a count and a size are kept, never anything about the photos.

export interface Cleanup {
  /** When the deletion was confirmed, as an ISO date. */
  at: string;
  photos: number;
  bytes: number;
}

export interface Tally {
  photos: number;
  bytes: number;
}

function isCleanup(value: unknown): value is Cleanup {
  if (typeof value !== "object" || value === null) return false;
  const entry = value as Record<string, unknown>;
  const at = entry["at"];
  const photos = entry["photos"];
  const bytes = entry["bytes"];
  return (
    typeof at === "string" &&
    !Number.isNaN(Date.parse(at)) &&
    typeof photos === "number" &&
    Number.isFinite(photos) &&
    photos > 0 &&
    typeof bytes === "number" &&
    Number.isFinite(bytes) &&
    bytes >= 0
  );
}

/** Reads a saved record, dropping anything unreadable rather than failing. */
export function parseLog(raw: string | null): Cleanup[] {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    return Array.isArray(data) ? data.filter(isCleanup) : [];
  } catch {
    return [];
  }
}

/** The photos the user chose not to keep, counted with their file sizes. */
export function deleted(keep: boolean[], sizes: number[]): Tally {
  let photos = 0;
  let bytes = 0;
  keep.forEach((kept, i) => {
    if (kept) return;
    photos += 1;
    bytes += sizes[i] ?? 0;
  });
  return { photos, bytes };
}

/** Totals for the calendar month of `now` (in the phone's own time zone) and for all time. */
export function totals(log: Cleanup[], now: Date): { month: Tally; lifetime: Tally } {
  const month: Tally = { photos: 0, bytes: 0 };
  const lifetime: Tally = { photos: 0, bytes: 0 };
  for (const entry of log) {
    lifetime.photos += entry.photos;
    lifetime.bytes += entry.bytes;
    const at = new Date(entry.at);
    if (at.getFullYear() === now.getFullYear() && at.getMonth() === now.getMonth()) {
      month.photos += entry.photos;
      month.bytes += entry.bytes;
    }
  }
  return { month, lifetime };
}

const MB = 1024 * 1024;
const GB = 1024 * MB;

export function formatBytes(bytes: number): string {
  if (bytes >= GB) return `${(bytes / GB).toFixed(2)} GB`;
  if (bytes >= 10 * MB) return `${Math.round(bytes / MB)} MB`;
  if (bytes > 0) return `${(bytes / MB).toFixed(1)} MB`;
  return "0 MB";
}
