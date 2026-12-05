import { sql } from "drizzle-orm";

import { getDb } from "@/db";
import { qualified as q } from "@/db/schema";

import { COMPLETE_TIER_PLATFORMS } from "./platform-eras";
import { DATABASE_SIZE_SQL, TABLE_SIZES_SQL, toTableSizes } from "./size";

// Read-only queries behind the dev-only /dev/catalogue page.

export async function catalogueTotals() {
  const db = getDb();
  const [totals] = await db.execute<{
    games: number;
    complete: number;
    light: number;
    remakes: number;
    remasters: number;
    expansions: number;
    with_played: number;
    aliases: number;
    version_aliases: number;
  }>(sql`
    select count(*)::int as games,
      count(*) filter (where tier = 'complete')::int as complete,
      count(*) filter (where tier = 'light')::int as light,
      count(*) filter (where game_type = 'remake')::int as remakes,
      count(*) filter (where game_type = 'remaster')::int as remasters,
      count(*) filter (where game_type in ('expansion', 'standalone_expansion'))::int as expansions,
      count(played)::int as with_played,
      (select count(*)::int from ${q("game_aliases")}) as aliases,
      (select count(*)::int from ${q("game_aliases")} where source = 'version') as version_aliases
    from ${q("games")}`);
  const [lastRun] = await db.execute<{
    id: number;
    kind: string;
    status: string;
    started_at: string;
    finished_at: string | null;
    stats: Record<string, unknown> | null;
    error: string | null;
  }>(sql`select id, kind, status, started_at, finished_at, stats, error
    from ${q("catalogue_sync_runs")} order by id desc limit 1`);
  return { totals, lastRun };
}

export async function platformCounts(limit = 60) {
  return getDb().execute<{ name: string; slug: string; generation: number | null; own: number; total: number }>(sql`
    select p.name, p.slug, p.generation,
      count(*) filter (where not gp.via_version)::int as own,
      count(*)::int as total
    from ${q("game_platforms")} gp join ${q("platforms")} p on p.id = gp.platform_id
    group by p.id order by total desc limit ${limit}`);
}

export async function searchCatalogue(query: string, limit = 20) {
  const like = `%${query.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  return getDb().execute<{ id: number; name: string; game_type: string; tier: string; release_year: number; matched: string | null }>(sql`
    select g.id, g.name, g.game_type, g.tier, g.release_year,
      (select a.name from ${q("game_aliases")} a where a.game_id = g.id and a.name ilike ${like} limit 1) as matched
    from ${q("games")} g
    where g.name ilike ${like}
      or exists (select 1 from ${q("game_aliases")} a where a.game_id = g.id and a.name ilike ${like})
    order by (lower(g.name) = lower(${query})) desc, g.played desc nulls last
    limit ${limit}`);
}

export async function gameDetail(id: number) {
  const db = getDb();
  const [game] = await db.execute<Record<string, unknown> & { parent_game_id: number | null }>(sql`
    select g.*, parent.name as parent_name from ${q("games")} g
    left join ${q("games")} parent on parent.id = g.parent_game_id
    where g.id = ${id}`);
  if (!game) return undefined;

  const list = (rows: { name: string }[]) => rows.map((r) => r.name);
  const named = async (link: string, ref: string, column: string) =>
    list(
      await db.execute<{ name: string }>(sql`
        select r.name from ${q(link)} l join ${q(ref)} r on r.id = l.${sql.raw(column)}
        where l.game_id = ${id} order by r.name`),
    );

  return {
    game,
    platforms: await db.execute<{ name: string; via_version: boolean; first_release_date: string | null; regions: number }>(sql`
      select p.name, gp.via_version, gp.first_release_date::text as first_release_date, gp.regions
      from ${q("game_platforms")} gp join ${q("platforms")} p on p.id = gp.platform_id
      where gp.game_id = ${id} order by gp.first_release_date nulls last, p.name`),
    collections: await named("game_collections", "collections", "collection_id"),
    ageRatings: await db.execute<{ organization: string; rating: string }>(sql`
      select organization, rating from ${q("game_age_ratings")} where game_id = ${id} order by organization`),
    companies: await db.execute<{ name: string; developer: boolean; publisher: boolean; porting: boolean; via_version: boolean }>(sql`
      select c.name, gc.developer, gc.publisher, gc.porting, gc.via_version
      from ${q("game_companies")} gc join ${q("companies")} c on c.id = gc.company_id
      where gc.game_id = ${id} order by gc.via_version, c.name`),
    genres: await named("game_genres", "genres", "genre_id"),
    themes: await named("game_themes", "themes", "theme_id"),
    gameModes: await named("game_game_modes", "game_modes", "game_mode_id"),
    perspectives: await named("game_player_perspectives", "player_perspectives", "player_perspective_id"),
    franchises: await named("game_franchises", "franchises", "franchise_id"),
    engines: await named("game_game_engines", "game_engines", "game_engine_id"),
    keywords: await named("game_keywords", "keywords", "keyword_id"),
    aliases: await db.execute<{ name: string; source: string }>(sql`
      select name, source from ${q("game_aliases")} where game_id = ${id} order by source, name`),
    remakes: await db.execute<{ id: number; name: string; game_type: string }>(sql`
      select id, name, game_type from ${q("games")} where parent_game_id = ${id} order by first_release_date`),
  };
}

/** Storage use: every loot_drop table and the whole database (game-grid included). */
export async function storageUse() {
  const db = getDb();
  const tables = toTableSizes(await db.execute<{ name: string; bytes: string; rows: string }>(sql.raw(TABLE_SIZES_SQL)));
  const [database] = await db.execute<{ bytes: string }>(sql.raw(DATABASE_SIZE_SQL));
  return { tables, schemaBytes: tables.reduce((sum, t) => sum + t.bytes, 0), databaseBytes: Number(database.bytes) };
}

/** Quick library-size checks against known counts (PLAN.md step 4). `expected` is a rough target, not a rule. */
export const PLATFORM_CHECKS = [
  { slug: "n64", label: "Nintendo 64", expected: "380–400" },
  { slug: "saturn", label: "Sega Saturn", expected: "≈ 950" },
  { slug: "ps", label: "PlayStation", expected: null },
] as const;

export async function platformChecks() {
  const slugs = PLATFORM_CHECKS.map((c) => c.slug);
  const rows = await getDb().execute<{ slug: string; total: number; own: number; dated: number; in_era: number }>(sql`
    select p.slug,
      count(*)::int as total,
      count(*) filter (where not gp.via_version)::int as own,
      count(gp.first_release_date)::int as dated,
      count(*) filter (where extract(year from gp.first_release_date) <= era.end_year)::int as in_era
    from ${q("game_platforms")} gp
    join ${q("platforms")} p on p.id = gp.platform_id
    join (values ${sql.join(
      slugs.map((slug) => sql`(${slug}, ${COMPLETE_TIER_PLATFORMS[slug].endYear}::int)`),
      sql`, `,
    )}) as era(slug, end_year) on era.slug = p.slug
    group by p.slug`);
  const bySlug = new Map(rows.map((r) => [r.slug, r]));
  return PLATFORM_CHECKS.map((c) => ({
    ...c,
    endYear: COMPLETE_TIER_PLATFORMS[c.slug].endYear,
    ...(bySlug.get(c.slug) ?? { total: 0, own: 0, dated: 0, in_era: 0 }),
  }));
}
