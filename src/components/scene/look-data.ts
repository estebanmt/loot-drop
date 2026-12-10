import adventuress from "../../../docs/adventurers/adventuress.json";
import automaton from "../../../docs/adventurers/automaton.json";
import bard from "../../../docs/adventurers/bard.json";
import dwarf from "../../../docs/adventurers/dwarf.json";
import knight from "../../../docs/adventurers/knight.json";
import monk from "../../../docs/adventurers/monk.json";
import pirate from "../../../docs/adventurers/pirate.json";
import ranger from "../../../docs/adventurers/ranger.json";
import rogue from "../../../docs/adventurers/rogue.json";

import type { ExtraLookId, Look } from "./looks";

/**
 * The other looks' art, read from `docs/adventurers/<id>.json` (the source of truth, checked by
 * `scripts/adventurer-art/validate.ts`). Imported on demand only (`useDevLook`), so it stays out of the game's bundle.
 */
export const LOOK_DATA = { rogue, dwarf, adventuress, automaton, monk, knight, ranger, pirate, bard } as unknown as Record<ExtraLookId, Look>;
