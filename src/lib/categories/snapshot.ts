import type { AgeRatingOrganization } from "@/lib/catalogue/age-ratings";

/**
 * Everything the category engine reads from the catalogue, loaded once (`loadSnapshot`) and kept in memory:
 * about 38k games and their links. Pure functions take a snapshot, so tests build small ones by hand.
 */
export interface SnapshotGame {
  id: number;
  name: string;
  /** YYYY-MM-DD of the game's own first release. */
  firstReleaseDate: string;
  releaseYear: number;
  totalRating: number | null;
  /** Ratings of the game and its folded versions (D21). */
  totalRatingCount: number;
  /** Blended popularity (= the prior until player data exists). */
  popularity: number;
  /** IGDB game type as stored: main_game, expansion, standalone_expansion, remake or remaster (D5). */
  gameType: string;
}

export interface Named {
  id: number;
  slug: string;
  name: string;
}

export interface SnapshotPlatform extends Named {
  /** 1 console, 2 arcade, 3 platform, 4 operating system, 5 portable console, 6 computer. */
  platformType: number | null;
  generation: number | null;
  familyId: number | null;
}

export interface PlatformLink {
  gameId: number;
  platformId: number;
  viaVersion: boolean;
  /** First official release on the platform; null when IGDB has none (often a platform listed in error). */
  firstReleaseDate: string | null;
  regions: number;
}

export interface CompanyLink {
  gameId: number;
  companyId: number;
  developer: boolean;
  publisher: boolean;
  viaVersion: boolean;
}

export type Pair = readonly [gameId: number, otherId: number];

/**
 * The snapshot as `loadSnapshot(asOf)` would read it, from one read at a later date: games first released after
 * `asOf` and their links are dropped, and platform releases after it lose their date (D17). The generator reads
 * the catalogue once for a week of puzzles.
 */
export function snapshotAsOf(snapshot: CatalogueSnapshot, asOf: string): CatalogueSnapshot {
  const games = snapshot.games.filter((g) => g.firstReleaseDate <= asOf);
  const released = new Set(games.map((g) => g.id));
  const keep = <T extends { gameId: number }>(list: readonly T[]) => list.filter((r) => released.has(r.gameId));
  const keepPairs = (list: readonly Pair[]) => list.filter(([gameId]) => released.has(gameId));
  const links = snapshot.links;
  return {
    ...snapshot,
    games,
    platformLinks: keep(snapshot.platformLinks).map((l) =>
      l.firstReleaseDate && l.firstReleaseDate > asOf ? { ...l, firstReleaseDate: null } : l,
    ),
    companyLinks: keep(snapshot.companyLinks),
    links: {
      genres: keepPairs(links.genres),
      themes: keepPairs(links.themes),
      gameModes: keepPairs(links.gameModes),
      playerPerspectives: keepPairs(links.playerPerspectives),
      franchises: keepPairs(links.franchises),
      collections: keepPairs(links.collections),
      gameEngines: keepPairs(links.gameEngines),
      keywords: keepPairs(links.keywords),
    },
    ageRatings: keep(snapshot.ageRatings),
  };
}

export interface CatalogueSnapshot {
  games: SnapshotGame[];
  platforms: SnapshotPlatform[];
  platformFamilies: Named[];
  companies: Named[];
  genres: Named[];
  themes: Named[];
  gameModes: Named[];
  playerPerspectives: Named[];
  franchises: Named[];
  collections: Named[];
  gameEngines: Named[];
  keywords: Named[];
  platformLinks: PlatformLink[];
  companyLinks: CompanyLink[];
  links: {
    genres: Pair[];
    themes: Pair[];
    gameModes: Pair[];
    playerPerspectives: Pair[];
    franchises: Pair[];
    collections: Pair[];
    gameEngines: Pair[];
    keywords: Pair[];
  };
  ageRatings: { gameId: number; organization: AgeRatingOrganization; rating: string }[];
}
