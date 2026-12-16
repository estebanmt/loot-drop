import { GAME_CONFIG } from "@/config/game";
import type { Tier } from "@/lib/rarity/tiers";

/**
 * The way between rooms as plans of timed phases (PLAN.md steps 13, 15 and 29, spec §10.1). After an answer the
 * room screen plays the outcome's plan, then waits for the player (D88); going on plays the advance plan into the
 * next room. With reduced motion the walking phases take no time and rooms change with fades only.
 */

export type ScenePhase = "walkToChest" | "chestOpen" | "reveal" | "miss" | "walkOut" | "fadeOut" | "walkIn" | "fadeIn" | "standoff" | "fight";

export interface PhaseStep {
  phase: ScenePhase;
  ms: number;
}

export type Timings = typeof GAME_CONFIG.transitions;

/** How much longer the loot of `tier` stays up (DECISIONS L3: Epic +250 ms, Legendary +500 ms). */
export const extraHoldMs = (tier: Tier | null, t: Timings = GAME_CONFIG.transitions): number => (tier ? (t.extraRevealHoldMs[tier] ?? 0) : 0);

/** The limit from the answer's reply to the way on showing, after a room that gave `tier` (null: a miss). */
export const outcomeLimitMs = (tier: Tier | null, t: Timings = GAME_CONFIG.transitions): number => t.maxOutcomeMs + extraHoldMs(tier, t);

/** The limit from the player's tap (or Enter) to asking for the next room. */
export const advanceLimitMs = (t: Timings = GAME_CONFIG.transitions): number => t.maxAdvanceMs;

/** Entering a room: walk in (or fade in with reduced motion). */
export function enterPlan(reduced: boolean, t: Timings = GAME_CONFIG.transitions): PhaseStep[] {
  return reduced ? [{ phase: "fadeIn", ms: t.fadeMs }] : [{ phase: "walkIn", ms: t.walkInMs }];
}

/**
 * After a room resolves with `tier` (null: a wrong answer or a timeout): the adventurer walks to the chest and
 * tries it, then the loot holds (longer for Epic and Legendary) or the failure shows. The plan ends when the way on
 * shows (or, after room 7, when the walk to the boss starts).
 */
export function outcomePlan(tier: Tier | null, reduced: boolean, t: Timings = GAME_CONFIG.transitions): PhaseStep[] {
  return [
    { phase: "walkToChest", ms: reduced ? 0 : t.walkToChestMs },
    { phase: "chestOpen", ms: reduced ? 0 : t.chestOpenMs },
    tier ? { phase: "reveal", ms: t.revealHoldMs + extraHoldMs(tier, t) } : { phase: "miss", ms: t.missHoldMs },
  ];
}

/**
 * The player went on: out through the door, the fade, and into the next room (fades only with reduced motion).
 * The plan ends when the next room should be started.
 */
export function advancePlan(reduced: boolean, t: Timings = GAME_CONFIG.transitions): PhaseStep[] {
  return [{ phase: "walkOut", ms: reduced ? 0 : t.walkOutMs }, { phase: "fadeOut", ms: t.fadeMs }, ...enterPlan(reduced, t)];
}

export const planMs = (steps: readonly PhaseStep[]) => steps.reduce((sum, s) => sum + s.ms, 0);
