import postgres from "postgres";

import { DB_SCHEMA } from "@/db/constants";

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
}

export type TableStats = Record<string, { insert: number; update: number; remove: number }>;

type Sql = postgres.Sql<Record<string, unknown>>;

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

export interface ApplyOptions {
  /** Delete stored rows that are no longer wanted. Off for `--limit` samples, which only see part of IGDB. */
  prune: boolean;
  /** Compute the changes without writing them. */
  dryRun: boolean;
}

/**
 * Makes the stored catalogue match `desired`, writing only what changed, in one transaction.
 * Returns the number of rows inserted, updated and removed per table.
 */
export async function applyCatalogue(
  sql: Sql,
  desired: DesiredCatalogue,
  refs: ReferenceData,
  { prune, dryRun }: ApplyOptions,
): Promise<TableStats> {
  const stats: TableStats = {};
  const t = (name: string) => sql(`${DB_SCHEMA}.${name}`);
  // Samples only compare links of the games they contain.
  const gameIds = desired.games.map((g) => g.id);
  const scope = prune ? sql`true` : sql`game_id in ${sql(gameIds.length ? gameIds : [-1])}`;

  const run = async (tx: Sql) => {
    // 1. Reference tables (families before platforms, all before links).
    for (const key of Object.keys(REFERENCE_TABLES) as (keyof ReferenceData)[]) {
      const table = REFERENCE_TABLES[key];
      const fields = key === "platforms" ? PLATFORM_FIELDS : (["id", "name", "slug"] as const);
      const existing = await tx<NamedRow[]>`select ${sql(fields as readonly string[])} from ${t(table)}`;
      const diff = diffRows<NamedRow>(existing, refs[key], (r) => String(r.id), sameFields(fields as never));
      // Reference rows are only pruned on full runs; links to them cascade.
      if (!prune) diff.remove = [];
      stats[table] = counts(diff);
      if (!dryRun) await write(tx, table, diff, fields as readonly string[], ["id"]);
    }

    // 2. Games.
    const existingGames = await tx<GameRow[]>`
      select ${sql(GAME_FIELDS.filter((f) => f !== "firstReleaseDate"))},
        first_release_date::text as first_release_date
      from ${t("games")} ${prune ? sql`` : sql`where id in ${sql(gameIds.length ? gameIds : [-1])}`}`;
    const gameDiff = diffRows(existingGames, desired.games, (g) => String(g.id), sameFields(GAME_FIELDS));
    stats.games = counts(gameDiff);
    if (!dryRun) await write(tx, "games", gameDiff, GAME_FIELDS, ["id"]);

    // 3. Links and aliases (removed games already took theirs with them via ON DELETE CASCADE).
    const removedGames = new Set(gameDiff.remove.map((g) => g.id));
    const keep = <T extends { gameId: number }>(rows: T[]) => rows.filter((r) => !removedGames.has(r.gameId));

    const platformFields = ["gameId", "platformId", "viaVersion"] as const;
    const existingPlatforms = keep(
      await tx<PlatformLink[]>`select ${sql(platformFields)} from ${t("game_platforms")} where ${scope}`,
    );
    const platformDiff = diffRows(
      existingPlatforms,
      desired.platforms,
      (r) => `${r.gameId}:${r.platformId}`,
      sameFields(platformFields),
    );
    stats.game_platforms = counts(platformDiff);
    if (!dryRun) await write(tx, "game_platforms", platformDiff, platformFields, ["gameId", "platformId"]);

    const companyFields = ["gameId", "companyId", "developer", "publisher", "porting", "viaVersion"] as const;
    const existingCompanies = keep(
      await tx<CompanyLink[]>`select ${sql(companyFields)} from ${t("game_companies")} where ${scope}`,
    );
    const companyDiff = diffRows(
      existingCompanies,
      desired.companies,
      (r) => `${r.gameId}:${r.companyId}`,
      sameFields(companyFields),
    );
    stats.game_companies = counts(companyDiff);
    if (!dryRun) await write(tx, "game_companies", companyDiff, companyFields, ["gameId", "companyId"]);

    for (const key of Object.keys(PAIR_TABLES) as (keyof typeof PAIR_TABLES)[]) {
      const [table, column] = PAIR_TABLES[key];
      type Link = { gameId: number } & Record<string, number>;
      const existing = keep(await tx<Link[]>`select game_id, ${sql(column)} from ${t(table)} where ${scope}`);
      const wanted: Link[] = desired[key].map(([gameId, other]: Pair) => ({ gameId, [column]: other }) as Link);
      const diff = diffRows(existing, wanted, (r) => `${r.gameId}:${r[column]}`, () => true);
      stats[table] = counts(diff);
      if (!dryRun) await write(tx, table, diff, ["gameId", column], ["gameId", column]);
    }

    const aliasFields = ["gameId", "name", "source"] as const;
    const existingAliases = keep(
      await tx<AliasRow[]>`select ${sql(aliasFields)} from ${t("game_aliases")} where ${scope}`,
    );
    const aliasDiff = diffRows(
      existingAliases,
      desired.aliases,
      (r) => `${r.gameId}:${r.name}`,
      sameFields(aliasFields),
    );
    stats.game_aliases = counts(aliasDiff);
    if (!dryRun) await write(tx, "game_aliases", aliasDiff, aliasFields, ["gameId", "name"]);
  };

  if (dryRun) await run(sql);
  else await sql.begin((tx) => run(tx as unknown as Sql));
  return stats;
}

const counts = (diff: RowDiff<unknown>) => ({
  insert: diff.insert.length,
  update: diff.update.length,
  remove: diff.remove.length,
});

/** Upserts inserted and changed rows, then deletes removed ones (matched on `key`). */
async function write<T extends object>(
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
      const rightType = typeof right[0] === "string" ? "text" : "int";
      await tx`delete from ${qualified} t
        using unnest(${tx.array(left as number[])}::int[], ${tx.array(right as never[])}::${tx.unsafe(rightType)}[]) as d(a, b)
        where t.${tx(a)} = d.a and t.${tx(b)} = d.b`;
    }
  }
}
