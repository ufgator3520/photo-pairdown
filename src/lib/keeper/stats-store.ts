import { parseLog, type Cleanup, type Tally } from "./stats";

// The one thing Keeper saves: the cleanup record, in this browser only.
// Call these from event handlers or effects, never while rendering.
const KEY = "keeper.cleanups.v1";

export function readCleanups(): Cleanup[] {
  try {
    return parseLog(window.localStorage.getItem(KEY));
  } catch {
    return [];
  }
}

/** Adds a confirmed deletion and returns the full record. `saved` is false if the browser refused. */
export function addCleanup(tally: Tally, now: Date): { log: Cleanup[]; saved: boolean } {
  const log = [...readCleanups(), { at: now.toISOString(), ...tally }];
  try {
    window.localStorage.setItem(KEY, JSON.stringify(log));
    return { log, saved: true };
  } catch {
    return { log, saved: false };
  }
}
