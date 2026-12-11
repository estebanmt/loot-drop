import { GAME_CONFIG, type GameMode } from "@/config/game";

import { daysBetween, type NeighbourPuzzle } from "./generator";
import type { PuzzleStatus } from "./lock";

/**
 * Candidates for a range of upcoming days (PLAN.md step 22), planned day by day in date order so each day's
 * cooldown sees the days before it. No database here: `generate-upcoming.ts` reads what exists and writes the
 * plan; the nightly cron (step 24) can reuse both.
 */

/** A stored puzzle near the dates being generated. */
export interface ExistingPuzzle {
  id: number;
  date: string;
  mode: GameMode;
  status: PuzzleStatus;
  source: string;
  score: number | null;
  hasRuns: boolean;
  /** Room 1 first. */
  categoryKeys: string[];
}

const isChosen = (p: Pick<ExistingPuzzle, "status">) => p.status === "approved" || p.status === "locked";

/** The day's best stored candidate (highest score; ties: the older row). */
export function topCandidate<P extends Pick<ExistingPuzzle, "id" | "status" | "score">>(puzzles: readonly P[]): P | undefined {
  return puzzles
    .filter((p) => p.status === "candidate")
    .sort((a, b) => (b.score ?? -Infinity) - (a.score ?? -Infinity) || a.id - b.id)[0];
}

/**
 * The puzzle a day stands for (D54, D62): its chosen puzzle (approved or locked), else its top candidate, the one the
 * cron auto-approves (step 24). Null for a day without puzzles. The admin page, the generator's cooldown and the
 * nightly lock all use this one rule.
 */
export function effectivePuzzle<P extends Pick<ExistingPuzzle, "id" | "status" | "score">>(day: readonly P[]): P | null {
  return day.find(isChosen) ?? topCandidate(day) ?? null;
}

/**
 * Stored rows a new generation of the day may replace: the generator's own candidates that nobody has played.
 * Approved and locked puzzles, puzzles with runs and candidates from any other source are never touched.
 */
export function replaceableIds(dayPuzzles: readonly ExistingPuzzle[]): number[] {
  return dayPuzzles.filter((p) => p.status === "candidate" && p.source === "generator" && !p.hasRuns).map((p) => p.id);
}

/** The cooldown reaches this many days before and after a date. */
export const cooldownReachDays = (mode: GameMode) => {
  const { categoryDays, valueDays, overlapDays } = GAME_CONFIG.generator.cooldown;
  return Math.max(categoryDays[mode], valueDays[mode], overlapDays[mode]);
};

/**
 * The puzzles `date`'s cooldown compares against, one per other day within reach: the chosen puzzle (approved or
 * locked) where there is one; otherwise, for an earlier day only, the candidate the cron would auto-approve (the
 * top one planned in this run, else the top stored one). Later days without a chosen puzzle don't count: they
 * are generated after this one and look back at it.
 */
export function neighboursFor(
  date: string,
  mode: GameMode,
  existing: readonly ExistingPuzzle[],
  planned: ReadonlyMap<string, readonly { categoryKeys: readonly string[] }[]>,
): NeighbourPuzzle[] {
  const reach = cooldownReachDays(mode);
  const byDate = new Map<string, ExistingPuzzle[]>();
  for (const p of existing) {
    if (p.mode !== mode || p.date === date || daysBetween(p.date, date) > reach) continue;
    byDate.set(p.date, [...(byDate.get(p.date) ?? []), p]);
  }
  for (const d of planned.keys()) if (d !== date && d < date && daysBetween(d, date) <= reach && !byDate.has(d)) byDate.set(d, []);

  const neighbours: NeighbourPuzzle[] = [];
  for (const [d, puzzles] of [...byDate].sort(([a], [b]) => a.localeCompare(b))) {
    const chosen = puzzles.find(isChosen);
    if (chosen) {
      neighbours.push({ date: d, categoryKeys: chosen.categoryKeys });
      continue;
    }
    if (d > date) continue;
    const top = planned.get(d)?.[0] ?? topCandidate(puzzles);
    if (top) neighbours.push({ date: d, categoryKeys: top.categoryKeys });
  }
  return neighbours;
}

export interface DayPlan<C> {
  date: string;
  mode: GameMode;
  /** The day's approved or locked puzzle, if any: left as it is. */
  chosen?: ExistingPuzzle;
  neighbours: NeighbourPuzzle[];
  /** Best first. Empty when the generator found none: then nothing stored is replaced. */
  candidates: C[];
  /** Stored candidates the new ones replace (`replaceableIds`), none when `candidates` is empty. */
  replaceIds: number[];
}

/**
 * Plans `dates` (generated in date order) for each mode. `generate` builds a day's candidates, best first, from
 * the neighbours the cooldown compares against.
 */
export function planUpcoming<C extends { categoryKeys: readonly string[] }>(
  dates: readonly string[],
  modes: readonly GameMode[],
  existing: readonly ExistingPuzzle[],
  generate: (date: string, mode: GameMode, neighbours: NeighbourPuzzle[]) => C[],
): DayPlan<C>[] {
  const planned = new Map<GameMode, Map<string, C[]>>(modes.map((m) => [m, new Map()]));
  const plans: DayPlan<C>[] = [];
  for (const date of [...dates].sort()) {
    for (const mode of modes) {
      const dayPuzzles = existing.filter((p) => p.date === date && p.mode === mode);
      const neighbours = neighboursFor(date, mode, existing, planned.get(mode)!);
      const candidates = generate(date, mode, neighbours);
      if (candidates.length) planned.get(mode)!.set(date, candidates);
      plans.push({
        date,
        mode,
        chosen: dayPuzzles.find(isChosen),
        neighbours,
        candidates,
        replaceIds: candidates.length ? replaceableIds(dayPuzzles) : [],
      });
    }
  }
  return plans;
}
