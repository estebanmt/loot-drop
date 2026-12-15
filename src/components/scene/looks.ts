import { EXTRA_LOOK_IDS, isLookId, LOOK_IDS, stepLook, type ExtraLookId, type LookId } from "@/lib/character/looks";

import { ADVENTURER_FRAMES, ADVENTURER_PALETTE, SLOT_LETTERS, type FramePose, type Frame, type SlotLetter, type WornSlot } from "./adventurer-frames";
import type { Loadout } from "./boss-fight";
import { TIER_COLORS } from "./colors";
import type { Palette } from "./sprite";

/**
 * Adventurer looks: the characters a player will choose from (PLAN.md step 28, art in `docs/adventurers/`). Every
 * look has the regular adventurer's frame sizes, offsets, hand pixels and slot letters, so gear, anchors and
 * layout are shared and only the pixels and palette change. The other looks' art loads on demand, one look at a
 * time (`look-loaders.ts`, `useLook`). The ids live in `src/lib/character/looks.ts`.
 */
export interface Look {
  readonly id: string;
  /** The art's own name (Spanish); players see `characters.<id>.name` from `src/i18n`. */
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

/** The art's own name for each of the other looks (as in its JSON; the names players see are in `src/i18n`). */
const ART_NAMES: Record<ExtraLookId, string> = {
  rogue: "Pícara",
  dwarf: "Enano",
  adventuress: "Aventurera",
  automaton: "Autómata",
  monk: "Monje",
  knight: "Escudera",
  ranger: "Explorador",
  pirate: "Corsaria",
  bard: "Juglar",
};
/** The other looks (ids and art names only; the art is in `look-loaders.ts`), in `LOOK_IDS` order. */
export const EXTRA_LOOKS = EXTRA_LOOK_IDS.map((id) => ({ id, name: ART_NAMES[id] }));
export { EXTRA_LOOK_IDS, isLookId, LOOK_IDS, stepLook, type ExtraLookId, type LookId };

/** A look's colours with a loadout worn: each slot letter at its tier colour, or its empty-slot default. */
export function lookPalette(look: Look, loadout: Partial<Loadout> = {}): Palette {
  const p: Record<string, string> = { ...look.palette };
  for (const [slot, letters] of Object.entries(look.slotLetters) as [WornSlot, Record<string, SlotLetter>][]) {
    const tier = loadout[slot];
    for (const [letter, { default: from, tier: shade }] of Object.entries(letters)) p[letter] = tier ? TIER_COLORS[tier][shade] : look.palette[from];
  }
  return p;
}
