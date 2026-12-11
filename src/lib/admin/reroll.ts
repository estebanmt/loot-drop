import { GAME_CONFIG, type GameMode } from "@/config/game";
import { seededRandom } from "@/lib/categories/sample";
import { Bitset } from "@/lib/categories/bitset";
import type { FacetKind } from "@/lib/categories/membership";
import type { Category } from "@/lib/categories/templates";
import {
  cooldownFor,
  fitsVariety,
  generatorSeed,
  isCoolingDown,
  scoredRoom,
  scoreRun,
  templatePools,
  valueKeysOf,
  type NeighbourPuzzle,
  type ScoreBreakdown,
  type ScoredRoom,
} from "@/lib/puzzles/generator";
import { fitsRun } from "@/lib/puzzles/sample";

/**
 * Rerolling one room of a puzzle that isn't locked (PLAN.md step 23). The new room comes from the category engine's
 * categories for the puzzle's date and mode, so it keeps the pool rules (§6.2, D9) and Normal's curation; and it
 * must keep the run rules with the other six rooms (D31, `fitsRun`), the variety limits (`fitsVariety`) and the
 * cooldown against nearby days (D54). The other rooms stay as they are. The admin picks among a few seeded draws.
 */

/** A stored room as the run rules see it: its category key, template, names and valid games. */
export interface StoredRoomRef {
  room: number;
  categoryKey: string;
  templateId: string;
  nameEsCl: string;
  nameEn: string;
  validGameIds: readonly number[];
  totalGames: number;
  eligibleGames: number;
  topQuartileGames: number;
}

/**
 * A stored room as a category: the built one with the same key when the engine still builds it, else one made from
 * what was stored (its games mapped onto the snapshot), so the run rules can always compare against it.
 */
export function roomCategory(
  room: StoredRoomRef,
  built: ReadonlyMap<string, Category>,
  indexById: ReadonlyMap<number, number>,
  size: number,
  mode: GameMode,
): Category {
  const found = built.get(room.categoryKey);
  if (found) return found;
  const members = Bitset.of(
    size,
    room.validGameIds.flatMap((id) => (indexById.has(id) ? [indexById.get(id)!] : [])),
  );
  return {
    key: room.categoryKey,
    mode,
    templateId: room.templateId,
    values: valueKeysOf(room.categoryKey).map((key) => {
      const kind = key.slice(0, key.indexOf(":")) as FacetKind;
      return { key, kind, slug: key.slice(key.indexOf(":") + 1), label: key, phrases: {}, members, size: members.count() };
    }),
    names: { "es-CL": room.nameEsCl, en: room.nameEn },
    members,
    stats: { total: room.totalGames, eligible: room.eligibleGames, topQuartile: room.topQuartileGames },
  };
}

export interface RerollContext {
  /** The engine's categories for the puzzle's date and mode. */
  categories: readonly Category[];
  /** The puzzle's rooms as categories, room 1 first. */
  rooms: readonly Category[];
  /** The room to replace (1–7). */
  room: number;
  mode: GameMode;
  date: string;
  /** Nearby days' puzzles, as the generator's cooldown sees them (`neighboursFor`). */
  neighbours: readonly NeighbourPuzzle[];
}

/** Every category that may replace the room: not the current one, and within the run rules, variety and cooldown. */
export function rerollPool({ categories, rooms, room, mode, date, neighbours }: RerollContext): Category[] {
  if (!Number.isInteger(room) || room < 1 || room > rooms.length) throw new Error(`No room ${room}`);
  const current = rooms[room - 1];
  const others = rooms.filter((_, i) => i !== room - 1);
  const cooldown = cooldownFor(date, mode, neighbours);
  const mine = categories.filter((c) => c.mode === mode);
  const overlapping = mine.filter((c) => cooldown.overlapping.has(c.key));
  return mine.filter(
    (c) =>
      c.key !== current.key &&
      !isCoolingDown(c, cooldown, overlapping) &&
      fitsRun(c, others) &&
      fitsVariety(c, others, mode),
  );
}

export interface RerollOption {
  category: Category;
  /** The puzzle's score with this room in place of the current one. */
  breakdown: ScoreBreakdown;
}

/** The seed of a reroll's `page`-th set of options for a room, distinct from the generator's attempts. */
export const rerollSeed = (date: string, mode: GameMode, room: number, page: number) =>
  generatorSeed(date, mode, 1_000_000 + room * 1_000 + page);

/**
 * `count` options, drawn as the generator draws rooms: a template by weight, then one of its categories. Each
 * option has a different template where the pool allows. Seeded, so the same page shows the same options.
 */
export function rerollOptions(
  context: RerollContext,
  page = 0,
  count: number = GAME_CONFIG.admin.rerollOptions,
): { options: RerollOption[]; poolSize: number } {
  const pool = rerollPool(context);
  const random = seededRandom(rerollSeed(context.date, context.mode, context.room, page));
  let live = templatePools(pool, context.mode).map((p) => ({ ...p, left: [...p.categories] }));
  const picks: Category[] = [];
  while (picks.length < count && live.length) {
    const total = live.reduce((sum, p) => sum + p.weight, 0);
    let r = random() * total;
    let t = 0;
    while (t < live.length - 1 && (r -= live[t].weight) >= 0) t++;
    const chosen = live[t];
    picks.push(chosen.left[Math.floor(random() * chosen.left.length)]);
    live = live.filter((p) => p !== chosen);
  }
  const scored = context.rooms.map(scoredRoom);
  return {
    options: picks.map((category) => ({ category, breakdown: scoreWith(scored, context.room, scoredRoom(category), context.mode) })),
    poolSize: pool.length,
  };
}

/** The run's score with room `room` replaced. */
export function scoreWith(rooms: readonly ScoredRoom[], room: number, replacement: ScoredRoom, mode: GameMode): ScoreBreakdown {
  return scoreRun(
    rooms.map((r, i) => (i === room - 1 ? replacement : r)),
    mode,
  );
}

/** The category chosen to replace the room, if it's still allowed (checked again when the admin applies it). */
export function checkReroll(context: RerollContext, categoryKey: string): Category | { error: string } {
  const choice = rerollPool(context).find((c) => c.key === categoryKey);
  if (choice) return choice;
  const exists = context.categories.some((c) => c.key === categoryKey && c.mode === context.mode);
  return {
    error: exists
      ? "That category no longer fits this puzzle (run rules, variety or cooldown): draw the options again."
      : "That category isn't one the engine builds for this date and mode.",
  };
}
