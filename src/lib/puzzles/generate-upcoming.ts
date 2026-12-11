import { GAME_CONFIG, GAME_MODES, type GameMode } from "@/config/game";
import { loadSnapshot } from "@/lib/categories/load";
import { snapshotAsOf, type CatalogueSnapshot, type SnapshotGame } from "@/lib/categories/snapshot";
import { buildCategories, type Category, type CategoryCatalogue } from "@/lib/categories/templates";

import { addDays, puzzleDateAt } from "./day";
import { freezeRooms, type FrozenRoom } from "./freeze";
import { generateCandidates, type GenerationResult, type ScoreBreakdown } from "./generator";
import { listPuzzleSummaries, replaceCandidates } from "./queries";
import { cooldownReachDays, planUpcoming, type DayPlan } from "./upcoming";

/**
 * Generates candidates for upcoming days and stores them (PLAN.md step 22): `npm run puzzles:generate` and, from
 * step 24, the nightly cron. The catalogue is read once, as of the last date, and cut down to each date (D17:
 * games released by then).
 */

export interface UpcomingCandidate {
  categoryKeys: string[];
  breakdown: ScoreBreakdown;
  attempt: number;
  /** Frozen as they would be stored: room 1 first, valid sets as of the puzzle's date. */
  rooms: FrozenRoom[];
  /** Per room, its best-known valid games (for review). */
  topGames: string[][];
}

export interface UpcomingResult {
  dates: string[];
  plans: DayPlan<UpcomingCandidate>[];
  /** Per `${date}:${mode}`: categories left after the cooldown, attempts that failed. */
  generation: Map<string, Omit<GenerationResult, "candidates">>;
  /** False on a dry run. */
  written: boolean;
}

/** The best-known games of a category, most popular first. */
export function topGames(category: Pick<Category, "members">, games: readonly SnapshotGame[], count = 3): string[] {
  const top: SnapshotGame[] = [];
  for (const i of category.members) {
    const g = games[i];
    if (top.length < count || g.popularity > top[top.length - 1].popularity) {
      top.push(g);
      top.sort((a, b) => b.popularity - a.popularity);
      if (top.length > count) top.pop();
    }
  }
  return top.map((g) => g.name);
}

export async function generateUpcoming({
  from,
  days = GAME_CONFIG.generator.daysAhead,
  modes = GAME_MODES,
  dryRun,
  now = new Date(),
  only,
}: {
  /** First date, YYYY-MM-DD; never before today's puzzle day (past days, the E2E date among them, are left alone). */
  from: string;
  days?: number;
  modes?: readonly GameMode[];
  dryRun: boolean;
  now?: Date;
  /**
   * Generate only the days and modes this accepts (the nightly top-up fills empty days, step 24); the others keep
   * their stored puzzles, which still count for the cooldown of the days after them.
   */
  only?: (date: string, mode: GameMode) => boolean;
}): Promise<UpcomingResult> {
  const today = puzzleDateAt(now);
  if (from < today) throw new Error(`Candidates are only generated from today (${today}) on, not for ${from}`);
  if (!Number.isInteger(days) || days < 1) throw new Error(`days must be a whole number ≥ 1, got ${days}`);
  const dates = Array.from({ length: days }, (_, i) => addDays(from, i));
  const last = dates[dates.length - 1];
  const reach = Math.max(...modes.map(cooldownReachDays));
  const existing = await listPuzzleSummaries(addDays(from, -reach), addDays(last, reach));

  const full = await loadSnapshot(last);
  let built: { date: string; snapshot: CatalogueSnapshot; catalogue: CategoryCatalogue } | undefined;
  const generation: UpcomingResult["generation"] = new Map();

  const plans = planUpcoming(dates, modes, existing, (date, mode, neighbours) => {
    if (only && !only(date, mode)) return [];
    if (built?.date !== date) {
      const snapshot = snapshotAsOf(full, date);
      built = { date, snapshot, catalogue: buildCategories(snapshot, date) };
    }
    const { snapshot, catalogue } = built;
    const { candidates, ...stats } = generateCandidates(catalogue.categories[mode], mode, date, neighbours);
    generation.set(`${date}:${mode}`, stats);
    return candidates.map((c) => ({
      categoryKeys: c.categories.map((k) => k.key),
      breakdown: c.breakdown,
      attempt: c.attempt,
      rooms: freezeRooms(c.categories, snapshot.games),
      topGames: c.categories.map((k) => topGames(k, snapshot.games)),
    }));
  });

  if (!dryRun) {
    for (const plan of plans) {
      if (!plan.candidates.length) continue;
      await replaceCandidates({
        date: plan.date,
        mode: plan.mode,
        candidates: plan.candidates.map((c) => ({ score: c.breakdown.score, rooms: c.rooms })),
      });
    }
  }
  return { dates, plans, generation, written: !dryRun };
}
