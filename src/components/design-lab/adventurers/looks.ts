import {
  ADVENTURER_FRAMES,
  ADVENTURER_PALETTE,
  SLOT_LETTERS,
  type FramePose,
  type SlotLetter,
} from "@/components/scene/adventurer-frames";
import { TIER_COLORS } from "@/components/scene/colors";
import type { Palette } from "@/components/scene/sprite";
import type { Slot } from "@/lib/items/names";
import type { Tier } from "@/lib/rarity/tiers";

import adventuress from "../../../../docs/adventurers/adventuress.json";
import automaton from "../../../../docs/adventurers/automaton.json";
import bard from "../../../../docs/adventurers/bard.json";
import dwarf from "../../../../docs/adventurers/dwarf.json";
import knight from "../../../../docs/adventurers/knight.json";
import monk from "../../../../docs/adventurers/monk.json";
import pirate from "../../../../docs/adventurers/pirate.json";
import ranger from "../../../../docs/adventurers/ranger.json";
import rogue from "../../../../docs/adventurers/rogue.json";

/**
 * The adventurer looks drawn for the character picker (docs/ADVENTURER_LOOKS_BRIEF.md), read straight from
 * `docs/adventurers/<id>.json` so the lab always shows the art as it is now. Lab only: the game doesn't use them yet.
 */

export interface LookFrame {
  readonly dx: number;
  readonly dy: number;
  readonly rows: readonly string[];
}

export interface Look {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly palette: Palette;
  readonly slotLetters: Readonly<Record<string, Readonly<Record<string, SlotLetter>>>>;
  readonly frames: Readonly<Record<FramePose, LookFrame>>;
}

export type LabLoadout = Readonly<Record<Slot, Tier | null>>;

const CURRENT: Look = {
  id: "adventurer",
  name: "Aventurero (actual)",
  description: "The adventurer in the game today",
  palette: ADVENTURER_PALETTE,
  slotLetters: SLOT_LETTERS,
  frames: ADVENTURER_FRAMES,
};

export const LOOKS: readonly Look[] = [
  CURRENT,
  ...([rogue, dwarf, adventuress, automaton, monk, knight, ranger, pirate, bard] as unknown as Look[]),
];

/** A look's colours for a loadout: each slot letter at its tier colour, or its empty-slot default. */
export function lookPalette(look: Look, loadout: LabLoadout): Palette {
  const p: Record<string, string> = { ...look.palette };
  for (const [slot, letters] of Object.entries(look.slotLetters)) {
    const tier = loadout[slot as Slot];
    for (const [letter, { default: from, tier: shade }] of Object.entries(letters)) {
      p[letter] = tier ? TIER_COLORS[tier][shade] : look.palette[from];
    }
  }
  return p;
}
