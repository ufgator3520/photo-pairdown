// The picking rules. Photos are numbered 0..count-1 in the order they were taken.
// Two photos face each other; the one tapped stays and meets the next photo.
// Nothing here marks a photo as rejected: the result is only a first list of keepers
// that the review screen lets the user change.

export interface Game {
  count: number;
  left: number;
  right: number;
  /** The next photo waiting to be compared. */
  next: number;
  keepers: number[];
  done: boolean;
}

export type Choice = "left" | "right" | "both";

export function start(count: number): Game {
  return { count, left: 0, right: 1, next: 2, keepers: [], done: count < 2 };
}

export function choose(game: Game, choice: Choice): Game {
  if (game.done) return game;
  const keepers = [...game.keepers];
  let { left, right } = game;
  const last = game.next >= game.count;

  if (choice === "both") {
    // The earlier photo is settled as a keeper; the later one carries on.
    const settled = Math.min(left, right);
    keepers.push(settled);
    if (last) keepers.push(Math.max(left, right));
    else if (left === settled) left = game.next;
    else right = game.next;
  } else if (last) {
    keepers.push(choice === "left" ? left : right);
  } else if (choice === "left") {
    right = game.next;
  } else {
    left = game.next;
  }

  return { ...game, left, right, keepers, next: last ? game.next : game.next + 1, done: last };
}
