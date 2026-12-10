import { ADVENTURER_FRAMES, ADVENTURER_PALETTE, SLOT_LETTERS, type FramePose, type Frame, type SlotLetter, type WornSlot } from "./adventurer-frames";
import type { Loadout } from "./boss-fight";
import { TIER_COLORS } from "./colors";
import type { Palette } from "./sprite";

/**
 * Adventurer looks: the characters a player will choose from (PLAN.md step 28, art in `docs/adventurers/`). Every
 * look has the regular adventurer's frame sizes, offsets, hand pixels and slot letters, so gear, anchors and
 * layout are shared and only the pixels and palette change. The other looks' art loads on demand from
 * `look-data.ts` (`useLook`): when the home's arrows first turn to one, or through the dev option.
 */
export interface Look {
  readonly id: string;
  readonly name: string;
  readonly palette: Palette;
  readonly slotLetters: Readonly<Record<WornSlot, Readonly<Record<string, SlotLetter>>>>;
  readonly frames: Readonly<Record<FramePose, Frame>>;
}

export const REGULAR_LOOK: Look = {
  id: "adventurer",
  name: "Aventurero",
  palette: ADVENTURER_PALETTE,
  slotLetters: SLOT_LETTERS,
  frames: ADVENTURER_FRAMES,
};

/** The other looks (ids and names only; the art is in `look-data.ts`). */
export const EXTRA_LOOKS = [
  { id: "rogue", name: "Pícara" },
  { id: "dwarf", name: "Enano" },
  { id: "adventuress", name: "Aventurera" },
  { id: "automaton", name: "Autómata" },
  { id: "monk", name: "Monje" },
  { id: "knight", name: "Escudera" },
  { id: "ranger", name: "Explorador" },
  { id: "pirate", name: "Corsaria" },
  { id: "bard", name: "Juglar" },
] as const;
export type ExtraLookId = (typeof EXTRA_LOOKS)[number]["id"];
export const EXTRA_LOOK_IDS = EXTRA_LOOKS.map((l) => l.id) as readonly ExtraLookId[];
/** Every look, the regular adventurer first: the order the home's arrows (and the lab) cycle them in. */
export type LookId = "adventurer" | ExtraLookId;
export const LOOK_IDS: readonly LookId[] = ["adventurer", ...EXTRA_LOOK_IDS];
export const isLookId = (v: unknown): v is LookId => LOOK_IDS.includes(v as LookId);
/** The look `step` places after (or before) `id`, wrapping around. */
export const stepLook = (id: LookId, step: 1 | -1): LookId => LOOK_IDS[(LOOK_IDS.indexOf(id) + step + LOOK_IDS.length) % LOOK_IDS.length];

/** A look's colours with a loadout worn: each slot letter at its tier colour, or its empty-slot default. */
export function lookPalette(look: Look, loadout: Partial<Loadout> = {}): Palette {
  const p: Record<string, string> = { ...look.palette };
  for (const [slot, letters] of Object.entries(look.slotLetters) as [WornSlot, Record<string, SlotLetter>][]) {
    const tier = loadout[slot];
    for (const [letter, { default: from, tier: shade }] of Object.entries(letters)) p[letter] = tier ? TIER_COLORS[tier][shade] : look.palette[from];
  }
  return p;
}
