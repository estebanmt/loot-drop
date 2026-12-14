import { GAME_CONFIG, type BossRequirements, type GameMode } from "@/config/game";
import { isIsoDate } from "@/lib/puzzles/day";

export interface BossOutcome {
  won: boolean;
  gs: number;
  requirement: number;
  /** GS above (positive) or below (negative) the requirement. */
  margin: number;
}

/** The requirements in force on puzzle day `date` (D73): the last entry starting on or before it, else the first. */
export function bossRequirementsOn(date: string, schedule: readonly BossRequirements[] = GAME_CONFIG.bossRequirements): BossRequirements {
  if (!isIsoDate(date)) throw new Error(`Not a YYYY-MM-DD date: ${date}`);
  if (schedule.length === 0) throw new Error("No boss requirements configured");
  let current = schedule[0];
  for (const entry of schedule) if (entry.from <= date) current = entry;
  return current;
}

/** The newest entry: what the design labs show, since they play no real day. */
export const latestBossRequirements = (): BossRequirements => GAME_CONFIG.bossRequirements[GAME_CONFIG.bossRequirements.length - 1];

/** Gear Score needed to defeat the boss of `mode` on puzzle day `date` (spec §3, §13, D73). */
export const bossRequirement = (mode: GameMode, date: string): number => bossRequirementsOn(date)[mode];

/**
 * The boss check after room 7 (spec §2, §3): GS at or above the requirement of the run's mode and puzzle day
 * defeats the boss. Judging by the puzzle's date keeps a finished run's outcome when the numbers change (D73).
 */
export function bossOutcome(gs: number, mode: GameMode, date: string): BossOutcome {
  const requirement = bossRequirement(mode, date);
  return { won: gs >= requirement, gs, requirement, margin: gs - requirement };
}
