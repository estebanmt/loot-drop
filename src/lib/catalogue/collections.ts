import type { Pair } from "./build";

/**
 * Keeps the IGDB collection (series) links worth storing (D6, D12): only collections with at least
 * `minGames` distinct catalogue games. Links are already limited to catalogue games because they come from
 * catalogue games' own `collections`; the minimum also drops collections that only matter for games
 * outside the catalogue (fan hacks, mods), which leave one stray member behind.
 */
export function filterCollectionLinks(links: readonly Pair[], minGames: number): Pair[] {
  const games = new Map<number, Set<number>>();
  for (const [gameId, collectionId] of links) {
    const set = games.get(collectionId) ?? new Set<number>();
    set.add(gameId);
    games.set(collectionId, set);
  }
  return links.filter(([, collectionId]) => games.get(collectionId)!.size >= minGames);
}
