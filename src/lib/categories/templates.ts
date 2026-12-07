import { GAME_CONFIG, GAME_MODES, modeConfig, type GameMode } from "@/config/game";

import type { Bitset } from "./bitset";
import { buildFacetValues, type FacetValue } from "./facets";
import { CATEGORY_CURATION, type CategoryCuration } from "@/config/category-curation";

import { FACET_KINDS, type FacetKind } from "./membership";
import { composeName, formOf, type CategoryNames, type Form } from "./names";
import { everyPartCuts, poolContext, poolProblems, poolStats, type PoolContext, type PoolStats } from "./rules";
import type { CatalogueSnapshot } from "./snapshot";

/**
 * Category templates (spec §6.1, D9). Normal uses one facet, or a genre or theme with a decade ("Horror
 * games released in the 2000s": the spec counts the decade as part of the template). Hardcore uses the
 * pairs (and one triple) below, or one facet on its own when it's niche (15–150 games). The pool rules
 * decide which values of a template become categories.
 */
export interface Slot {
  kind: FacetKind;
  /** The phrase form the value takes in the name; its natural form when omitted. */
  form?: Form;
}

export interface Template {
  id: string;
  modes: readonly GameMode[];
  slots: readonly Slot[];
}

const BOTH: readonly GameMode[] = GAME_MODES;
const HARDCORE: readonly GameMode[] = ["hardcore"];
const NORMAL: readonly GameMode[] = ["normal"];
/** Facet kinds only Normal uses (D40: "words in the title" were reviewed for Normal only). */
const NORMAL_ONLY_KINDS: ReadonlySet<FacetKind> = new Set(["titleWord"]);

const template = (modes: readonly GameMode[], ...slots: (FacetKind | Slot)[]): Template => {
  const full = slots.map((s) => (typeof s === "string" ? { kind: s } : s));
  return { id: full.map((s) => s.kind).join("+"), modes, slots: full };
};
/** A platform named before the noun ("Nintendo 64 games developed by Rare"). */
const platformBefore: Slot = { kind: "platform", form: "modifier" };

export const TEMPLATES: readonly Template[] = [
  ...FACET_KINDS.map((kind) => template(NORMAL_ONLY_KINDS.has(kind) ? NORMAL : BOTH, kind)),
  template(BOTH, "genre", "decade"),
  template(BOTH, "theme", "decade"),

  template(HARDCORE, "genre", "platform"),
  template(HARDCORE, "genre", "platformGroup"),
  template(HARDCORE, "genre", "platformFamily"),
  template(HARDCORE, "genre", "range"),
  template(HARDCORE, "theme", "genre"),
  template(HARDCORE, "gameMode", "genre"),
  template(HARDCORE, "perspective", "genre"),
  template(HARDCORE, "genre", "developer"),
  template(HARDCORE, "genre", "publisher"),
  template(HARDCORE, "genre", "exclusive"),
  template(HARDCORE, "genre", "regionOnly"),
  template(HARDCORE, "genre", "score"),
  template(HARDCORE, "keyword", "platform"),
  template(HARDCORE, "keyword", "platformGroup"),
  template(HARDCORE, "keyword", "decade"),
  template(HARDCORE, "keyword", "genre"),
  template(HARDCORE, "theme", "platform"),
  template(HARDCORE, "franchise", "platform"),
  template(HARDCORE, "franchise", "platformGroup"),
  template(HARDCORE, "franchise", "decade"),
  template(HARDCORE, "collection", "platform"),
  template(HARDCORE, "collection", "platformGroup"),
  template(HARDCORE, "developer", "decade"),
  template(HARDCORE, platformBefore, "developer"),
  template(HARDCORE, platformBefore, "publisher"),
  template(HARDCORE, "publisher", "decade"),
  template(HARDCORE, "gameMode", "platform"),
  template(HARDCORE, "gameMode", "genre", "range"),
  template(HARDCORE, platformBefore, "engine"),
  template(HARDCORE, "engine", "genre"),
  template(HARDCORE, "genre", "ageRating"),
  template(HARDCORE, platformBefore, "regionOnly"),
  template(HARDCORE, platformBefore, "score"),
  template(HARDCORE, "score", "decade"),
];

export interface Category {
  /** Value keys in slot order joined by "+", e.g. "keyword:jrpg+platform:saturn". */
  key: string;
  mode: GameMode;
  templateId: string;
  values: FacetValue[];
  names: CategoryNames;
  members: Bitset;
  stats: PoolStats;
}

/** Whether two values may share a name (one head at most) and aren't the same value. */
function compatible(values: readonly FacetValue[], slots: readonly Slot[]): boolean {
  if (new Set(values.map((v) => v.key)).size < values.length) return false;
  const heads = values.filter((v, i) => formOf({ phrases: v.phrases, form: slots[i].form }) === "head");
  return heads.length <= 1;
}

/** Every combination of one value per slot (values grouped by kind). */
function* combinations(slots: readonly Slot[], byKind: ReadonlyMap<FacetKind, FacetValue[]>): Generator<FacetValue[]> {
  const lists = slots.map((s) => byKind.get(s.kind) ?? []);
  const pick: FacetValue[] = [];
  function* walk(depth: number): Generator<FacetValue[]> {
    if (depth === lists.length) {
      yield [...pick];
      return;
    }
    for (const value of lists[depth]) {
      pick[depth] = value;
      yield* walk(depth + 1);
    }
  }
  yield* walk(0);
}

/**
 * The members of a combination, or null when it can't pass: too small for the mode, or a part that doesn't
 * cut (`everyPartCuts`). Sizes are checked before any set is built.
 */
function combine(values: readonly FacetValue[], mode: GameMode): Bitset | null {
  const min = modeConfig(mode).pool.minGames;
  if (values.length === 1) return values[0].members;
  if (values.length === 2) {
    const [a, b] = values;
    const n = a.members.andCount(b.members);
    if (n < min || !everyPartCuts(n, [b.size, a.size])) return null;
    return a.members.and(b.members);
  }
  // Three parts: build pairwise sizes lazily.
  const [a, b, c] = values;
  const ab = a.members.and(b.members);
  const abSize = ab.count();
  if (abSize < min) return null;
  const n = ab.andCount(c.members);
  if (n < min) return null;
  if (!everyPartCuts(n, [b.members.andCount(c.members), a.members.andCount(c.members), abSize])) return null;
  return ab.and(c.members);
}

/**
 * The valid categories of one mode, deduplicated by their exact games (earlier templates and values win).
 * Templates and keys the mode's curation leaves out (D39) are skipped before anything else.
 */
export function generateCategories(
  values: readonly FacetValue[],
  mode: GameMode,
  ctx: PoolContext,
  curation: CategoryCuration = CATEGORY_CURATION[mode],
): Category[] {
  const byKind = new Map<FacetKind, FacetValue[]>();
  for (const v of values) byKind.set(v.kind, [...(byKind.get(v.kind) ?? []), v]);
  const excludedTemplates = new Set(curation.excludedTemplates);
  const excludedKeys = new Set(curation.excludedKeys);

  const seen = new Set<string>();
  const out: Category[] = [];
  for (const t of TEMPLATES) {
    if (!t.modes.includes(mode) || excludedTemplates.has(t.id)) continue;
    for (const combo of combinations(t.slots, byKind)) {
      if (!compatible(combo, t.slots)) continue;
      const key = combo.map((v) => v.key).join("+");
      if (excludedKeys.has(key)) continue;
      const members = combine(combo, mode);
      if (!members) continue;
      const stats = poolStats(members, ctx);
      if (poolProblems(mode, stats, combo.length === 1 ? { kind: combo[0].kind, key } : undefined).length) continue;
      const fingerprint = members.fingerprint();
      if (seen.has(fingerprint)) continue;
      seen.add(fingerprint);
      out.push({
        key,
        mode,
        templateId: t.id,
        values: combo,
        names: composeName(combo.map((v, i) => ({ phrases: v.phrases, form: t.slots[i].form }))),
        members,
        stats,
      });
    }
  }
  return out;
}

/** How likely a category is to be picked: the product of its facet kinds' weights (keywords and themes are rare). */
export function categoryWeight(category: Pick<Category, "values">, mode: GameMode): number {
  const weights = GAME_CONFIG.categories.facetWeights[mode];
  return category.values.reduce((w, v) => w * (weights[v.kind] ?? 1), 1);
}

export interface CategoryCatalogue {
  values: FacetValue[];
  ctx: PoolContext;
  categories: Record<GameMode, Category[]>;
}

/** Facet values and both modes' categories for a catalogue snapshot. */
export function buildCategories(snapshot: CatalogueSnapshot, asOf: string): CategoryCatalogue {
  const minGames = Math.min(...GAME_MODES.map((m) => modeConfig(m).pool.minGames));
  const values = buildFacetValues(snapshot, { minGames, asOf });
  const ctx = poolContext(snapshot.games.map((g) => g.popularity));
  const categories = Object.fromEntries(GAME_MODES.map((m) => [m, generateCategories(values, m, ctx)])) as Record<
    GameMode,
    Category[]
  >;
  return { values, ctx, categories };
}
