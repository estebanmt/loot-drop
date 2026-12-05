import { modeConfig, type GameMode } from "@/config/game";
import { assignTiers, type TierCutoffs } from "@/lib/rarity/tiers";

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
