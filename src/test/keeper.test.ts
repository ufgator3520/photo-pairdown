import { describe, expect, it } from "vitest";

import { choose, start } from "@/lib/keeper/game";
import { deleted, formatBytes, parseLog, totals } from "@/lib/keeper/stats";
import {
  formatTaken,
  googlePhotosSearch,
  instruction,
  ordinal,
  sortByTaken,
} from "@/lib/keeper/timeline";

describe("picking", () => {
  it("keeps the tapped photo in place to face the next one", () => {
    let game = start(4);
    expect([game.left, game.right]).toEqual([0, 1]);
    game = choose(game, "right");
    expect([game.left, game.right]).toEqual([2, 1]);
    game = choose(game, "right");
    expect([game.left, game.right]).toEqual([3, 1]);
    expect(game.done).toBe(false);
    game = choose(game, "right");
    expect(game.done).toBe(true);
    expect(game.keepers).toEqual([1]);
  });

  it("allows more than one keeper", () => {
    let game = start(3);
    game = choose(game, "both");
    expect(game.keepers).toEqual([0]);
    expect([game.left, game.right]).toEqual([2, 1]);
    game = choose(game, "both");
    expect(game.done).toBe(true);
    expect([...game.keepers].sort()).toEqual([0, 1, 2]);
  });

  it("finishes a pair in one choice", () => {
    expect(choose(start(2), "left")).toMatchObject({ done: true, keepers: [0] });
  });
});

describe("timeline order", () => {
  it("names photos counted from the newest, as Google Photos shows them", () => {
    // 4 photos, the favourite is third from the latest: delete all but the 3rd.
    expect(instruction([false, true, false, false])).toBe(
      "Keep the 3rd. Delete the 1st, 2nd and 4th.",
    );
  });

  it("handles keeping everything or nothing", () => {
    expect(instruction([true, true])).toBe("Keep all 2. Nothing to delete.");
    expect(instruction([false, false, false])).toBe("Delete all 3.");
  });

  it("writes ordinals", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22].map(ordinal)).toEqual([
      "1st",
      "2nd",
      "3rd",
      "4th",
      "11th",
      "12th",
      "13th",
      "21st",
      "22nd",
    ]);
  });

  it("sorts oldest first and leaves undated photos last in picked order", () => {
    const sorted = sortByTaken([
      { taken: null, n: "a" },
      { taken: "2026:11:28 16:50:10.0", n: "b" },
      { taken: null, n: "c" },
      { taken: "2026:11:28 16:50:08.0", n: "d" },
    ]);
    expect(sorted.map((s) => s.n)).toEqual(["d", "b", "a", "c"]);
  });

  it("shows the time taken to the second", () => {
    expect(formatTaken("2026:11:28 16:50:08.12")?.time).toBe("16:50:08");
    expect(formatTaken(null)).toBeNull();
  });

  it("links to a Google Photos search for the batch's exact date", () => {
    expect(googlePhotosSearch("2026:11:28 16:50:08.12")).toEqual({
      query: "November 28, 2026",
      url: "https://photos.google.com/search/November%2028%2C%202026",
    });
  });

  it("does not invent a Google Photos search when the date is missing", () => {
    expect(googlePhotosSearch(null)).toBeNull();
    expect(googlePhotosSearch("not a date")).toBeNull();
  });
});

describe("cleanup stats", () => {
  const log = [
    { at: new Date(2026, 10, 30, 23, 0).toISOString(), photos: 4, bytes: 40 * 1024 * 1024 },
    { at: new Date(2026, 11, 1, 0, 30).toISOString(), photos: 3, bytes: 30 * 1024 * 1024 },
    { at: new Date(2026, 11, 7, 12, 0).toISOString(), photos: 2, bytes: 20 * 1024 * 1024 },
    { at: new Date(2025, 11, 7, 12, 0).toISOString(), photos: 1, bytes: 10 * 1024 * 1024 },
  ];

  it("counts this month separately from lifetime", () => {
    const { month, lifetime } = totals(log, new Date(2026, 11, 8));
    expect(month).toEqual({ photos: 5, bytes: 50 * 1024 * 1024 });
    expect(lifetime).toEqual({ photos: 10, bytes: 100 * 1024 * 1024 });
  });

  it("counts only the photos not kept, with their sizes", () => {
    expect(deleted([false, true, false], [100, 200, 300])).toEqual({ photos: 2, bytes: 400 });
    expect(deleted([true, true], [100, 200])).toEqual({ photos: 0, bytes: 0 });
  });

  it("ignores a damaged saved record instead of failing", () => {
    expect(parseLog(null)).toEqual([]);
    expect(parseLog("not json")).toEqual([]);
    expect(
      parseLog(
        JSON.stringify([{ at: "2026-12-07T10:00:00.000Z", photos: 2, bytes: 5 }, { photos: "x" }]),
      ),
    ).toEqual([{ at: "2026-12-07T10:00:00.000Z", photos: 2, bytes: 5 }]);
  });

  it("writes space saved in MB and GB", () => {
    expect(formatBytes(0)).toBe("0 MB");
    expect(formatBytes(9.5 * 1024 * 1024)).toBe("9.5 MB");
    expect(formatBytes(250 * 1024 * 1024)).toBe("250 MB");
    expect(formatBytes(1.5 * 1024 * 1024 * 1024)).toBe("1.50 GB");
  });
});
