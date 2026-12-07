import { GAME_CONFIG, modeConfig, type GameMode } from "@/config/game";
import { percentileValue } from "@/lib/popularity/prior";

import { Bitset } from "./bitset";

/** The popularity sets the pool rules measure against (spec §6.2, D8). */
export interface PoolContext {
  /** Normal's popularity floor: the catalogue's 70th percentile. */
  floor: number;
  /** Floor-eligible games (Normal's pool). */
  normalPool: Bitset;
  /** Popularity at Normal's top quartile. */
  topQuartileFrom: number;
  /** Floor-eligible games in the top quartile of Normal's pool. */
  topQuartile: Bitset;
}

export function poolContext(popularity: readonly number[]): PoolContext {
  const { normalFloorPercentile } = GAME_CONFIG.popularity;
  const floor = percentileValue(popularity, normalFloorPercentile);
  const normalPool = new Bitset(popularity.length);
  popularity.forEach((p, i) => p >= floor && normalPool.add(i));
  const topQuartileFrom = percentileValue(
    popularity.filter((p) => p >= floor),
    GAME_CONFIG.categories.topQuartilePercentile,
  );
  const topQuartile = new Bitset(popularity.length);
  popularity.forEach((p, i) => p >= topQuartileFrom && topQuartile.add(i));
  return { floor, normalPool, topQuartileFrom, topQuartile };
}

export interface PoolStats {
  /** Valid answers in the whole catalogue (both modes accept any game, D8). */
  total: number;
  /** Of them, floor-eligible (Normal's pool). */
  eligible: number;
  /** Of them, in Normal's top quartile. */
  topQuartile: number;
}

export function poolStats(members: Bitset, ctx: PoolContext): PoolStats {
  return {
    total: members.count(),
    eligible: members.andCount(ctx.normalPool),
    topQuartile: members.andCount(ctx.topQuartile),
  };
}

/**
 * Why a category's pool breaks the mode's rules (empty when it passes):
 * - Normal: 40–400 floor-eligible games, at least 10 of them in the top popularity quartile.
 * - Hardcore: 15–150 games in the whole catalogue.
 *
 * `single` is the facet kind and key of a one-facet category: some kinds have their own minimum, and some
 * kinds and keys no maximum (`pool.minGamesByKind`, `pool.uncappedKinds`, `pool.uncappedKeys`, D39, D40).
 */
export function poolProblems(mode: GameMode, stats: PoolStats, single?: { kind: string; key: string }): string[] {
  const { pool } = modeConfig(mode);
  const problems: string[] = [];
  const size = mode === "normal" ? stats.eligible : stats.total;
  const what = mode === "normal" ? "floor-eligible games" : "games";
  const min = (single ? pool.minGamesByKind[single.kind] : undefined) ?? pool.minGames;
  const capped = !single || !(pool.uncappedKinds.includes(single.kind) || pool.uncappedKeys.includes(single.key));
  if (size < min) problems.push(`${size} ${what} (minimum ${min})`);
  if (capped && size > pool.maxGames) problems.push(`${size} ${what} (maximum ${pool.maxGames})`);
  if (stats.topQuartile < pool.minTopQuartileGames) {
    problems.push(`${stats.topQuartile} in the top quartile (minimum ${pool.minTopQuartileGames})`);
  }
  if (stats.eligible < pool.minFloorEligibleGames) {
    problems.push(`${stats.eligible} floor-eligible games (minimum ${pool.minFloorEligibleGames})`);
  }
  return problems;
}

/**
 * A combined category must be cut by every part (D9 combinations): for each part, the combination may hold
 * at most `maxPartOverlap` of what the other parts give together. "Mario games published by Nintendo" fails:
 * nearly every Mario game is a Nintendo game, so "published by Nintendo" adds nothing.
 *
 * `combined` is the size of the whole intersection; `withoutPart[i]` the size without part i.
 */
export function everyPartCuts(combined: number, withoutPart: readonly number[]): boolean {
  const max = GAME_CONFIG.categories.maxPartOverlap;
  return withoutPart.every((size) => combined <= max * size);
}
