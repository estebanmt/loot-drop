import { GAME_CONFIG } from "@/config/game";
import { SLOTS, type Slot } from "@/lib/items/names";
import type { Tier } from "@/lib/rarity/tiers";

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
export const REDUCED_PLAN = { switchAt: 900, hitAt: 900, labelAt: 1050, total: 2200 } as const;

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

const STRIKE = { approachEnd: 300, every: 230, impact: 110, crumbleMs: 600, counterGap: 40, counterHit: 200, labelAfterKill: 400, minTotal: 2000 } as const;

export interface Strike {
  slot: Slot;
  tier: Tier | null;
  damage: number;
  /** Boss health left after this strike. */
  left: number;
  at: number;
}

export interface StrikesPlan extends PlanBase {
  strikes: Strike[];
  /** When the boss's counter-attack starts (losses only). */
  counterAt: number | null;
}

/** Strike exchange: one strike per slot in room order, stopping at the one that empties the boss's health. */
export function strikesPlan(f: Fight): StrikesPlan {
  const strikes: Strike[] = [];
  let left = f.requirement;
  for (const [i, slot] of SLOTS.entries()) {
    const tier = f.loadout[slot];
    const damage = tier ? GAME_CONFIG.gearScore[tier] : 0;
    left = Math.max(0, left - damage);
    strikes.push({ slot, tier, damage, left, at: STRIKE.approachEnd + i * STRIKE.every });
    if (left === 0) break;
  }
  const lastImpact = strikes.at(-1)!.at + STRIKE.impact;
  if (f.won) {
    return { strikes, counterAt: null, hitAt: lastImpact, labelAt: lastImpact + STRIKE.labelAfterKill, total: Math.max(STRIKE.minTotal, lastImpact + STRIKE.crumbleMs + 500) };
  }
  const counterAt = strikes.at(-1)!.at + STRIKE.every + STRIKE.counterGap;
  const hitAt = counterAt + STRIKE.counterHit;
  return { strikes, counterAt, hitAt, labelAt: hitAt + 350, total: hitAt + 800 };
}

export const STRIKE_TIMING = STRIKE;

/** The shared part of any encounter's plan. */
export function planOf(id: EncounterId, f: Fight, reduced: boolean): PlanBase {
  if (reduced) return REDUCED_PLAN;
  switch (id) {
    case "clash":
      return CLASH;
    case "strikes":
      return strikesPlan(f);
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
