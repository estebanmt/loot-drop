import { SAME_SUBJECT_VALUES } from "@/config/category-curation";
import { GAME_CONFIG, type GameMode } from "@/config/game";
import { sampleCategories } from "@/lib/categories/sample";
import type { Category } from "@/lib/categories/templates";

/**
 * Categories the sample puzzle tries first (PLAN.md step 7), mostly the spec's examples. Any that isn't
 * valid on the date (2000-01-01 has no Unreal Engine 3 games) is replaced by a sampled one.
 */
export const SAMPLE_ROOMS: Record<GameMode, string[]> = {
  normal: [
    "platform:n64",
    "developer:capcom",
    "theme:horror+decade:2000",
    "engine:unreal-engine-3",
    "franchise:final-fantasy",
    "launchTitle:wii",
    "publisher:devolver-digital",
  ],
  hardcore: [
    "franchise:castlevania+platformGroup:handheld",
    "gameMode:co-operative+genre:shooter+range:2005-2009",
    "developer:treasure",
    "genre:fighting+platform:saturn",
    "theme:horror+platform:ps1",
    "keyword:metroidvania+decade:2010",
    "developer:rare+decade:1990",
  ],
};

/** A number from a date, so each date's sample is reproducible. */
export const dateSeed = (date: string) => Number(date.replaceAll("-", ""));

const SUBJECT_OF = new Map(SAME_SUBJECT_VALUES.flatMap((group) => group.map((key) => [key, `subject:${group[0]}`] as const)));

/**
 * The subject a facet value asks about: a listed group (`SAME_SUBJECT_VALUES`), the series for a franchise or a
 * collection ("franchise:castlevania" and "collection:castlevania" are both "series:castlevania"), else the value.
 */
export function subjectOf(valueKey: string): string {
  const listed = SUBJECT_OF.get(valueKey);
  if (listed) return listed;
  const [kind, slug] = [valueKey.slice(0, valueKey.indexOf(":")), valueKey.slice(valueKey.indexOf(":") + 1)];
  return kind === "franchise" || kind === "collection" ? `series:${slug}` : valueKey;
}

/** Whether two categories share more than `maxRoomOverlap` of the smaller one's games ("Final Fantasy" twice). */
export function overlapsTooMuch(a: Pick<Category, "members" | "stats">, b: Pick<Category, "members" | "stats">): boolean {
  return a.members.andCount(b.members) > GAME_CONFIG.puzzles.maxRoomOverlap * Math.min(a.stats.total, b.stats.total);
}

/**
 * Whether `candidate` can join a run that already has `picks`: no template or facet value twice ("Nintendo
 * 64" in two rooms; values of one subject count as one, `subjectOf`), no repeated name, and no two rooms sharing
 * more than `maxRoomOverlap` of the smaller one's games.
 */
export function fitsRun(candidate: Category, picks: readonly Category[]): boolean {
  if (picks.length >= GAME_CONFIG.rooms) return false;
  const subjects = new Set(candidate.values.map((v) => subjectOf(v.key)));
  return picks.every(
    (p) =>
      p.templateId !== candidate.templateId &&
      !p.values.some((v) => subjects.has(subjectOf(v.key))) &&
      p.names.en !== candidate.names.en &&
      p.names["es-CL"] !== candidate.names["es-CL"] &&
      !overlapsTooMuch(p, candidate),
  );
}

/** The sample puzzle's categories: the preferred ones that are valid, then sampled ones (weighted, seeded by date). */
export function pickSampleRooms(
  categories: readonly Category[],
  mode: GameMode,
  seed: number,
  preferred: readonly string[] = SAMPLE_ROOMS[mode],
): Category[] {
  const picks: Category[] = [];
  const tryAdd = (c: Category) => {
    if (fitsRun(c, picks)) picks.push(c);
  };
  const byKey = new Map(categories.map((c) => [c.key, c]));
  for (const key of preferred) {
    const c = byKey.get(key);
    if (c) tryAdd(c);
  }
  for (const c of sampleCategories(categories, mode, categories.length, seed)) tryAdd(c);
  return picks;
}
