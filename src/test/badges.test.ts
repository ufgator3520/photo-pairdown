import { describe, expect, it } from "vitest";

import { earnedBadges, newlyEarnedBadges } from "@/lib/keeper/badges";
import { totals } from "@/lib/keeper/stats";

describe("lifetime badges", () => {
  it.each([
    ["recycler", "photos", 1],
    ["collector", "photos", 20],
    ["incinerator", "photos", 100],
    ["saver", "bytes", 100 * 1024 * 1024],
    ["mega", "bytes", 500 * 1024 * 1024],
    ["giga", "bytes", 1024 * 1024 * 1024],
  ] as const)("earns %s at its exact lifetime threshold", (id, track, threshold) => {
    const before = { photos: 0, bytes: 0, [track]: threshold - 1 };
    const at = { ...before, [track]: threshold };
    expect(earnedBadges(before).map((badge) => badge.id)).not.toContain(id);
    expect(earnedBadges(at).map((badge) => badge.id)).toContain(id);
  });

  it("keeps earlier badges and awards both tracks independently", () => {
    expect(earnedBadges({ photos: 100, bytes: 0 }).map((badge) => badge.id)).toEqual([
      "recycler",
      "collector",
      "incinerator",
    ]);
    expect(earnedBadges({ photos: 0, bytes: 1024 ** 3 }).map((badge) => badge.id)).toEqual([
      "saver",
      "mega",
      "giga",
    ]);
  });

  it("uses lifetime cleanup totals even when the month is empty", () => {
    const tally = totals(
      [{ at: "2026-11-01T12:00:00Z", photos: 20, bytes: 100 * 1024 ** 2 }],
      new Date(2026, 11, 8),
    );
    expect(tally.month).toEqual({ photos: 0, bytes: 0 });
    expect(earnedBadges(tally.lifetime).map((badge) => badge.id)).toEqual([
      "recycler",
      "collector",
      "saver",
    ]);
  });

  it("celebrates only badges crossed by the newly confirmed batch", () => {
    expect(
      newlyEarnedBadges(
        { photos: 19, bytes: 99 * 1024 ** 2 },
        { photos: 21, bytes: 101 * 1024 ** 2 },
      ).map((badge) => badge.id),
    ).toEqual(["collector", "saver"]);
    expect(
      newlyEarnedBadges(
        { photos: 21, bytes: 101 * 1024 ** 2 },
        { photos: 21, bytes: 101 * 1024 ** 2 },
      ),
    ).toEqual([]);
  });
});
