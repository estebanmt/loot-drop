import { bossFightPlan, type BossFightPlan } from "@/components/scene/boss-fight";
import { GAME_CONFIG } from "@/config/game";

import type { Fight } from "./fight";

/**
 * The boss lab's four encounters (PLAN.md step 16) and their timelines in ms from the moment the adventurer
 * faces the boss. Pure, so the tests can check every Gear Score: each lasts 2–4 s (spec §10.1) and its loser is
 * the one `bossOutcome` names.
 */

export const ENCOUNTER_IDS = ["clash", "strikes", "charge", "duel"] as const;
export type EncounterId = (typeof ENCOUNTER_IDS)[number];

export const ENCOUNTERS: Record<EncounterId, { letter: string; name: string; summary: string; margin: string }> = {
  clash: {
    letter: "A",
    name: "Power clash",
    summary:
      "Gear against boss. The adventurer's items light up one by one and the GS counts up; then both fire a beam and the point where they meet is pushed towards the weaker side. The bar on top is a tug of war between your GS and the boss's requirement.",
    margin: "A rout pushes straight through; a near thing sways back towards the winner before it breaks.",
  },
  strikes: {
    letter: "B",
    name: "Strike exchange",
    summary:
      "The adventurer strikes once per item, in room order; each hit takes that item's GS off the boss's health, which is the requirement. Health gone: the boss falls. Seven strikes and still standing: the boss hits back once.",
    margin: "A rout ends in two or three strikes; a near loss leaves a sliver of health. Empty slots miss.",
  },
  charge: {
    letter: "C",
    name: "Single charge",
    summary:
      "A gauge fills to your GS, with a mark at the boss's requirement. The adventurer charges across the room: impact, a freeze frame, then the boss shatters or the adventurer bounces off.",
    margin: "The gauge shows how far past (or short of) the mark; a rout shakes the room harder.",
  },
  duel: {
    letter: "D",
    name: "Silhouette duel",
    summary:
      "The room goes dark and both become silhouettes against a red moon, their GS beneath them. A glint, they dash past each other in one slash, a pause… and one of them falls.",
    margin: "In a near thing the winner drops to one knee before the loser falls.",
  },
};

/** What every encounter shares: when the loser is hit, when the outcome is written, and when it's over. */
export interface PlanBase {
  hitAt: number;
  labelAt: number;
  total: number;
}

/** Reduced motion: the standoff, a fade to the outcome, the label (spec §10.1: simpler fades). */
export const REDUCED_PLAN = {
  switchAt: GAME_CONFIG.boss.reducedSwitchMs,
  hitAt: GAME_CONFIG.boss.reducedSwitchMs,
  labelAt: GAME_CONFIG.boss.reducedLabelMs,
  total: GAME_CONFIG.boss.reducedTotalMs,
} as const;

export const CLASH = { countFrom: 150, perItem: 90, fireAt: 850, hitAt: 2350, labelAt: 2650, total: 3200 } as const;

export const CHARGE = { gaugeFrom: 100, gaugeTo: 800, dashAt: 850, hitAt: 1150, freezeEnd: 1350, settleEnd: 1950, labelAt: 1950, total: 2700 } as const;

export const DUEL = {
  darkEnd: 400,
  numbersAt: 450,
  glintAt: 1000,
  dashAt: 1250,
  dashEnd: 1400,
  kneelAt: 1800,
  hitAt: 2200,
  colourEnd: 2650,
  labelAt: 2500,
  total: 3200,
} as const;

/** Strike exchange (the one chosen, L4): the game's own plan (`src/components/scene/boss-fight.ts`). */
export function strikesPlan(f: Fight, reduced = false): BossFightPlan {
  return bossFightPlan({ loadout: f.loadout, health: f.requirement, won: f.won, reduced });
}

/** The shared part of any encounter's plan. */
export function planOf(id: EncounterId, f: Fight, reduced: boolean): PlanBase {
  if (id === "strikes") return strikesPlan(f, reduced);
  if (reduced) return REDUCED_PLAN;
  switch (id) {
    case "clash":
      return CLASH;
    case "charge":
      return CHARGE;
    case "duel":
      return DUEL;
  }
}

/**
 * Power clash: where the beams meet, from −1 (at the adventurer) to 1 (at the boss), over the push. A rout pushes
 * straight to the loser; a near thing first sways towards the winner, then breaks.
 */
export function clashFrames(f: Fight): [number, number][] {
  const sign = f.won ? 1 : -1;
  const c = f.closeness;
  const span = CLASH.hitAt - CLASH.fireAt;
  const at = (p: number) => CLASH.fireAt + span * p;
  return [
    [at(0), 0],
    [at(0.25), sign * (0.15 - 0.45 * c)],
    [at(0.5), sign * (0.35 - 0.2 * c)],
    [at(0.78), sign * (0.6 - 0.45 * c)],
    [at(1), sign],
  ];
}
