import { GAME_CONFIG } from "@/config/game";
import { revealTimeline, type ChestPlay, type RevealTimeline } from "@/components/scene/sequence";
import { extraHoldMs } from "@/components/scene/transition";
import type { Tier } from "@/lib/rarity/tiers";

/**
 * The chest lab's four animation sets (PLAN.md step 14). Each plays Common → Legendary with an effect that grows
 * with the tier, the item flying to its inventory slot, and the two failure variants.
 */

export const SET_IDS = ["pop", "pillar", "burst", "rays", "raysPlus"] as const;
export type SetId = (typeof SET_IDS)[number];

export const FAILURES = ["locked", "dust"] as const;
export type Failure = (typeof FAILURES)[number];

export type Play = { kind: "tier"; tier: Tier } | { kind: "fail"; failure: Failure };

export const SETS: Record<SetId, { letter: string; name: string; summary: string; grows: string }> = {
  pop: {
    letter: "A",
    name: "Pop and glow",
    summary: "The chest hops, the lid flies open and the item pops out with a bounce, glowing. The room fills with the tier's light.",
    grows: "Glow and room light grow with the tier; Legendary adds a white flash and twinkles.",
  },
  pillar: {
    letter: "B",
    name: "Light pillar",
    summary: "A beam of light rises out of the chest and the item floats up inside it.",
    grows: "The beam gets wider and taller with the tier; Epic and Legendary pulse, Legendary reaches the ceiling with a flash.",
  },
  burst: {
    letter: "C",
    name: "Burst",
    summary: "The lid bursts open, sparks fly out and the item spins as it rises.",
    grows: "More sparks, flying further; Epic and Legendary throw gold coins, Legendary adds a shockwave and shakes the room.",
  },
  rays: {
    letter: "D",
    name: "Rays",
    summary: "Classic loot reveal: rays of light turn behind the item as it pops out.",
    grows: "From a puff of dust (Common) to more and longer rays; Legendary fills the room with rays and flashes.",
  },
  raysPlus: {
    letter: "E",
    name: "Rays, spin and sparks",
    summary: "D's rays, with Burst's spin on the item from Rare up and Burst's sparks for Epic and Legendary.",
    grows: "Common and Uncommon are exactly D. Rare adds the spin; Epic and Legendary add the sparks (24, then 36).",
  },
};

/** Set E: D's rays with Burst's spin (Rare and up) and sparks (Epic and up). */
export const spins = (set: SetId, level: number) => set === "burst" || (set === "raysPlus" && level >= 2);
export const throwsCoins = (set: SetId, level: number) => set === "burst" && level >= 3;
export const throwsSparks = (set: SetId, level: number) => set === "burst" || (set === "raysPlus" && level >= 3);

/** 0 (Common) … 4 (Legendary): how big each effect is. */
export const LEVEL: Record<Tier, number> = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4 };

export type Timeline = RevealTimeline;

export const chestPlayOf = (play: Play): ChestPlay =>
  play.kind === "tier" ? { kind: "loot", tier: play.tier } : play.failure === "locked" ? { kind: "locked" } : { kind: "dust" };

/**
 * Times in ms from the moment the adventurer reaches the chest, inside the room-to-room budget (D37): opening
 * and holding take `chestOpenMs + revealHoldMs` (plus the tier's extra hold when `extraTime`), the flight to the
 * slot overlaps the walk out. Failures hold for `missHoldMs`. The game uses the same timeline
 * (`src/components/scene/sequence.ts`).
 */
export function timeline(play: Play, extraTime: boolean, reduced = false): Timeline {
  const t = GAME_CONFIG.transitions;
  const hold = play.kind === "fail" ? t.missHoldMs : t.revealHoldMs + (extraTime ? extraHoldMs(play.tier) : 0);
  return revealTimeline(chestPlayOf(play), [{ phase: "chestOpen", ms: t.chestOpenMs }, { phase: play.kind === "fail" ? "miss" : "reveal", ms: hold }], reduced);
}

/** Sample games per slot for the item label. */
export const SAMPLE_GAMES = ["Shadow of the Colossus", "Ico", "Fatal Frame II", "Okami", "Sekiro", "Celeste", "Hollow Knight"] as const;
