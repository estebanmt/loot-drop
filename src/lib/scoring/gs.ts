import { GAME_CONFIG } from "@/config/game";
import type { Tier } from "@/lib/rarity/tiers";

/** A room's result: the tier of the item found, or null for an empty slot (wrong answer or timeout). */
export type RoomOutcome = Tier | null;

/** Gear Score of one room (spec §4): 10 / 25 / 45 / 70 / 100, 0 for an empty slot. */
export const gsForTier = (tier: RoomOutcome): number => (tier === null ? 0 : GAME_CONFIG.gearScore[tier]);

/** Highest possible Gear Score: a Legendary item in every room (700). */
export const MAX_GS = GAME_CONFIG.rooms * GAME_CONFIG.gearScore.legendary;

/** Total Gear Score of a run's rooms. Accepts a run in progress (fewer rooms than the full run). */
export function totalGs(rooms: readonly RoomOutcome[]): number {
  if (rooms.length > GAME_CONFIG.rooms) throw new Error(`A run has ${GAME_CONFIG.rooms} rooms, got ${rooms.length}`);
  return rooms.reduce((sum, tier) => sum + gsForTier(tier), 0);
}
