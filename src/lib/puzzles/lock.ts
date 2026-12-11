import { modeConfig, type GameMode } from "@/config/game";
import { assignTiers, type TierCutoffs } from "@/lib/rarity/tiers";

import { E2E_DATE, puzzleDateAt } from "./day";
import { effectivePuzzle, type ExistingPuzzle } from "./upcoming";

/**
 * Locking (D13): the night before a puzzle is played, each room snapshots its valid games' popularity and
 * computes its tier cutoffs. From then on the puzzle never changes (a database trigger enforces it), so every
 * player of the day is scored against the same numbers.
 */
export interface LockedRoomData {
  /** In `validGameIds` order. */
  popularity: number[];
  cutoffs: TierCutoffs;
}

export function lockRoom(
  validGameIds: readonly number[],
  popularityById: ReadonlyMap<number, number>,
  mode: GameMode,
): LockedRoomData {
  // A game without a popularity row (added to the catalogue after the last prior run) counts as 0.
  const popularity = validGameIds.map((id) => popularityById.get(id) ?? 0);
  const { cutoffs } = assignTiers(
    validGameIds.map((id, i) => ({ id, popularity: popularity[i] })),
    modeConfig(mode).tierShares,
  );
  return { popularity, cutoffs };
}

export type PuzzleStatus = "candidate" | "approved" | "locked";

/** Only an approved puzzle can be locked; locking a locked one does nothing (it's already final). */
export function lockDecision(status: PuzzleStatus): "lock" | "already-locked" | "not-approved" {
  if (status === "locked") return "already-locked";
  return status === "approved" ? "lock" : "not-approved";
}

// ─── Settling a day (PLAN.md step 24) ───────────────────────────────────────

/** What a day needs before it can be played (D13, D15). */
export type DayLockPlan =
  /** Already playable. */
  | { action: "none"; puzzleId: number }
  /** An approved puzzle: lock it. */
  | { action: "lock"; puzzleId: number }
  /** No chosen puzzle: approve the top candidate (the day's effective puzzle, D62), then lock it. */
  | { action: "approve"; puzzleId: number }
  /** No puzzle at all: generate first (the cron) or stay unavailable (a player's request). */
  | { action: "empty" };

/**
 * The nightly job's and the on-request fallback's rule (spec §6.4, D15): a day is played on its effective puzzle
 * (`effectivePuzzle`: the chosen one, else the top candidate), so auto-approving never changes the puzzle the later
 * days were generated against and nothing has to be regenerated (D62). Never for the browser tests' date (D18) or a
 * day before `today`.
 */
export function dayLockPlan(
  day: readonly Pick<ExistingPuzzle, "id" | "date" | "status" | "score">[],
  date: string,
  today: string,
): DayLockPlan {
  if (date === E2E_DATE) throw new Error(`${E2E_DATE} is the browser tests' date: it's never approved or locked here`);
  if (date < today) throw new Error(`${date} is over (today is ${today}): past days are left as they are`);
  if (day.some((p) => p.date !== date)) throw new Error(`dayLockPlan got puzzles of other days than ${date}`);
  const puzzle = effectivePuzzle(day);
  if (!puzzle) return { action: "empty" };
  if (puzzle.status === "locked") return { action: "none", puzzleId: puzzle.id };
  return { action: puzzle.status === "approved" ? "lock" : "approve", puzzleId: puzzle.id };
}

/**
 * Whether a player's request for `date` may lock it on the spot (D15): only the current puzzle day, never a day
 * reached through the dev `?date=` override or the browser tests' date.
 */
export function fallbackAllowed(date: string, now: Date = new Date()): boolean {
  return date !== E2E_DATE && date === puzzleDateAt(now);
}
