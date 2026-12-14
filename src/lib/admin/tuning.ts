import { GAME_CONFIG, type GameMode } from "@/config/game";
import { bossRequirement } from "@/lib/scoring/boss";
import { MAX_GS } from "@/lib/scoring/gs";

/**
 * The admin page's tuning panel (PLAN.md step 23): per mode and day, how many runs finished, how many beat the
 * boss, and how the Gear Score spread. Step 25 tunes the boss requirements (§4: aim for 30–40 % wins).
 */

export interface DayRuns {
  date: string;
  mode: GameMode;
  started: number;
  /** Total GS of each finished run. */
  gs: readonly number[];
  wins: number;
  /** Per room (1–7): finished runs that answered it correctly. */
  correctByRoom: readonly number[];
}

export interface GsBucket {
  /** Inclusive. */
  from: number;
  /** Exclusive. */
  to: number;
  count: number;
}

export interface DaySummary {
  date: string;
  mode: GameMode;
  started: number;
  finished: number;
  wins: number;
  /** 0–1; null with no finished run. */
  winRate: number | null;
  meanGs: number | null;
  medianGs: number | null;
  requirement: number;
  /** From 0 up to the bucket holding the larger of the highest GS and the requirement. */
  buckets: GsBucket[];
  /** Per room, the share of finished runs that answered it (null with none). */
  roomRates: (number | null)[];
}

export function median(values: readonly number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Counts of `gs` in buckets of `width`, from 0 to the bucket holding `upTo` (the last bucket includes `MAX_GS`). */
export function gsBuckets(gs: readonly number[], upTo: number, width: number = GAME_CONFIG.admin.gsBucket): GsBucket[] {
  const top = Math.min(MAX_GS, Math.max(upTo, ...gs));
  const n = Math.floor(top / width) + 1;
  const buckets = Array.from({ length: n }, (_, i) => ({ from: i * width, to: (i + 1) * width, count: 0 }));
  for (const value of gs) buckets[Math.min(n - 1, Math.floor(Math.max(0, value) / width))].count++;
  return buckets;
}

export function summariseDay(day: DayRuns): DaySummary {
  const finished = day.gs.length;
  const requirement = bossRequirement(day.mode, day.date);
  return {
    date: day.date,
    mode: day.mode,
    started: day.started,
    finished,
    wins: day.wins,
    winRate: finished ? day.wins / finished : null,
    meanGs: finished ? day.gs.reduce((a, b) => a + b, 0) / finished : null,
    medianGs: median(day.gs),
    requirement,
    buckets: gsBuckets(day.gs, requirement),
    roomRates: Array.from({ length: GAME_CONFIG.rooms }, (_, i) => (finished ? (day.correctByRoom[i] ?? 0) / finished : null)),
  };
}
