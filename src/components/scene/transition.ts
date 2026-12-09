import { GAME_CONFIG } from "@/config/game";
import type { Tier } from "@/lib/rarity/tiers";

/**
 * The room-to-room sequence as a plan of timed phases (PLAN.md steps 13 and 15, spec §10.1). The room screen plays
 * the phases in order; with reduced motion the walking phases take no time and rooms change with fades only.
 */

export type ScenePhase = "walkToChest" | "chestOpen" | "reveal" | "miss" | "walkOut" | "fadeOut" | "walkIn" | "fadeIn" | "standoff" | "fight";

export interface PhaseStep {
  phase: ScenePhase;
  ms: number;
}

export type Timings = typeof GAME_CONFIG.transitions;

/** How much longer the loot of `tier` stays up (DECISIONS L3: Epic +250 ms, Legendary +500 ms). */
export const extraHoldMs = (tier: Tier | null, t: Timings = GAME_CONFIG.transitions): number => (tier ? (t.extraRevealHoldMs[tier] ?? 0) : 0);

/** The room-to-room limit after a room that gave `tier` (null: a wrong answer or a timeout). */
export const roomToRoomLimitMs = (tier: Tier | null, t: Timings = GAME_CONFIG.transitions): number => t.maxRoomToRoomMs + extraHoldMs(tier, t);

/** Entering a room: walk in (or fade in with reduced motion). */
export function enterPlan(reduced: boolean, t: Timings = GAME_CONFIG.transitions): PhaseStep[] {
  return reduced ? [{ phase: "fadeIn", ms: t.fadeMs }] : [{ phase: "walkIn", ms: t.walkInMs }];
}

/**
 * After a room resolves with `tier` (null: a wrong answer or a timeout): the adventurer walks to the chest and
 * tries it, the loot holds (longer for Epic and Legendary) or the failure shows, then (unless it was the last
 * room) the way into the next room. The plan ends when the next room's input should become active.
 */
export function resolvePlan(tier: Tier | null, last: boolean, reduced: boolean, t: Timings = GAME_CONFIG.transitions): PhaseStep[] {
  const steps: PhaseStep[] = [
    { phase: "walkToChest", ms: reduced ? 0 : t.walkToChestMs },
    { phase: "chestOpen", ms: reduced ? 0 : t.chestOpenMs },
    tier ? { phase: "reveal", ms: t.revealHoldMs + extraHoldMs(tier, t) } : { phase: "miss", ms: t.missHoldMs },
  ];
  if (last) return steps;
  return [...steps, { phase: "walkOut", ms: reduced ? 0 : t.walkOutMs }, { phase: "fadeOut", ms: t.fadeMs }, ...enterPlan(reduced, t)];
}

export const planMs = (steps: readonly PhaseStep[]) => steps.reduce((sum, s) => sum + s.ms, 0);
