import type { Tally } from "./stats";

const MB = 1024 * 1024;

export const BADGES = [
  {
    id: "recycler",
    name: "Recycler",
    track: "photos",
    threshold: 1,
    goal: "1 photo",
    symbol: "recycle",
  },
  {
    id: "collector",
    name: "Garbage Collector",
    track: "photos",
    threshold: 20,
    goal: "20 photos",
    symbol: "trash",
  },
  {
    id: "incinerator",
    name: "Incinerator",
    track: "photos",
    threshold: 100,
    goal: "100 photos",
    symbol: "flame",
  },
  {
    id: "saver",
    name: "Saver",
    track: "bytes",
    threshold: 100 * MB,
    goal: "100 MB",
    symbol: "leaf",
  },
  {
    id: "mega",
    name: "Mega Saver",
    track: "bytes",
    threshold: 500 * MB,
    goal: "500 MB",
    symbol: "rocket",
  },
  {
    id: "giga",
    name: "Giga Saver",
    track: "bytes",
    threshold: 1024 * MB,
    goal: "1 GB",
    symbol: "sparkles",
  },
] as const;

export type Badge = (typeof BADGES)[number];

/** Badges are derived from confirmed lifetime totals, never stored separately. */
export function earnedBadges(lifetime: Tally): Badge[] {
  return BADGES.filter((badge) => lifetime[badge.track] >= badge.threshold);
}

export function newlyEarnedBadges(before: Tally, after: Tally): Badge[] {
  return earnedBadges(after).filter((badge) => before[badge.track] < badge.threshold);
}
