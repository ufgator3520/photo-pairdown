// Google Photos shows a moment newest first, so photos are named by their place
// counted from the newest: with 4 photos, the one taken second is "the 3rd".

export interface Timed {
  taken: string | null;
}

/** Oldest first; photos with no time taken keep their picked order at the end. */
export function sortByTaken<T extends Timed>(items: T[]): T[] {
  return items
    .map((item, i) => ({ item, i }))
    .sort((a, b) => {
      if (a.item.taken === b.item.taken) return a.i - b.i;
      if (a.item.taken === null) return 1;
      if (b.item.taken === null) return -1;
      return a.item.taken < b.item.taken ? -1 : 1;
    })
    .map((x) => x.item);
}

export function fromNewest(index: number, count: number): number {
  return count - index;
}

export function ordinal(n: number): string {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  const suffix = ["th", "st", "nd", "rd"][n % 10] ?? "th";
  return `${n}${suffix}`;
}

function list(positions: number[]): string {
  const words = positions.map(ordinal);
  const tail = words.pop() ?? "";
  return words.length === 0 ? tail : `${words.join(", ")} and ${tail}`;
}

/** keep[i] says whether photo i (oldest first) is kept. */
export function instruction(keep: boolean[]): string {
  const count = keep.length;
  const kept: number[] = [];
  const dropped: number[] = [];
  for (let i = count - 1; i >= 0; i--) (keep[i] ? kept : dropped).push(fromNewest(i, count));
  if (dropped.length === 0) return `Keep all ${count}. Nothing to delete.`;
  if (kept.length === 0) return `Delete all ${count}.`;
  return `Keep the ${list(kept)}. Delete the ${list(dropped)}.`;
}

/** A Google Photos date search gets the user back to this batch's day, not its home screen. */
export function googlePhotosSearch(taken: string | null): { query: string; url: string } | null {
  const m = taken?.match(/^(\d{4}):(\d{2}):(\d{2}) /);
  if (!m) return null;
  const query = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))).toLocaleDateString(
    "en-US",
    {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    },
  );
  return { query, url: `https://photos.google.com/search/${encodeURIComponent(query)}` };
}

/** "2026:11:28 16:50:08.123" → a readable date and the time to the second. */
export function formatTaken(taken: string | null): { date: string; time: string } | null {
  const m = taken?.match(/^(\d{4}):(\d{2}):(\d{2}) (\d{2}:\d{2}:\d{2})/);
  if (!m) return null;
  const date = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return {
    date: date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }),
    time: m[4] ?? "",
  };
}
