import { GAME_CONFIG } from "@/config/game";

/**
 * Blending player data into popularity (spec §5.5, PLAN.md step 24). Pure: `store.ts` reads the answer counts and
 * writes the result to `game_popularity` every night.
 *
 *   observed = log(1 + n) / log(1 + max n)                         (0 when n = 0)
 *   w        = n / (n + blendConstant)                             (blendConstant = 200)
 *   blended  = w · observed + (1 − w) · prior                      (exactly the prior when n = 0)
 *
 * n is the game's valid answers across every day, mode and category (`answer-log.ts` says which runs count), and
 * max n the most-answered game's count.
 *
 * **Same scale.** The prior (D7) is `norm(log(1 + count))` of IGDB counts: min–max over the catalogue, 0 for a game
 * nobody rated, 1 for the single best known (its 99th percentile is ≈ 0.71). Observed is built exactly the same way
 * from the players' counts: a log, so a game named 10× more often isn't 10× more popular, min–max normalised over
 * the catalogue (the minimum is 0: most games have no answers), so the most-named game sits at 1 like the prior's
 * top. Dividing every count by the total answers (a "share") would change nothing after this normalisation, so
 * `observed_share` stores `observed`, the share on the prior's scale. A percentile cap was tried and dropped: at
 * the 99th percentile every big hit reads 1, which flattens the top of a room where the prior still tells them apart.
 * The log already keeps one outlier from squashing the rest (a game named 10× more than any other lowers the others
 * by about a quarter).
 *
 * **Weight.** A game needs 200 answers before players count as much as IGDB: a handful of answers barely moves it.
 * Tiers come from popularity shares within a room (spec §5.3), so only the order and the gaps between a room's
 * games matter, and both terms reward the same thing.
 *
 * Locked puzzles keep the popularity snapshotted at lock and accepted answers the value stored at approval (D13,
 * D65): blending only changes days locked afterwards.
 */

export interface BlendConfig {
  blendConstant: number;
}

const DEFAULTS: BlendConfig = GAME_CONFIG.popularity;

/** The players' weight for a game with `n` valid answers: 0 without answers, ½ at `blendConstant`, → 1. */
export function blendWeight(n: number, blendConstant = DEFAULTS.blendConstant): number {
  if (!(n > 0)) return 0;
  return n / (n + blendConstant);
}

/** The most-answered game's count (0 when nobody answered): observed popularity's top. */
export function observedMax(counts: Iterable<number>): number {
  let max = 0;
  for (const n of counts) if (n > max) max = n;
  return max;
}

/** Observed popularity on the prior's [0, 1] scale: `log(1 + n) / log(1 + max)`, 0 for no answers. */
export function observedValue(n: number, max: number): number {
  if (!(n > 0) || !(max > 0)) return 0;
  return Math.min(1, Math.log1p(n) / Math.log1p(max));
}

/** `w · observed + (1 − w) · prior`; returns `prior` itself (not a float near it) when `n` is 0. */
export function blendValue(prior: number, observed: number, n: number, blendConstant = DEFAULTS.blendConstant): number {
  const w = blendWeight(n, blendConstant);
  if (w === 0) return prior;
  return w * observed + (1 - w) * prior;
}

export interface PopularityRow {
  gameId: number;
  prior: number;
  observedCount: number;
  observedShare: number;
  blended: number;
}

/**
 * The popularity rows for the answer counts `counts` (game id → n). `rows` are the stored rows that may change: every
 * game with answers, and every game blended before (whose answers may have dropped out, e.g. when the launch date
 * moves). Games without answers go back to their prior. Returns every row's new values (`next`), the rows whose values
 * change, and the top count used.
 */
export function blendRows(
  rows: readonly PopularityRow[],
  counts: ReadonlyMap<number, number>,
  config: BlendConfig = DEFAULTS,
): { max: number; next: PopularityRow[]; changed: PopularityRow[] } {
  const max = observedMax(counts.values());
  const next: PopularityRow[] = [];
  const changed: PopularityRow[] = [];
  // `real` columns hold float4: compare at that precision, or every row would look changed each night.
  const same = (a: number, b: number) => Math.fround(a) === Math.fround(b);
  for (const row of rows) {
    const n = counts.get(row.gameId) ?? 0;
    const observedShare = observedValue(n, max);
    const updated: PopularityRow = {
      gameId: row.gameId,
      prior: row.prior,
      observedCount: n,
      observedShare,
      blended: blendValue(row.prior, observedShare, n, config.blendConstant),
    };
    next.push(updated);
    if (row.observedCount !== n || !same(row.observedShare, updated.observedShare) || !same(row.blended, updated.blended)) {
      changed.push(updated);
    }
  }
  return { max, next, changed };
}
