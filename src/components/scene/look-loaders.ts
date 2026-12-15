import type { ExtraLookId } from "@/lib/character/looks";

import type { Look } from "./looks";

/**
 * One on-demand chunk per look (PLAN.md step 28): a returning player downloads only the character they chose, and
 * the roster loads the rest when it opens. Each JSON in `docs/adventurers/` is the source of truth, checked by
 * `scripts/adventurer-art/validate.ts`. A new character needs its line here (the type makes it a compile error until
 * it has one).
 */
type Json = { default: unknown };
const look = (m: Json) => m.default as Look;

export const LOOK_LOADERS: Record<ExtraLookId, () => Promise<Look>> = {
  rogue: () => import("../../../docs/adventurers/rogue.json").then(look),
  dwarf: () => import("../../../docs/adventurers/dwarf.json").then(look),
  adventuress: () => import("../../../docs/adventurers/adventuress.json").then(look),
  automaton: () => import("../../../docs/adventurers/automaton.json").then(look),
  monk: () => import("../../../docs/adventurers/monk.json").then(look),
  knight: () => import("../../../docs/adventurers/knight.json").then(look),
  ranger: () => import("../../../docs/adventurers/ranger.json").then(look),
  pirate: () => import("../../../docs/adventurers/pirate.json").then(look),
  bard: () => import("../../../docs/adventurers/bard.json").then(look),
};
