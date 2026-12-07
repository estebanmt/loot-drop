import { sql, type SQL } from "drizzle-orm";

import { getDb } from "@/db";
import { qualified as q } from "@/db/schema";

import type { CatalogueSnapshot, Named, Pair } from "./snapshot";

/**
 * Reads the catalogue into memory for the category engine (about 38k games and their links, a few seconds).
 * Games first released after `asOf` (YYYY-MM-DD) are left out, and so are platform releases after it: an
 * unreleased game is never a valid answer (D17).
 */
export async function loadSnapshot(asOf: string): Promise<CatalogueSnapshot> {
  const db = getDb();
  const rows = <T>(query: SQL) => db.execute(query) as unknown as Promise<T[]>;
  const named = (table: string) => rows<Named>(sql`select id, slug, name from ${q(table)} order by id`);
  // Links are read whole and filtered here to the released games (cheaper than joining in Postgres).
  const pairs = async (table: string, column: string): Promise<Pair[]> =>
    (await rows<{ g: number; o: number }>(sql`select game_id as g, ${sql.identifier(column)} as o from ${q(table)}`)).map(
      (r) => [r.g, r.o] as const,
    );

  const [
    games,
    platforms,
    platformLinks,
    companyLinks,
    ageRatings,
    platformFamilies,
    companies,
    genres,
    themes,
    gameModes,
    playerPerspectives,
    franchises,
    collections,
    gameEngines,
    keywords,
    genreLinks,
    themeLinks,
    gameModeLinks,
    perspectiveLinks,
    franchiseLinks,
    collectionLinks,
    engineLinks,
    keywordLinks,
  ] = await Promise.all([
    rows<CatalogueSnapshot["games"][number]>(sql`
      select g.id, g.name, g.first_release_date::text as "firstReleaseDate", g.release_year as "releaseYear",
        g.total_rating as "totalRating", g.total_rating_count as "totalRatingCount",
        coalesce(p.blended, 0) as popularity, g.game_type::text as "gameType"
      from ${q("games")} g left join ${q("game_popularity")} p on p.game_id = g.id
      where g.first_release_date <= ${asOf}::date
      order by g.id`),
    rows<CatalogueSnapshot["platforms"][number]>(sql`
      select id, slug, name, platform_type as "platformType", generation, platform_family_id as "familyId"
      from ${q("platforms")} order by id`),
    rows<CatalogueSnapshot["platformLinks"][number]>(sql`
      select game_id as "gameId", platform_id as "platformId", via_version as "viaVersion",
        case when first_release_date <= ${asOf}::date then first_release_date::text end as "firstReleaseDate",
        regions
      from ${q("game_platforms")}`),
    rows<CatalogueSnapshot["companyLinks"][number]>(sql`
      select game_id as "gameId", company_id as "companyId", developer, publisher, via_version as "viaVersion"
      from ${q("game_companies")} where developer or publisher`),
    rows<CatalogueSnapshot["ageRatings"][number]>(sql`
      select game_id as "gameId", organization::text as organization, rating from ${q("game_age_ratings")}`),
    named("platform_families"),
    named("companies"),
    named("genres"),
    named("themes"),
    named("game_modes"),
    named("player_perspectives"),
    named("franchises"),
    named("collections"),
    named("game_engines"),
    named("keywords"),
    pairs("game_genres", "genre_id"),
    pairs("game_themes", "theme_id"),
    pairs("game_game_modes", "game_mode_id"),
    pairs("game_player_perspectives", "player_perspective_id"),
    pairs("game_franchises", "franchise_id"),
    pairs("game_collections", "collection_id"),
    pairs("game_game_engines", "game_engine_id"),
    pairs("game_keywords", "keyword_id"),
  ]);

  const released = new Set(games.map((g) => g.id));
  const keep = <T extends { gameId: number }>(list: T[]) => list.filter((r) => released.has(r.gameId));
  const keepPairs = (list: Pair[]) => list.filter(([gameId]) => released.has(gameId));

  return {
    games: games.map((g) => ({ ...g, popularity: Number(g.popularity) })),
    platforms,
    platformFamilies,
    companies,
    genres,
    themes,
    gameModes,
    playerPerspectives,
    franchises,
    collections,
    gameEngines,
    keywords,
    platformLinks: keep(platformLinks),
    companyLinks: keep(companyLinks),
    links: {
      genres: keepPairs(genreLinks),
      themes: keepPairs(themeLinks),
      gameModes: keepPairs(gameModeLinks),
      playerPerspectives: keepPairs(perspectiveLinks),
      franchises: keepPairs(franchiseLinks),
      collections: keepPairs(collectionLinks),
      gameEngines: keepPairs(engineLinks),
      keywords: keepPairs(keywordLinks),
    },
    ageRatings: keep(ageRatings),
  };
}

/** Today in UTC as YYYY-MM-DD. */
export const todayUtc = () => new Date().toISOString().slice(0, 10);
