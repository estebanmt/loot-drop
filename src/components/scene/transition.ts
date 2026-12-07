import { GAME_CONFIG } from "@/config/game";

/**
 * The room-to-room sequence as a plan of timed phases (PLAN.md step 13, spec §10.1). The room screen plays the
 * phases in order; with reduced motion the walking phases take no time and rooms change with fades only.
 */

export type ScenePhase = "walkToChest" | "chestOpen" | "reveal" | "miss" | "walkOut" | "fadeOut" | "walkIn" | "fadeIn";

export interface PhaseStep {
  phase: ScenePhase;
  ms: number;
}

export type Timings = typeof GAME_CONFIG.transitions;

/** Entering a room: walk in (or fade in with reduced motion). */
export function enterPlan(reduced: boolean, t: Timings = GAME_CONFIG.transitions): PhaseStep[] {
  return reduced ? [{ phase: "fadeIn", ms: t.fadeMs }] : [{ phase: "walkIn", ms: t.walkInMs }];
}

/**
 * After a room resolves: its outcome, then (unless it was the last room) the way into the next room.
 * The plan ends when the next room's input should become active.
 */
export function resolvePlan(outcome: "correct" | "miss", last: boolean, reduced: boolean, t: Timings = GAME_CONFIG.transitions): PhaseStep[] {
  const steps: PhaseStep[] =
    outcome === "correct"
      ? [
          { phase: "walkToChest", ms: reduced ? 0 : t.walkToChestMs },
          { phase: "chestOpen", ms: reduced ? 0 : t.chestOpenMs },
          { phase: "reveal", ms: t.revealHoldMs },
        ]
      : [{ phase: "miss", ms: t.missHoldMs }];
  if (last) return steps;
  return [...steps, { phase: "walkOut", ms: reduced ? 0 : t.walkOutMs }, { phase: "fadeOut", ms: t.fadeMs }, ...enterPlan(reduced, t)];
}

export const planMs = (steps: readonly PhaseStep[]) => steps.reduce((sum, s) => sum + s.ms, 0);
