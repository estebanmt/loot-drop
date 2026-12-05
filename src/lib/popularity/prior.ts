import { GAME_CONFIG } from "@/config/game";

/** What the prior reads from a catalogue game. */
export interface PriorInput {
  id: number;
  /** IGDB popularity "Played" (summed over folded versions, D21); null when IGDB has none. */
  played: number | null;
  /** IGDB ratings, summed over folded versions (D21). */
  totalRatingCount: number;
}

export interface PriorWeights {
  playedWeight: number;
  ratingWeight: number;
  playedScale: number;
}

/**
 * The popularity prior (D7, spec §5.2), before any player data:
 *
 *   prior = playedWeight · norm(log(1 + Played · playedScale)) + ratingWeight · norm(log(1 + ratings))
 *
 * with weights 0.6 / 0.4 and playedScale 1e6 (`GAME_CONFIG.popularity`). `norm` is min–max normalisation
 * over the whole catalogue, so each term and the prior lie in [0, 1]. The logs keep a few mega-hits from
 * flattening everything else; scaling "Played" (tiny fractions such as 0.0031) before the log spreads it
 * like a count. A game without "Played" counts as 0 for that term. When every game has the same value for a
 * term, that term is 0 for all of them.
 */
export function computePriors(
  games: readonly PriorInput[],
  weights: PriorWeights = GAME_CONFIG.popularity,
): Map<number, number> {
  const played = games.map((g) => Math.log1p(Math.max(0, g.played ?? 0) * weights.playedScale));
  const ratings = games.map((g) => Math.log1p(Math.max(0, g.totalRatingCount)));
  const normPlayed = minMax(played);
  const normRatings = minMax(ratings);
  return new Map(
    games.map((g, i) => [g.id, weights.playedWeight * normPlayed[i] + weights.ratingWeight * normRatings[i]]),
  );
}

/** Min–max normalisation to [0, 1]; all zeros when the values don't vary. */
export function minMax(values: readonly number[]): number[] {
  let min = Infinity;
  let max = -Infinity;
  for (const v of values) {
    if (v < min) min = v;
    if (v > max) max = v;
  }
  const range = max - min;
  return values.map((v) => (range > 0 ? (v - min) / range : 0));
}

/**
 * The value at a percentile (nearest rank): `percentileValue(values, 70)` is the popularity Normal's floor
 * starts at (spec §5.4, D8); games at or above it are floor-eligible.
 */
export function percentileValue(values: readonly number[], percentile: number): number {
  if (!values.length) throw new Error("percentileValue of an empty list");
  if (percentile < 0 || percentile > 100) throw new Error(`percentile out of range: ${percentile}`);
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.max(1, Math.ceil((percentile / 100) * sorted.length));
  return sorted[rank - 1];
}
