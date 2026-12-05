import { GAME_CONFIG } from "@/config/game";
import type { Category } from "@/lib/categories/templates";

/**
 * Freezing (spec §6.4, D13): when a puzzle is approved, each room keeps its category, names in both
 * languages and the ids of every valid game. Later catalogue changes don't touch a frozen room.
 */
export interface FrozenRoom {
  room: number;
  categoryKey: string;
  templateId: string;
  nameEsCl: string;
  nameEn: string;
  /** Catalogue game ids, ascending. */
  validGameIds: number[];
  totalGames: number;
  eligibleGames: number;
  topQuartileGames: number;
  /** Sum of the valid games' popularity: the more (and better-known) answers, the easier the room. */
  ease: number;
}

/** A game of the catalogue snapshot the categories were built from, by snapshot index. */
export interface SnapshotGameRef {
  id: number;
  popularity: number;
}

/**
 * Spec §6.3: difficulty is measured by the size of the valid pool and its total popularity. The sum of the
 * valid games' popularity grows with both, so it is the room's ease.
 */
export function easeOf(category: Pick<Category, "members">, games: readonly SnapshotGameRef[]): number {
  let sum = 0;
  for (const i of category.members) sum += games[i].popularity;
  return sum;
}

/**
 * Turns a run's categories into frozen rooms, ordered from easiest (room 1) to hardest (room 7). Refuses a
 * run with the wrong number of rooms or a repeated category.
 */
export function freezeRooms(categories: readonly Category[], games: readonly SnapshotGameRef[]): FrozenRoom[] {
  if (categories.length !== GAME_CONFIG.rooms) {
    throw new Error(`A puzzle has ${GAME_CONFIG.rooms} rooms, got ${categories.length} categories`);
  }
  if (new Set(categories.map((c) => c.key)).size !== categories.length) throw new Error("A category is repeated");
  return categories
    .map((c) => ({ c, ease: easeOf(c, games) }))
    .sort((a, b) => b.ease - a.ease || a.c.key.localeCompare(b.c.key))
    .map(({ c, ease }, i) => ({
      room: i + 1,
      categoryKey: c.key,
      templateId: c.templateId,
      nameEsCl: c.names["es-CL"],
      nameEn: c.names.en,
      validGameIds: [...c.members].map((index) => games[index].id).sort((a, b) => a - b),
      totalGames: c.stats.total,
      eligibleGames: c.stats.eligible,
      topQuartileGames: c.stats.topQuartile,
      ease,
    }));
}

/** What the sample seed does with a date that may already have a chosen puzzle. */
export type SeedDecision = "create" | "replace" | "refuse";

export function seedDecision(existing: { hasRuns: boolean } | undefined, force: boolean): SeedDecision {
  if (!existing) return "create";
  return existing.hasRuns && !force ? "refuse" : "replace";
}
