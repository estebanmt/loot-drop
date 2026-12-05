import type { GameMode } from "@/config/game";

import { loadSnapshot, todayUtc } from "./load";
import type { CatalogueSnapshot } from "./snapshot";
import { buildCategories, type CategoryCatalogue } from "./templates";

// Shared by the dev-only /dev/categories page and `npm run categories:preview`.

/** The spec's example categories (§6.1) and the mode each is meant for. */
export const SPEC_EXAMPLES: { mode: GameMode; key: string; en: string }[] = [
  { mode: "normal", key: "platform:n64", en: "Nintendo 64 games" },
  { mode: "normal", key: "developer:fromsoftware", en: "Games developed by FromSoftware" },
  { mode: "normal", key: "theme:horror+decade:2000", en: "Horror games released in the 2000s" },
  { mode: "normal", key: "engine:unreal-engine-3", en: "Games made with Unreal Engine 3" },
  { mode: "hardcore", key: "keyword:jrpg+platform:saturn", en: "JRPGs released on the Sega Saturn" },
  { mode: "hardcore", key: "developer:treasure", en: "Games developed by Treasure" },
  { mode: "hardcore", key: "gameMode:co-operative+genre:shooter+range:2005-2009", en: "Co-op shooters released 2005–2009" },
  { mode: "hardcore", key: "franchise:castlevania+platformGroup:handheld", en: "Castlevania games released on handhelds" },
];

export interface SpecExampleCheck {
  example: (typeof SPEC_EXAMPLES)[number];
  /** Where the category is valid: its own mode, the other one, or nowhere. */
  validIn: GameMode | null;
  /** Pool sizes of the combination, valid or not (null when a facet value doesn't exist). */
  total: number | null;
  eligible: number | null;
  topQuartile: number | null;
}

export function checkSpecExamples({ values, ctx, categories }: CategoryCatalogue): SpecExampleCheck[] {
  return SPEC_EXAMPLES.map((example) => {
    const modes: GameMode[] = example.mode === "normal" ? ["normal", "hardcore"] : ["hardcore", "normal"];
    const validIn = modes.find((m) => categories[m].some((c) => c.key === example.key)) ?? null;
    const parts = example.key.split("+").map((k) => values.find((v) => v.key === k));
    if (parts.some((p) => !p)) return { example, validIn, total: null, eligible: null, topQuartile: null };
    let members = parts[0]!.members;
    for (const p of parts.slice(1)) members = members.and(p!.members);
    return {
      example,
      validIn,
      total: members.count(),
      eligible: members.andCount(ctx.normalPool),
      topQuartile: members.andCount(ctx.topQuartile),
    };
  });
}

/** The catalogue and its categories, cached for 10 minutes so the dev page answers quickly after the first load. */
const CACHE_MS = 10 * 60_000;
const globalCache = globalThis as unknown as {
  lootDropCategories?: { asOf: string; at: number; snapshot: CatalogueSnapshot; catalogue: CategoryCatalogue };
};

export async function cachedCategories(asOf = todayUtc()) {
  const cached = globalCache.lootDropCategories;
  if (cached && cached.asOf === asOf && Date.now() - cached.at < CACHE_MS) return cached;
  const snapshot = await loadSnapshot(asOf);
  const entry = { asOf, at: Date.now(), snapshot, catalogue: buildCategories(snapshot, asOf) };
  globalCache.lootDropCategories = entry;
  return entry;
}
