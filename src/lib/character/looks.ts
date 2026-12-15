/**
 * The characters a player can choose from (PLAN.md step 28): ids only, no art, so the server, the API and the
 * browser storage can share them. The art is in `docs/adventurers/<id>.json` (`src/components/scene/look-loaders.ts`),
 * the names and lines in `src/i18n` (`characters.<id>`).
 *
 * Adding a character: its art JSON, its id here (at the end, so the arrows' order stays), its art name in
 * `src/components/scene/looks.ts`, its loader in `look-loaders.ts` and `look-data.ts`, and its words in both
 * dictionaries. The types make each of those a compile error until it's there. No migration: `runs.look` is plain text.
 */

export const DEFAULT_LOOK = "adventurer";

/** Every character, the regular adventurer first: the order the home's arrows and the roster show them in. */
export const LOOK_IDS = [DEFAULT_LOOK, "rogue", "dwarf", "adventuress", "automaton", "monk", "knight", "ranger", "pirate", "bard"] as const;
export type LookId = (typeof LOOK_IDS)[number];
export type ExtraLookId = Exclude<LookId, typeof DEFAULT_LOOK>;
export const EXTRA_LOOK_IDS = LOOK_IDS.filter((id): id is ExtraLookId => id !== DEFAULT_LOOK);

export const isLookId = (v: unknown): v is LookId => typeof v === "string" && (LOOK_IDS as readonly string[]).includes(v);

/** A stored or received id as a character: anything unknown (missing, malformed, from newer code) is the regular adventurer. */
export const toLookId = (v: unknown): LookId => (isLookId(v) ? v : DEFAULT_LOOK);

/** The character `step` places after (or before) `id`, wrapping around. */
export const stepLook = (id: LookId, step: 1 | -1): LookId => LOOK_IDS[(LOOK_IDS.indexOf(id) + step + LOOK_IDS.length) % LOOK_IDS.length];
