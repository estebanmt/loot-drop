import { GAME_CONFIG, type GameMode } from "@/config/game";
import { SLOTS, type Slot } from "@/lib/items/names";
import { TIERS, type Tier } from "@/lib/rarity/tiers";
import { bossOutcome, latestBossRequirements } from "@/lib/scoring/boss";

/**
 * The boss lab's fight model (PLAN.md step 16): a Gear Score, the loadout that adds up to it, and the outcome the
 * server would give (`bossOutcome`). Every encounter draws the same fight; only the way it plays differs.
 */

export type { Loadout } from "@/components/scene/boss-fight";
import type { Loadout } from "@/components/scene/boss-fight";

export interface Fight {
  mode: GameMode;
  gs: number;
  requirement: number;
  won: boolean;
  /** GS above (positive) or below (negative) the requirement. */
  margin: number;
  /** The margin as a share of the requirement, clamped to −1…1: 0 is a photo finish, ±1 a rout. */
  edge: number;
  /** 1 for a photo finish, falling to 0 once the margin reaches half the requirement. */
  closeness: number;
  loadout: Loadout;
  /** The best tier worn (null with no loot): the colour of the adventurer's power. */
  best: Tier | null;
}

const GS = GAME_CONFIG.gearScore;
const CHOICES: readonly (Tier | null)[] = [null, ...TIERS];
const gsOf = (tier: Tier | null) => (tier ? GS[tier] : 0);
export const MAX_GS = SLOTS.length * GS.legendary;

/** reach[k][s]: k items can add up to s. */
const reach: boolean[][] = (() => {
  const rows = [Array.from({ length: MAX_GS + 1 }, (_, s) => s === 0)];
  for (let k = 1; k <= SLOTS.length; k++) {
    rows.push(Array.from({ length: MAX_GS + 1 }, (_, s) => CHOICES.some((c) => s - gsOf(c) >= 0 && rows[k - 1][s - gsOf(c)])));
  }
  return rows;
})();

/** The nearest Gear Score seven items can add up to (ties go down). */
export function snapGs(target: number): number {
  const t = Math.max(0, Math.min(MAX_GS, Math.round(target)));
  for (let d = 0; d <= MAX_GS; d++) {
    if (t - d >= 0 && reach[SLOTS.length][t - d]) return t - d;
    if (t + d <= MAX_GS && reach[SLOTS.length][t + d]) return t + d;
  }
  return 0;
}

/**
 * How much of the Gear Score each slot leans towards, in the order slots are filled: a real run mixes tiers, so a
 * loadout of seven equal items would look made up.
 */
const LEAN: readonly [Slot, number][] = [
  ["weapon", 1.5],
  ["chestArmour", 0.7],
  ["helm", 1.2],
  ["offHand", 0.5],
  ["boots", 1.0],
  ["gloves", 1.3],
  ["trinket", 0.8],
];

/** A mixed loadout adding up to `gs` (snapped): each slot takes the feasible tier nearest its share of what's left. */
export function loadoutFor(target: number): { gs: number; loadout: Loadout } {
  const gs = snapGs(target);
  const loadout = {} as Record<Slot, Tier | null>;
  let left = gs;
  LEAN.forEach(([slot, lean], i) => {
    const after = SLOTS.length - i - 1;
    const share = (left * lean) / LEAN.slice(i).reduce((sum, [, w]) => sum + w, 0);
    const fits = CHOICES.filter((c) => left - gsOf(c) >= 0 && reach[after][left - gsOf(c)]);
    const pick = fits.reduce((a, b) => (Math.abs(gsOf(b) - share) < Math.abs(gsOf(a) - share) ? b : a));
    loadout[slot] = pick;
    left -= gsOf(pick);
  });
  return { gs, loadout };
}

export function fight(target: number, mode: GameMode): Fight {
  const { gs, loadout } = loadoutFor(target);
  const o = bossOutcome(gs, mode, latestBossRequirements().from);
  const edge = Math.max(-1, Math.min(1, o.margin / o.requirement));
  const best = [...TIERS].reverse().find((tier) => SLOTS.some((s) => loadout[s] === tier)) ?? null;
  return { mode, gs, requirement: o.requirement, won: o.won, margin: o.margin, edge, closeness: Math.max(0, 1 - Math.abs(edge) / 0.5), loadout, best };
}

/** The lab's quick picks: a rout and a near thing on each side of the requirement. */
export function presets(mode: GameMode): { label: string; gs: number }[] {
  const need = latestBossRequirements()[mode];
  let narrowLoss = need - 1;
  while (narrowLoss > 0 && !reach[SLOTS.length][narrowLoss]) narrowLoss--;
  let narrowWin = need;
  while (!reach[SLOTS.length][narrowWin]) narrowWin++;
  return [
    { label: "Crushing loss", gs: snapGs(need * 0.3) },
    { label: "Narrow loss", gs: narrowLoss },
    { label: "Narrow win", gs: narrowWin },
    { label: "Crushing win", gs: snapGs(Math.min(MAX_GS, need * 2.6)) },
  ];
}

/** 0…1 progress of `t` between `a` and `b`. */
export const prog = (t: number, a: number, b: number) => (b <= a ? (t >= b ? 1 : 0) : Math.max(0, Math.min(1, (t - a) / (b - a))));
export const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
export const easeOut = (p: number) => 1 - (1 - p) ** 2;
export const easeIn = (p: number) => p * p;
export const smooth = (p: number) => p * p * (3 - 2 * p);
/** A value through keyframes [time, value], smoothed between them. */
export function keyframes(t: number, frames: readonly (readonly [number, number])[]): number {
  if (t <= frames[0][0]) return frames[0][1];
  for (let i = 1; i < frames.length; i++) {
    const [t1, v1] = frames[i];
    const [t0, v0] = frames[i - 1];
    if (t <= t1) return lerp(v0, v1, smooth(prog(t, t0, t1)));
  }
  return frames.at(-1)![1];
}
/** A small deterministic pseudo-random number in 0…1 for particle i. */
export const noise = (i: number, salt = 0) => {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
