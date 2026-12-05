// Hand-made categories for the puzzle tests (no database).
import { Bitset } from "@/lib/categories/bitset";
import type { FacetValue } from "@/lib/categories/facets";
import type { FacetKind } from "@/lib/categories/membership";
import type { Category } from "@/lib/categories/templates";

export const CATALOGUE_SIZE = 1000;

/** Catalogue games: id = index × 10, popularity falling with the index. */
export const games = Array.from({ length: CATALOGUE_SIZE }, (_, i) => ({ id: i * 10, popularity: 1 - i / CATALOGUE_SIZE }));

/** A category over games `from`…`to - 1`, built from one facet value per entry of `kinds`. */
export function category(key: string, from: number, to: number, templateId = key.split(":")[0]): Category {
  const members = Bitset.of(CATALOGUE_SIZE, Array.from({ length: to - from }, (_, i) => from + i));
  const values: FacetValue[] = key.split("+").map((part) => {
    const [kind, slug] = part.split(":");
    return { key: part, kind: kind as FacetKind, slug, label: slug, phrases: {}, members, size: members.count() };
  });
  return {
    key,
    mode: "normal",
    templateId,
    values,
    names: { en: `${key} (en)`, "es-CL": `${key} (es)` },
    members,
    stats: { total: to - from, eligible: to - from, topQuartile: 10 },
  };
}
