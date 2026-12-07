import type { TierShares } from "@/config/game";

/** Rarity tiers from most to least common (spec §4). */
export const TIERS = ["common", "uncommon", "rare", "epic", "legendary"] as const;
export type Tier = (typeof TIERS)[number];

export interface PopularityEntry {
  id: number;
  popularity: number;
}

/**
 * The lowest popularity that still earns each tier (D13): a game gets the first tier whose threshold it
 * reaches, and Legendary otherwise. Stored with a frozen puzzle, so a game added later (an approved
 * answer report) is tiered consistently with the rest of the day.
 */
export type TierCutoffs = Readonly<Record<Exclude<Tier, "legendary">, number>>;

export interface TieredEntry extends PopularityEntry {
  tier: Tier;
  /** Share of the category's popularity held by the games before this one (0 for the first). */
  shareBefore: number;
}

export interface TierResult {
  /** Entries sorted by popularity, most popular first (ties by id). */
  entries: TieredEntry[];
  cutoffs: TierCutoffs;
}

/** Upper bounds of each tier on the cumulative share, e.g. Normal: 20, 30, 40, 70, 100 (in percent). */
export function cumulativeBounds(shares: TierShares): number[] {
  let sum = 0;
  return TIERS.map((tier) => (sum += shares[tier]));
}

/** The tier a game gets from its popularity, given a category's cutoffs. */
export function tierForPopularity(popularity: number, cutoffs: TierCutoffs): Tier {
  for (const tier of TIERS) {
    if (tier === "legendary") break;
    if (popularity >= cutoffs[tier]) return tier;
  }
  return "legendary";
}

/**
 * Tiers by popularity share, not by count (spec §5.3):
 *
 * 1. Sort the category's valid answers by popularity, most popular first.
 * 2. Walk down the list keeping a running total. A game's tier is where the running total **before** it
 *    falls as a share of the category's total popularity. The first game is therefore always Common, and a
 *    small category still gets sensible tiers (one game: Common; 10 and 9: Common and Uncommon).
 * 3. Games with exactly the same popularity get the same tier: the tier of their **average** share before
 *    (as if the walk visited them in every order). For a single game that is just its own share before.
 *    Real categories have large ties (hundreds of obscure games share IGDB's minimum "Played" value), and
 *    giving a whole block the tier of its first member would empty the tiers it spans (D25). The block
 *    holding the most popular game is always Common.
 * 4. Each tier's cutoff is the lowest popularity that reached it or a better tier, and every tier is read
 *    back from the cutoffs, so the stored cutoffs (D13) always reproduce the tiers.
 *
 * Negative popularity counts as 0. A category whose games all have 0 popularity is all Common; games with
 * 0 popularity among others that have some are Legendary (everything is already behind them).
 */
export function assignTiers(games: readonly PopularityEntry[], shares: TierShares): TierResult {
  const sorted = [...games]
    .map((g) => ({ id: g.id, popularity: Math.max(0, g.popularity) }))
    .sort((a, b) => b.popularity - a.popularity || a.id - b.id);
  const total = sorted.reduce((sum, g) => sum + g.popularity, 0);
  const bounds = cumulativeBounds(shares).map((b) => b / 100);
  const tierAt = (share: number) => {
    const index = bounds.findIndex((bound) => share < bound);
    return index < 0 ? TIERS.length - 1 : index;
  };

  // Walk: each game's share before it, in popularity order (ties by id).
  const shareBefore: number[] = [];
  let running = 0;
  for (const entry of sorted) {
    shareBefore.push(total > 0 ? running / total : 0);
    running += entry.popularity;
  }

  // Blocks of equal popularity take the tier of their average share before.
  const tierIndex: number[] = [];
  for (let start = 0; start < sorted.length; ) {
    let end = start + 1;
    while (end < sorted.length && sorted[end].popularity === sorted[start].popularity) end++;
    const mean = shareBefore.slice(start, end).reduce((a, b) => a + b, 0) / (end - start);
    const index = start === 0 ? 0 : tierAt(mean);
    for (let i = start; i < end; i++) tierIndex.push(index);
    start = end;
  }

  // Cutoffs: the lowest popularity placed in each tier or a better one. A tier nothing reached keeps the
  // previous tier's cutoff, so nothing can land in it. (An empty category: every cutoff is 0.)
  const cutoffs = {} as Record<Exclude<Tier, "legendary">, number>;
  let previous = 0;
  TIERS.forEach((tier, index) => {
    if (tier === "legendary") return;
    for (let i = 0; i < sorted.length; i++) if (tierIndex[i] <= index) previous = sorted[i].popularity;
    cutoffs[tier] = previous;
  });

  return {
    entries: sorted.map((entry, i) => ({
      ...entry,
      shareBefore: shareBefore[i],
      tier: tierForPopularity(entry.popularity, cutoffs),
    })),
    cutoffs,
  };
}

/** Number of games per tier, every tier present. */
export function tierCounts(entries: readonly { tier: Tier }[]): Record<Tier, number> {
  const counts = Object.fromEntries(TIERS.map((t) => [t, 0])) as Record<Tier, number>;
  for (const e of entries) counts[e.tier]++;
  return counts;
}
