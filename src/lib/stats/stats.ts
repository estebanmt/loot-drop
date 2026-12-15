import { GAME_CONFIG, type GameMode } from "@/config/game";
import type { LookId } from "@/lib/character/looks";
import { addDays } from "@/lib/puzzles/day";
import { TIERS, type Tier } from "@/lib/rarity/tiers";

/** One finished run, as the browser remembers it (spec §9). */
export interface HistoryEntry {
  date: string;
  mode: GameMode;
  gs: number;
  won: boolean;
  /** The 7 rooms' tiers, null for empty slots. */
  rooms: (Tier | null)[];
  /** The character the run was played with (step 28; entries from before it have none: the regular adventurer). */
  look?: LookId;
}

export interface ModeStats {
  played: number;
  wins: number;
  /** 0–100, rounded. */
  winRate: number;
  /** Consecutive days won, ending today or yesterday (today may not be played yet). */
  currentStreak: number;
  bestStreak: number;
  bestGs: number;
  tierCounts: Record<Tier, number>;
  emptySlots: number;
}

/** Whether a date counts toward stats: never before launch (D18, the E2E date 2000-01-01). */
export const countsForStats = (date: string, launchDate: string = GAME_CONFIG.day.launchDate) => date >= launchDate;

/**
 * Stats for one mode from its history (spec §9). A streak is a run of consecutive puzzle days won; a loss or
 * a missed day ends it (D35).
 */
export function computeStats(history: readonly HistoryEntry[], today: string): ModeStats {
  const entries = [...new Map(history.filter((h) => countsForStats(h.date)).map((h) => [h.date, h])).values()].sort(
    (a, b) => a.date.localeCompare(b.date),
  );
  const tierCounts = Object.fromEntries(TIERS.map((t) => [t, 0])) as Record<Tier, number>;
  let emptySlots = 0;
  let bestStreak = 0;
  let streak = 0;
  let previous: string | null = null;
  for (const e of entries) {
    for (const tier of e.rooms) {
      if (tier) tierCounts[tier]++;
      else emptySlots++;
    }
    if (e.won) {
      streak = previous !== null && addDays(previous, 1) === e.date && streak > 0 ? streak + 1 : 1;
      bestStreak = Math.max(bestStreak, streak);
    } else {
      streak = 0;
    }
    previous = e.date;
  }
  const last = entries.at(-1);
  const currentStreak = last && last.won && (last.date === today || addDays(last.date, 1) === today) ? streak : 0;
  const wins = entries.filter((e) => e.won).length;
  return {
    played: entries.length,
    wins,
    winRate: entries.length ? Math.round((wins / entries.length) * 100) : 0,
    currentStreak,
    bestStreak,
    bestGs: entries.reduce((best, e) => Math.max(best, e.gs), 0),
    tierCounts,
    emptySlots,
  };
}
