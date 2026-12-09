import { GAME_CONFIG } from "@/config/game";
import { SLOTS, type Slot } from "@/lib/items/names";
import type { Tier } from "@/lib/rarity/tiers";
import { gsForTier } from "@/lib/scoring/gs";

import type { PhaseStep } from "./transition";

/**
 * The boss fight after room 7 (PLAN.md step 17, DECISIONS L4: strike exchange), as a pure plan. The adventurer
 * strikes once per item in room order, each strike taking that item's GS off the boss's health (the mode's
 * requirement); the strike that empties it ends the fight, and if seven strikes don't, the boss hits back once.
 * The outcome is always the one given (the server's `bossOutcome`, or the dev "force boss"): the plan bends the
 * strikes to it rather than the other way round.
 */

export type Loadout = Readonly<Record<Slot, Tier | null>>;

export interface Strike {
  slot: Slot;
  tier: Tier | null;
  /** Health taken off (the item's GS, or what the fight needs to match the given outcome). */
  damage: number;
  /** The boss's health after this strike. */
  left: number;
  /** When the strike starts, in ms from the start of the fight. */
  at: number;
}

export interface BossFightPlan {
  won: boolean;
  /** The boss's health at the start: the mode's requirement. */
  health: number;
  /** The total GS of the loadout. */
  gs: number;
  strikes: Strike[];
  /** When the boss's counter-attack starts (losses only). */
  counterAt: number | null;
  /** When the deciding blow lands: the last strike on a win, the boss's counter on a loss. */
  hitAt: number;
  labelAt: number;
  total: number;
  reduced: boolean;
}

const B = GAME_CONFIG.boss;

/** The loadout worn into the boss room: each room's tier in its slot (empty for a miss). */
export function loadoutFromRooms(rooms: readonly { slot: Slot; tier?: Tier | null }[]): Loadout {
  const loadout = Object.fromEntries(SLOTS.map((s) => [s, null])) as Record<Slot, Tier | null>;
  for (const r of rooms) loadout[r.slot] = r.tier ?? null;
  return loadout;
}

export const loadoutGs = (loadout: Loadout) => SLOTS.reduce((n, s) => n + (loadout[s] ? gsForTier(loadout[s]) : 0), 0);

/**
 * The fight for a loadout against a boss of `health`, ending as `won` says. With real results the item damage
 * decides it on its own (the server's check is the same sum); when the outcome is forced against the gear, the
 * last strike finishes the boss (a win) or the boss holds on with 1 health (a loss).
 */
export function bossFightPlan({ loadout, health, won, reduced = false }: { loadout: Loadout; health: number; won: boolean; reduced?: boolean }): BossFightPlan {
  const gs = loadoutGs(loadout);
  const strikes: Strike[] = [];
  let left = health;
  for (const [i, slot] of SLOTS.entries()) {
    const tier = loadout[slot];
    let damage = tier ? gsForTier(tier) : 0;
    const last = i === SLOTS.length - 1;
    if (!won && left - damage <= 0) damage = left - 1;
    if (won && last && left - damage > 0) damage = left;
    damage = Math.max(0, damage);
    // An overkill shows the item's whole GS; the health stops at 0.
    left = Math.max(0, left - damage);
    strikes.push({ slot, tier, damage, left, at: B.approachMs + i * B.strikeEveryMs });
    if (left === 0) break;
  }
  const lastImpact = strikes.at(-1)!.at + B.strikeImpactMs;
  const base = { won, health, gs, strikes, reduced };
  if (reduced) return { ...base, counterAt: null, hitAt: B.reducedSwitchMs, labelAt: B.reducedLabelMs, total: B.reducedTotalMs };
  if (won) {
    return { ...base, counterAt: null, hitAt: lastImpact, labelAt: lastImpact + B.labelAfterKillMs, total: Math.max(B.minFightMs, lastImpact + B.endAfterKillMs) };
  }
  const counterAt = strikes.at(-1)!.at + B.strikeEveryMs + B.counterGapMs;
  const hitAt = counterAt + B.counterHitMs;
  return { ...base, counterAt, hitAt, labelAt: hitAt + B.labelAfterHitMs, total: Math.max(B.minFightMs, hitAt + B.endAfterHitMs) };
}

/** Health left at time `t` (the bar drains over 120 ms after each impact). */
export function healthAt(plan: BossFightPlan, t: number): number {
  if (plan.reduced) return t >= plan.hitAt ? plan.strikes.at(-1)!.left : plan.health;
  const landed = plan.strikes.filter((s) => t >= s.at + B.strikeImpactMs);
  if (!landed.length) return plan.health;
  const last = landed.at(-1)!;
  const before = landed.length > 1 ? landed.at(-2)!.left : plan.health;
  const p = Math.min(1, (t - last.at - B.strikeImpactMs) / 120);
  return before + (last.left - before) * (1 - (1 - p) ** 2);
}

/**
 * From room 7 into the boss room: out through the door, a fade, in from the left to face the boss, then the
 * fight (whose length is the plan's). With reduced motion the walks take no time.
 */
export function bossEnterPlan(reduced: boolean, fightMs: number): PhaseStep[] {
  const t = GAME_CONFIG.transitions;
  return reduced
    ? [
        { phase: "fadeOut", ms: t.fadeMs },
        { phase: "fadeIn", ms: t.fadeMs },
        { phase: "standoff", ms: GAME_CONFIG.boss.standoffMs },
        { phase: "fight", ms: fightMs },
      ]
    : [
        { phase: "walkOut", ms: t.walkOutMs },
        { phase: "fadeOut", ms: t.fadeMs },
        { phase: "walkIn", ms: t.walkInMs },
        { phase: "standoff", ms: GAME_CONFIG.boss.standoffMs },
        { phase: "fight", ms: fightMs },
      ];
}
