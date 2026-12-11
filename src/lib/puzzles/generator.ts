import { GAME_CONFIG, modeConfig, type GameMode } from "@/config/game";
import { seededRandom } from "@/lib/categories/sample";
import { categoryWeight, type Category } from "@/lib/categories/templates";

import { fitsRun, overlapsTooMuch, subjectOf } from "./sample";

/**
 * The puzzle generator (PLAN.md step 22, spec §6.4): candidate puzzles for one day and mode. Each candidate is a
 * run of 7 categories drawn at random (seeded by date, mode and attempt, so a rerun gives the same result) that
 * keeps the run rules (D31, `fitsRun`), the variety limits and the cooldown against nearby days. The runs are
 * ranked by a quality score and the best ones that differ enough are kept. Rooms keep the order they were drawn
 * in: there is no difficulty arc (D51).
 *
 * Everything here works on categories already built by the category engine, which applies the pool rules
 * (§6.2, D9) and Normal's curation (D39, D40): every category it gives is allowed.
 */

const GEN = GAME_CONFIG.generator;
const DAY_MS = 86_400_000;

// ─── Facets of a category key ────────────────────────────────────────────────

const GROUP_OF = new Map(Object.entries(GEN.facetGroups).flatMap(([group, kinds]) => kinds.map((k) => [k, group] as const)));
const GROUP_COUNT = Object.keys(GEN.facetGroups).length;

/** The group a facet kind belongs to ("platform", "company", "series", "genre", "time", "other"). */
export const facetGroup = (kind: string) => GROUP_OF.get(kind) ?? "other";

/** A category key's facet values: "genre:rpg+platform:saturn" → ["genre:rpg", "platform:saturn"]. */
export const valueKeysOf = (categoryKey: string) => categoryKey.split("+");
const kindOfValue = (valueKey: string) => valueKey.slice(0, valueKey.indexOf(":"));
export const kindsOf = (categoryKey: string) => new Set(valueKeysOf(categoryKey).map(kindOfValue));
export const groupsOf = (categoryKey: string) => new Set([...kindsOf(categoryKey)].map(facetGroup));

// ─── Variety within a run ────────────────────────────────────────────────────

/**
 * Whether `candidate` can join `picks` without passing the mode's variety limits: at most `maxRoomsPerGroup`
 * rooms touching one facet group ("Juegos lanzados entre 1990 y 1994", "Juegos de 2025" and "Juegos de pelea
 * lanzados en los 2000" all touch "time") and `maxRoomsPerKind` rooms touching one facet kind. `fitsRun` (D31)
 * already refuses a repeated template, facet value or name.
 */
export function fitsVariety(candidate: Pick<Category, "key">, picks: readonly Pick<Category, "key">[], mode: GameMode): boolean {
  const pickedGroups = picks.map((p) => groupsOf(p.key));
  const pickedKinds = picks.map((p) => kindsOf(p.key));
  const under = (sets: Set<string>[], value: string, max: number) => sets.filter((s) => s.has(value)).length < max;
  return (
    [...groupsOf(candidate.key)].every((g) => under(pickedGroups, g, GEN.maxRoomsPerGroup[mode])) &&
    [...kindsOf(candidate.key)].every((k) => under(pickedKinds, k, GEN.maxRoomsPerKind[mode]))
  );
}

// ─── Cooldown across days ────────────────────────────────────────────────────

/** Another day's puzzle of the same mode, as the cooldown sees it. */
export interface NeighbourPuzzle {
  date: string;
  categoryKeys: readonly string[];
}

export interface Cooldown {
  /** Categories used within `categoryDays` days of the date, by `subjectKeyOf`. */
  categories: Set<string>;
  /** Subjects of the facet values used within `valueDays` days (years, decades and ranges excepted). */
  values: Set<string>;
  /** Category keys used within `overlapDays` days: no category may share too many games with them. */
  overlapping: Set<string>;
  /** Facet kinds used within their `kindDays`. */
  kinds: Set<string>;
}

/** A category key with each value replaced by its subject: "Sonic the Hedgehog" as a franchise and as a collection cool down together. */
export const subjectKeyOf = (categoryKey: string) => valueKeysOf(categoryKey).map(subjectOf).join("+");

export const daysBetween = (a: string, b: string) =>
  Math.round(Math.abs(Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / DAY_MS);

/** What `date`'s candidates may not use, from the neighbouring days' puzzles (the date's own puzzles don't count). */
export function cooldownFor(date: string, mode: GameMode, neighbours: readonly NeighbourPuzzle[]): Cooldown {
  const { categoryDays, valueDays, overlapDays, valueExemptKinds, kindDays } = GEN.cooldown;
  const exempt = new Set(valueExemptKinds);
  const cooldown: Cooldown = { categories: new Set(), values: new Set(), overlapping: new Set(), kinds: new Set() };
  for (const n of neighbours) {
    const days = daysBetween(date, n.date);
    if (days === 0) continue;
    for (const key of n.categoryKeys) {
      if (days <= categoryDays[mode]) cooldown.categories.add(subjectKeyOf(key));
      if (days <= overlapDays[mode]) cooldown.overlapping.add(key);
      for (const kind of kindsOf(key)) if (days <= (kindDays[mode][kind] ?? 0)) cooldown.kinds.add(kind);
      if (days > valueDays[mode]) continue;
      for (const value of valueKeysOf(key)) if (!exempt.has(kindOfValue(value))) cooldown.values.add(subjectOf(value));
    }
  }
  return cooldown;
}

/**
 * Whether the cooldown refuses `category`. `overlapping` are the categories behind `cooldown.overlapping` that the
 * engine still builds (a stored key it no longer builds can't be compared, and is only refused as a key).
 */
export function isCoolingDown(
  category: Pick<Category, "key" | "members" | "stats">,
  cooldown: Cooldown,
  overlapping: readonly Pick<Category, "members" | "stats">[] = [],
): boolean {
  return (
    cooldown.categories.has(subjectKeyOf(category.key)) ||
    valueKeysOf(category.key).some((v) => cooldown.values.has(subjectOf(v)) || cooldown.kinds.has(kindOfValue(v))) ||
    overlapping.some((o) => overlapsTooMuch(o, category))
  );
}

// ─── Quality score ───────────────────────────────────────────────────────────

/** What the score reads of a room: its category key and pool sizes (a stored room has them too). */
export interface ScoredRoom {
  categoryKey: string;
  totalGames: number;
  eligibleGames: number;
  topQuartileGames: number;
}

export interface ScoreBreakdown {
  /** 0–100, the weighted mean of the parts. */
  score: number;
  /** Each 0–1. */
  familiarity: number;
  coverage: number;
  variety: number;
  poolFit: number;
}

export const scoredRoom = (c: Pick<Category, "key" | "stats">): ScoredRoom => ({
  categoryKey: c.key,
  totalGames: c.stats.total,
  eligibleGames: c.stats.eligible,
  topQuartileGames: c.stats.topQuartile,
});

const mean = (values: readonly number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0);

/** Well-known answers, full at the mode's target (Normal: top-quartile games; Hardcore: floor-eligible ones). */
export function familiarityOf(room: ScoredRoom, mode: GameMode): number {
  const known = mode === "normal" ? room.topQuartileGames : room.eligibleGames;
  return Math.min(1, known / GEN.score.familiarTarget[mode]);
}

/** How complete the facets' data is: the product of the parts' `kindCoverage`. */
export function coverageOf(room: ScoredRoom): number {
  return valueKeysOf(room.categoryKey).reduce((c, v) => c * (GEN.score.kindCoverage[kindOfValue(v)] ?? 1), 1);
}

/**
 * Closeness of the pool size (Normal: floor-eligible games, Hardcore: all) to the middle of the mode's range,
 * on a log scale: 1 at the geometric middle of [min, max], `poolFitAtEdge` at either end and beyond (Normal's
 * uncapped categories, D39–D40, hold more than the maximum).
 */
export function poolFitOf(room: ScoredRoom, mode: GameMode): number {
  const { pool } = modeConfig(mode);
  const parts = valueKeysOf(room.categoryKey);
  const min = (parts.length === 1 ? pool.minGamesByKind[kindOfValue(parts[0])] : undefined) ?? pool.minGames;
  const max = pool.maxGames;
  const size = Math.max(1, mode === "normal" ? room.eligibleGames : room.totalGames);
  const middle = Math.sqrt(min * max);
  const distance = Math.min(1, Math.abs(Math.log(size / middle)) / Math.log(max / middle));
  return 1 - (1 - GEN.score.poolFitAtEdge) * distance;
}

/** Facet groups the run touches, full at `varietyGroups` (or at the number of rooms, if fewer). */
export function varietyOf(rooms: readonly ScoredRoom[]): number {
  if (!rooms.length) return 0;
  const groups = new Set(rooms.flatMap((r) => [...groupsOf(r.categoryKey)]));
  return Math.min(1, groups.size / Math.min(GEN.score.varietyGroups, GROUP_COUNT, rooms.length));
}

export function scoreRun(rooms: readonly ScoredRoom[], mode: GameMode): ScoreBreakdown {
  const familiar = rooms.map((r) => familiarityOf(r, mode));
  const worst = GEN.score.worstRoomWeight;
  const parts = {
    familiarity: rooms.length ? (1 - worst) * mean(familiar) + worst * Math.min(...familiar) : 0,
    coverage: mean(rooms.map(coverageOf)),
    variety: varietyOf(rooms),
    poolFit: mean(rooms.map((r) => poolFitOf(r, mode))),
  };
  const w = GEN.score.weights;
  const total = w.familiarity + w.coverage + w.variety + w.poolFit;
  const score =
    (100 * (w.familiarity * parts.familiarity + w.coverage * parts.coverage + w.variety * parts.variety + w.poolFit * parts.poolFit)) /
    total;
  return { score, ...parts };
}

// ─── Drawing runs ────────────────────────────────────────────────────────────

/** A seed from the date, the mode and the attempt (FNV-1a), so each attempt of each day is reproducible. */
export function generatorSeed(date: string, mode: GameMode, attempt: number): number {
  let hash = 0x811c9dc5;
  for (const ch of `${date}|${mode}|${attempt}`) hash = Math.imul(hash ^ ch.charCodeAt(0), 0x01000193);
  return hash >>> 0;
}

export interface TemplatePool {
  templateId: string;
  weight: number;
  categories: readonly Category[];
}

/**
 * The categories grouped by template, in the engine's order, each template weighted by its facet weights
 * (keyword and theme templates are rare, spec §6.2) × its number of categories ^ `templateSizeExponent`.
 */
export function templatePools(categories: readonly Category[], mode: GameMode): TemplatePool[] {
  const byTemplate = new Map<string, Category[]>();
  for (const c of categories) {
    const list = byTemplate.get(c.templateId);
    if (list) list.push(c);
    else byTemplate.set(c.templateId, [c]);
  }
  const exponent = GEN.templateSizeExponent[mode];
  return [...byTemplate].map(([templateId, list]) => ({
    templateId,
    weight: categoryWeight(list[0], mode) * list.length ** exponent,
    categories: list,
  }));
}

/**
 * One run: draw a template (weighted), then one of its categories (uniformly), and keep it if the run rules and
 * the variety limits allow. Once a template is used, and once a template could only break the variety limits,
 * it isn't drawn again (every category of a template has the same facet kinds). Null if the categories run out.
 */
function drawRun(pools: readonly TemplatePool[], mode: GameMode, seed: number): Category[] | null {
  const random = seededRandom(seed);
  let live = pools.map((p) => ({ ...p, left: [...p.categories] }));
  const picks: Category[] = [];
  while (picks.length < GAME_CONFIG.rooms && live.length) {
    const total = live.reduce((sum, p) => sum + p.weight, 0);
    let r = random() * total;
    let t = 0;
    while (t < live.length - 1 && (r -= live[t].weight) >= 0) t++;
    const pool = live[t];
    const i = Math.floor(random() * pool.left.length);
    const category = pool.left[i];
    pool.left[i] = pool.left[pool.left.length - 1];
    pool.left.pop();
    if (fitsRun(category, picks) && fitsVariety(category, picks, mode)) {
      picks.push(category);
      live = live.filter((p) => p !== pool && fitsVariety(p.left[0] ?? p.categories[0], picks, mode));
    }
    live = live.filter((p) => p.left.length > 0);
  }
  return picks.length === GAME_CONFIG.rooms ? picks : null;
}

export interface GeneratedCandidate {
  /** In room order: room 1 first. */
  categories: Category[];
  breakdown: ScoreBreakdown;
  /** The attempt that built it (its seed is `generatorSeed(date, mode, attempt)`). */
  attempt: number;
}

export interface GenerationResult {
  /** Best first, at most `candidatesPerDay`. */
  candidates: GeneratedCandidate[];
  /** Categories left once the cooldown is applied, of all the mode's. */
  available: number;
  total: number;
  /** Attempts that ran out of categories before filling 7 rooms. */
  failedAttempts: number;
}

export interface GenerationOptions {
  attempts?: number;
  candidates?: number;
}

/**
 * Candidates for one day and mode, best first: `attemptsPerDay` runs drawn from the categories the cooldown
 * leaves, ranked by score (ties: the earlier attempt), keeping those that share at most `maxSharedCategories`
 * categories with every better one.
 */
export function generateCandidates(
  categories: readonly Category[],
  mode: GameMode,
  date: string,
  neighbours: readonly NeighbourPuzzle[],
  { attempts = GEN.attemptsPerDay, candidates: wanted = GEN.candidatesPerDay }: GenerationOptions = {},
): GenerationResult {
  const cooldown = cooldownFor(date, mode, neighbours);
  const mine = categories.filter((c) => c.mode === mode);
  const overlapping = mine.filter((c) => cooldown.overlapping.has(c.key));
  const available = mine.filter((c) => !isCoolingDown(c, cooldown, overlapping));
  const pools = templatePools(available, mode);

  const runs: GeneratedCandidate[] = [];
  let failedAttempts = 0;
  for (let attempt = 0; attempt < attempts; attempt++) {
    const picks = drawRun(pools, mode, generatorSeed(date, mode, attempt));
    if (!picks) failedAttempts++;
    else runs.push({ categories: picks, breakdown: scoreRun(picks.map(scoredRoom), mode), attempt });
  }
  runs.sort((a, b) => b.breakdown.score - a.breakdown.score || a.attempt - b.attempt);

  const kept: GeneratedCandidate[] = [];
  for (const run of runs) {
    if (kept.length >= wanted) break;
    const keys = new Set(run.categories.map((c) => c.key));
    const tooClose = kept.some((k) => k.categories.filter((c) => keys.has(c.key)).length > GEN.maxSharedCategories);
    if (!tooClose) kept.push(run);
  }
  return { candidates: kept, available: available.length, total: mine.length, failedAttempts };
}
