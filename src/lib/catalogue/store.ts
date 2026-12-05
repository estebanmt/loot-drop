import postgres from "postgres";

import { DB_SCHEMA } from "@/db/constants";

import type { AgeRatingRow } from "./age-ratings";
import type { AliasRow, CompanyLink, DesiredCatalogue, GameRow, Pair, PlatformLink } from "./build";
import { diffRows, sameFields, type RowDiff } from "./diff";

/** A reference row (platform, genre, company…) as stored. */
export interface NamedRow {
  id: number;
  name: string;
  slug: string;
}
export interface PlatformRow extends NamedRow {
  abbreviation: string | null;
  generation: number | null;
  platformType: number | null;
  platformFamilyId: number | null;
}

export interface ReferenceData {
  platformFamilies: NamedRow[];
  platforms: PlatformRow[];
  genres: NamedRow[];
  themes: NamedRow[];
  gameModes: NamedRow[];
  playerPerspectives: NamedRow[];
  franchises: NamedRow[];
  companies: NamedRow[];
  gameEngines: NamedRow[];
  keywords: NamedRow[];
  collections: NamedRow[];
}

export type TableStats = Record<string, { insert: number; update: number; remove: number }>;

export type Sql = postgres.Sql<Record<string, unknown>>;

/** A connection whose rows and identifiers are camelCase on the JS side, snake_case in Postgres. */
export function createCatalogueClient(url: string): Sql {
  return postgres(url, {
    prepare: false,
    max: 1,
    transform: postgres.camel,
    onnotice: () => {},
  }) as unknown as Sql;
}

const CHUNK = 2000;
const chunks = <T>(rows: readonly T[], size = CHUNK) =>
  Array.from({ length: Math.ceil(rows.length / size) }, (_, i) => rows.slice(i * size, (i + 1) * size));

/** Simple link tables: table name and the column holding the other side. */
const PAIR_TABLES = {
  genres: ["game_genres", "genreId"],
  themes: ["game_themes", "themeId"],
  gameModes: ["game_game_modes", "gameModeId"],
  playerPerspectives: ["game_player_perspectives", "playerPerspectiveId"],
  franchises: ["game_franchises", "franchiseId"],
  gameEngines: ["game_game_engines", "gameEngineId"],
  keywords: ["game_keywords", "keywordId"],
  collections: ["game_collections", "collectionId"],
} as const satisfies Record<string, readonly [string, string]>;

const REFERENCE_TABLES = {
  platformFamilies: "platform_families",
  platforms: "platforms",
  genres: "genres",
  themes: "themes",
  gameModes: "game_modes",
  playerPerspectives: "player_perspectives",
  franchises: "franchises",
  companies: "companies",
  gameEngines: "game_engines",
  keywords: "keywords",
  collections: "collections",
} as const satisfies Record<keyof ReferenceData, string>;

const GAME_FIELDS = [
  "id",
  "name",
  "slug",
  "gameType",
  "parentGameId",
  "coverImageId",
  "firstReleaseDate",
  "releaseYear",
  "totalRating",
  "totalRatingCount",
  "played",
  "tier",
  "igdbUpdatedAt",
] as const satisfies readonly (keyof GameRow)[];

const PLATFORM_FIELDS = [
  "id",
  "name",
  "slug",
  "abbreviation",
  "generation",
  "platformType",
  "platformFamilyId",
] as const satisfies readonly (keyof PlatformRow)[];

export interface PlanOptions {
  /** Delete stored rows that are no longer wanted. Off for `--limit` samples, which only see part of IGDB. */
  prune: boolean;
}

/** One table's pending changes, in the order they must be written. */
interface TableWrite {
  table: string;
  diff: RowDiff<object>;
  fields: readonly string[];
  key: readonly string[];
}

/** Everything a sync would write, computed before anything is written (so the size guard can veto it). */
export interface CataloguePlan {
  writes: TableWrite[];
  stats: TableStats;
}

const PLATFORM_LINK_FIELDS = ["gameId", "platformId", "viaVersion", "firstReleaseDate", "regions"] as const;
const COMPANY_LINK_FIELDS = ["gameId", "companyId", "developer", "publisher", "porting", "viaVersion"] as const;
const AGE_RATING_FIELDS = ["gameId", "organization", "rating"] as const;
const ALIAS_FIELDS = ["gameId", "name", "source"] as const;

/**
 * Compares `desired` with the stored catalogue and returns the rows to insert, update and remove per table.
 * Reads only; `writeCatalogue` applies the plan.
 */
export async function planCatalogue(
  sql: Sql,
  desired: DesiredCatalogue,
  refs: ReferenceData,
  { prune }: PlanOptions,
): Promise<CataloguePlan> {
  const writes: TableWrite[] = [];
  const add = <T extends object>(table: string, diff: RowDiff<T>, fields: readonly string[], key: readonly string[]) =>
    writes.push({ table, diff: diff as RowDiff<object>, fields, key });
  const t = (name: string) => sql(`${DB_SCHEMA}.${name}`);
  // Samples only compare links of the games they contain.
  const gameIds = desired.games.map((g) => g.id);
  const scope = prune ? sql`true` : sql`game_id in ${sql(gameIds.length ? gameIds : [-1])}`;

  // 1. Reference tables (families before platforms, all before links).
  for (const key of Object.keys(REFERENCE_TABLES) as (keyof ReferenceData)[]) {
    const table = REFERENCE_TABLES[key];
    const fields = key === "platforms" ? PLATFORM_FIELDS : (["id", "name", "slug"] as const);
    const existing = await sql<NamedRow[]>`select ${sql(fields as readonly string[])} from ${t(table)}`;
    const diff = diffRows<NamedRow>(existing, refs[key], (r) => String(r.id), sameFields(fields as never));
    // Reference rows are only pruned on full runs; links to them cascade.
    if (!prune) diff.remove = [];
    add(table, diff, fields, ["id"]);
  }

  // 2. Games.
  const existingGames = await sql<GameRow[]>`
    select ${sql(GAME_FIELDS.filter((f) => f !== "firstReleaseDate"))},
      first_release_date::text as first_release_date
    from ${t("games")} ${prune ? sql`` : sql`where id in ${sql(gameIds.length ? gameIds : [-1])}`}`;
  const gameDiff = diffRows(existingGames, desired.games, (g) => String(g.id), sameFields(GAME_FIELDS));
  add("games", gameDiff, GAME_FIELDS, ["id"]);

  // 3. Links and aliases (removed games take theirs with them via ON DELETE CASCADE).
  const removedGames = new Set(gameDiff.remove.map((g) => g.id));
  const keep = <T extends { gameId: number }>(rows: T[]) => rows.filter((r) => !removedGames.has(r.gameId));

  const existingPlatforms = keep(
    await sql<PlatformLink[]>`
      select ${sql(PLATFORM_LINK_FIELDS.filter((f) => f !== "firstReleaseDate"))},
        first_release_date::text as first_release_date
      from ${t("game_platforms")} where ${scope}`,
  );
  const platformDiff = diffRows(
    existingPlatforms,
    desired.platforms,
    (r) => `${r.gameId}:${r.platformId}`,
    sameFields(PLATFORM_LINK_FIELDS),
  );
  add("game_platforms", platformDiff, PLATFORM_LINK_FIELDS, ["gameId", "platformId"]);

  const existingCompanies = keep(
    await sql<CompanyLink[]>`select ${sql(COMPANY_LINK_FIELDS)} from ${t("game_companies")} where ${scope}`,
  );
  const companyDiff = diffRows(
    existingCompanies,
    desired.companies,
    (r) => `${r.gameId}:${r.companyId}`,
    sameFields(COMPANY_LINK_FIELDS),
  );
  add("game_companies", companyDiff, COMPANY_LINK_FIELDS, ["gameId", "companyId"]);

  for (const key of Object.keys(PAIR_TABLES) as (keyof typeof PAIR_TABLES)[]) {
    const [table, column] = PAIR_TABLES[key];
    type Link = { gameId: number } & Record<string, number>;
    const existing = keep(await sql<Link[]>`select game_id, ${sql(column)} from ${t(table)} where ${scope}`);
    const wanted: Link[] = desired[key].map(([gameId, other]: Pair) => ({ gameId, [column]: other }) as Link);
    const diff = diffRows(existing, wanted, (r) => `${r.gameId}:${r[column]}`, () => true);
    add(table, diff, ["gameId", column], ["gameId", column]);
  }

  const existingAgeRatings = keep(
    await sql<AgeRatingRow[]>`select ${sql(AGE_RATING_FIELDS)} from ${t("game_age_ratings")} where ${scope}`,
  );
  const ageRatingDiff = diffRows(
    existingAgeRatings,
    desired.ageRatings,
    (r) => `${r.gameId}:${r.organization}`,
    sameFields(AGE_RATING_FIELDS),
  );
  add("game_age_ratings", ageRatingDiff, AGE_RATING_FIELDS, ["gameId", "organization"]);

  const existingAliases = keep(
    await sql<AliasRow[]>`select ${sql(ALIAS_FIELDS)} from ${t("game_aliases")} where ${scope}`,
  );
  const aliasDiff = diffRows(
    existingAliases,
    desired.aliases,
    (r) => `${r.gameId}:${r.name}`,
    sameFields(ALIAS_FIELDS),
  );
  add("game_aliases", aliasDiff, ALIAS_FIELDS, ["gameId", "name"]);

  const stats: TableStats = {};
  for (const w of writes) stats[w.table] = counts(w.diff);
  return { writes, stats };
}

/** Applies a plan in one transaction: upserts inserted and changed rows, deletes removed ones. */
export async function writeCatalogue(sql: Sql, plan: CataloguePlan): Promise<void> {
  await sql.begin(async (tx) => {
    for (const w of plan.writes) await writeRows(tx as unknown as Sql, w.table, w.diff, w.fields, w.key);
  });
}

const counts = (diff: RowDiff<unknown>) => ({
  insert: diff.insert.length,
  update: diff.update.length,
  remove: diff.remove.length,
});

/** Upserts inserted and changed rows of a `loot_drop` table, then deletes removed ones (matched on `key`). */
export async function writeRows<T extends object>(
  tx: Sql,
  table: string,
  diff: RowDiff<T>,
  fields: readonly string[],
  key: readonly string[],
) {
  const qualified = tx(`${DB_SCHEMA}.${table}`);
  const updateFields = fields.filter((f) => !key.includes(f));
  const snake = (f: string) => f.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
  const onConflict = updateFields.length
    ? tx.unsafe(
        `do update set ${updateFields.map((f) => `"${snake(f)}" = excluded."${snake(f)}"`).join(", ")}`,
      )
    : tx.unsafe("do nothing");

  for (const rows of chunks([...diff.insert, ...diff.update])) {
    await tx`insert into ${qualified} ${tx(rows as Record<string, unknown>[], fields as string[])}
      on conflict (${tx(key as string[])}) ${onConflict}`;
  }

  for (const rows of chunks(diff.remove)) {
    if (key.length === 1) {
      const ids = rows.map((r) => (r as Record<string, unknown>)[key[0]] as number);
      await tx`delete from ${qualified} where ${tx(key[0])} in ${tx(ids)}`;
    } else {
      const [a, b] = key;
      const left = rows.map((r) => (r as Record<string, unknown>)[a]);
      const right = rows.map((r) => (r as Record<string, unknown>)[b]);
      // Text keys compare as text, so enum columns (game_age_ratings.organization) match too.
      const isText = typeof right[0] === "string";
      await tx`delete from ${qualified} t
        using unnest(${tx.array(left as number[])}::int[], ${tx.array(right as never[])}::${tx.unsafe(isText ? "text" : "int")}[]) as d(a, b)
        where t.${tx(a)} = d.a and t.${tx(b)}${tx.unsafe(isText ? "::text" : "")} = d.b`;
    }
  }
}
