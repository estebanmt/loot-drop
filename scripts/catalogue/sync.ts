import "../load-env";

import { parseArgs } from "node:util";

import { eq } from "drizzle-orm";

import { GAME_CONFIG } from "../../src/config/game";
import { createDb } from "../../src/db/client";
import { catalogueSyncRuns } from "../../src/db/schema";
import { buildCatalogue, unknownRootsToFetch } from "../../src/lib/catalogue/build";
import type { FilterContext } from "../../src/lib/catalogue/filter";
import { CATALOGUE_GAME_TYPE_IDS, isVersion, VERSION_GAME_TYPE_IDS } from "../../src/lib/catalogue/game-types";
import { CURATED_KEYWORD_SLUGS, HOMEBREW_KEYWORD_SLUG } from "../../src/lib/catalogue/keywords";
import { COMPLETE_TIER_PLATFORMS } from "../../src/lib/catalogue/platform-eras";
import {
  applyCatalogue,
  createCatalogueClient,
  type NamedRow,
  type PlatformRow,
  type ReferenceData,
} from "../../src/lib/catalogue/store";
import { fetchByIds, igdbQuery, igdbRequestCount, paginateById } from "../../src/lib/igdb/client";
import type { IgdbGame, IgdbNamedEntity, IgdbPlatform, IgdbPopularityPrimitive } from "../../src/lib/igdb/types";

// Builds Loot Drop's own IGDB catalogue in the loot_drop schema (PLAN.md steps 3–4, D3–D6).
// Every run scans IGDB in full (a few hundred requests) and writes only the rows that changed.
//
//   npm run catalogue:sync                       full sync
//   npm run catalogue:sync -- --limit 500        sample: at most 500 candidates per query, no pruning
//   npm run catalogue:sync -- --dry-run          report what would change without writing
//   npm run catalogue:sync -- --limit 500 --include 427,880   sample plus specific IGDB games (spot checks)

const { values: args } = parseArgs({
  options: {
    limit: { type: "string" },
    include: { type: "string" },
    "dry-run": { type: "boolean", default: false },
  },
});
const limit = args.limit ? Number(args.limit) : undefined;
if (limit !== undefined && (!Number.isInteger(limit) || limit < 1)) throw new Error("--limit must be a positive integer");
const dryRun = args["dry-run"];
const include = (args.include ?? "")
  .split(",")
  .map((id) => Number(id.trim()))
  .filter((id) => Number.isInteger(id) && id > 0);

const log = (message: string) => console.log(`[catalogue] ${message}`);

const RELEASE_FIELDS = ["platform", "date", "status", "release_region"].map((f) => `release_dates.${f}`);
const COMMON_FIELDS = [
  "name",
  "slug",
  "game_type",
  "parent_game",
  "version_parent",
  "platforms",
  "keywords",
  "involved_companies.company",
  "involved_companies.developer",
  "involved_companies.publisher",
  "involved_companies.porting",
  "alternative_names.name",
  "game_localizations.name",
  "total_rating",
  "total_rating_count",
  ...RELEASE_FIELDS,
];
const GAME_FIELDS = [
  ...COMMON_FIELDS,
  "ports",
  "expanded_games",
  "cover.image_id",
  "first_release_date",
  "updated_at",
  "genres",
  "themes",
  "game_modes",
  "player_perspectives",
  "franchise",
  "franchises",
  "game_engines",
].join(",");
const VERSION_FIELDS = COMMON_FIELDS.join(",");

async function fetchAll<T extends { id: number }>(endpoint: string, fields: string, where?: string, max?: number) {
  const rows: T[] = [];
  for await (const page of paginateById<T>(endpoint, fields, where)) {
    rows.push(...page);
    if (max !== undefined && rows.length >= max) return rows.slice(0, max);
  }
  return rows;
}

const named = (rows: IgdbNamedEntity[]): NamedRow[] =>
  rows.map((r) => ({ id: r.id, name: r.name.trim(), slug: r.slug ?? String(r.id) }));

async function main() {
  const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL (or DATABASE_URL_UNPOOLED) is not set");
  const { db, client } = createDb(url, { max: 1 });
  const sql = createCatalogueClient(url);
  const startedAt = Date.now();

  const [run] = dryRun
    ? [undefined]
    : await db.insert(catalogueSyncRuns).values({ kind: limit ? "sample" : "full" }).returning();

  try {
    // ── Reference data and filter context ──────────────────────────────────
    const platforms = await fetchAll<IgdbPlatform>(
      "platforms",
      "name,slug,abbreviation,generation,platform_type,platform_family",
    );
    const bySlug = new Map(platforms.map((p) => [p.slug, p]));
    const missingPlatforms = Object.keys(COMPLETE_TIER_PLATFORMS).filter((slug) => !bySlug.has(slug));
    if (missingPlatforms.length) throw new Error(`Unknown complete-tier platform slugs: ${missingPlatforms.join(", ")}`);
    const eraEndYearByPlatform = new Map(
      Object.entries(COMPLETE_TIER_PLATFORMS).map(([slug, { endYear }]) => [bySlug.get(slug)!.id, endYear]),
    );

    const keywordRows = await igdbQuery<IgdbNamedEntity>(
      "keywords",
      `fields name,slug; where slug = (${[HOMEBREW_KEYWORD_SLUG, ...CURATED_KEYWORD_SLUGS].map((s) => `"${s}"`).join(",")}); limit 500;`,
    );
    const homebrewKeywordId = keywordRows.find((k) => k.slug === HOMEBREW_KEYWORD_SLUG)?.id;
    const curatedKeywords = keywordRows.filter((k) => k.slug !== HOMEBREW_KEYWORD_SLUG);
    const missingKeywords = CURATED_KEYWORD_SLUGS.filter((s) => !curatedKeywords.some((k) => k.slug === s));
    if (missingKeywords.length) log(`curated keywords not in IGDB (skipped): ${missingKeywords.join(", ")}`);

    const ctx: FilterContext = {
      eraEndYearByPlatform,
      homebrewKeywordId,
      minRatingCount: GAME_CONFIG.catalogue.minRatingCount,
      now: Math.floor(Date.now() / 1000),
    };

    // ── Candidates and versions ────────────────────────────────────────────
    const base = `game_type = (${CATALOGUE_GAME_TYPE_IDS.join(",")}) & version_parent = null & cover != null & first_release_date != null`;
    const light = await fetchAll<IgdbGame>(
      "games",
      GAME_FIELDS,
      `${base} & total_rating_count >= ${ctx.minRatingCount}`,
      limit,
    );
    log(`light-tier candidates: ${light.length}`);
    const complete = await fetchAll<IgdbGame>(
      "games",
      GAME_FIELDS,
      `${base} & platforms = (${[...eraEndYearByPlatform.keys()].join(",")})`,
      limit,
    );
    log(`complete-tier candidates: ${complete.length}`);
    const versions = await fetchAll<IgdbGame>(
      "games",
      VERSION_FIELDS,
      `(game_type = (${VERSION_GAME_TYPE_IDS.join(",")}) | version_parent != null)`,
    );
    log(`versions (ports, expanded editions, editions): ${versions.length}`);

    const candidates = new Map<number, IgdbGame>();
    for (const g of [...light, ...complete]) candidates.set(g.id, g);
    const versionMap = new Map(versions.map((v) => [v.id, v]));

    if (include.length) {
      const extra = await fetchByIds<IgdbGame>("games", GAME_FIELDS, include);
      for (const g of extra) (isVersion(g) ? versionMap : candidates).set(g.id, g);
      log(`included ${extra.length} requested games`);
    }

    // Originals that weren't fetched but whose versions could put them in the catalogue. Samples only
    // chase the originals of --include'd versions, to stay small.
    const includeSet = new Set(include);
    for (let round = 1; round <= 3; round++) {
      const chase = [...versionMap.values()].filter((v) => !limit || includeSet.has(v.id));
      const missing = unknownRootsToFetch([...candidates.values()], chase, ctx);
      if (!missing.length) break;
      const fetched = await fetchByIds<IgdbGame>("games", GAME_FIELDS, missing);
      for (const g of fetched) (isVersion(g) ? versionMap : candidates).set(g.id, g);
      log(`round ${round}: fetched ${fetched.length} originals of folded versions`);
    }

    // ── Build ──────────────────────────────────────────────────────────────
    const input = {
      candidates: [...candidates.values()],
      versions: [...versionMap.values()],
      ctx,
      allowedKeywordIds: new Set(curatedKeywords.map((k) => k.id)),
    };
    // First pass decides the catalogue and its folded versions; "Played" is then fetched for both and
    // summed per game in the second pass (D7).
    const draft = buildCatalogue({ ...input, played: new Map() });
    const played = new Map<number, number>();
    const ids = [...draft.games.map((g) => g.id), ...draft.versionIds];
    for (let i = 0; i < ids.length; i += 500) {
      const rows = await igdbQuery<IgdbPopularityPrimitive>(
        "popularity_primitives",
        `fields game_id,value; where popularity_type = ${GAME_CONFIG.catalogue.playedPopularityType} & game_id = (${ids.slice(i, i + 500).join(",")}); limit 500;`,
      );
      for (const p of rows) played.set(p.game_id, p.value);
    }
    const desired = buildCatalogue({ ...input, played });
    log(`"Played" popularity: ${desired.games.filter((g) => g.played !== null).length}/${desired.games.length} games`);

    // ── Reference rows for what the catalogue uses ─────────────────────────
    const used = (pairs: readonly (readonly [number, number])[]) => [...new Set(pairs.map(([, id]) => id))];
    // Sequential on purpose: the client's throttle only holds for one request at a time.
    const families = await fetchAll<IgdbNamedEntity>("platform_families", "name,slug");
    const genres = await fetchAll<IgdbNamedEntity>("genres", "name,slug");
    const themes = await fetchAll<IgdbNamedEntity>("themes", "name,slug");
    const gameModes = await fetchAll<IgdbNamedEntity>("game_modes", "name,slug");
    const perspectives = await fetchAll<IgdbNamedEntity>("player_perspectives", "name,slug");
    const companies = await fetchByIds<IgdbNamedEntity>(
      "companies",
      "name,slug",
      [...new Set(desired.companies.map((c) => c.companyId))],
    );
    const franchises = await fetchByIds<IgdbNamedEntity>("franchises", "name,slug", used(desired.franchises));
    const engines = await fetchByIds<IgdbNamedEntity>("game_engines", "name,slug", used(desired.gameEngines));
    const refs: ReferenceData = {
      platformFamilies: named(families),
      platforms: platforms.map(
        (p): PlatformRow => ({
          ...named([p])[0],
          abbreviation: p.abbreviation ?? null,
          generation: p.generation ?? null,
          platformType: p.platform_type ?? null,
          platformFamilyId: p.platform_family ?? null,
        }),
      ),
      genres: named(genres),
      themes: named(themes),
      gameModes: named(gameModes),
      playerPerspectives: named(perspectives),
      franchises: named(franchises),
      companies: named(companies),
      gameEngines: named(engines),
      keywords: named(curatedKeywords),
    };

    // Drop links to anything IGDB no longer returns (deleted entities), so foreign keys hold.
    const has = (rows: NamedRow[]) => new Set(rows.map((r) => r.id));
    const dropped: Record<string, number> = {};
    const filterPairs = (key: keyof typeof desired & string, known: Set<number>) => {
      const list = desired[key] as (readonly [number, number])[];
      const kept = list.filter(([, id]) => known.has(id));
      if (kept.length !== list.length) dropped[key] = list.length - kept.length;
      (desired as unknown as Record<string, unknown>)[key] = kept;
    };
    filterPairs("genres", has(refs.genres));
    filterPairs("themes", has(refs.themes));
    filterPairs("gameModes", has(refs.gameModes));
    filterPairs("playerPerspectives", has(refs.playerPerspectives));
    filterPairs("franchises", has(refs.franchises));
    filterPairs("gameEngines", has(refs.gameEngines));
    filterPairs("keywords", has(refs.keywords));
    const knownPlatforms = has(refs.platforms);
    const knownCompanies = has(refs.companies);
    desired.platforms = desired.platforms.filter((p) => knownPlatforms.has(p.platformId));
    desired.companies = desired.companies.filter((c) => knownCompanies.has(c.companyId));
    if (Object.keys(dropped).length) log(`dropped links to unknown IGDB entities: ${JSON.stringify(dropped)}`);

    const r = desired.report;
    log(
      `catalogue: ${desired.games.length} games (complete ${r.complete}, light ${r.light}), ` +
        `${r.foldedVersions} versions folded, ${desired.aliases.length} aliases; rejected ${JSON.stringify(r.rejected)}`,
    );

    // ── Write ──────────────────────────────────────────────────────────────
    const tables = await applyCatalogue(sql, desired, refs, { prune: !limit, dryRun });
    const changed = Object.entries(tables)
      .filter(([, s]) => s.insert || s.update || s.remove)
      .map(([name, s]) => `${name} +${s.insert} ~${s.update} -${s.remove}`);
    log(`${dryRun ? "would write" : "wrote"}: ${changed.join(", ") || "nothing (already up to date)"}`);

    const stats = {
      igdbRequests: igdbRequestCount(),
      seconds: Math.round((Date.now() - startedAt) / 1000),
      candidates: r.candidates,
      complete: r.complete,
      light: r.light,
      rejected: r.rejected,
      foldedVersions: r.foldedVersions,
      tables,
    };
    log(`done in ${stats.seconds}s with ${stats.igdbRequests} IGDB requests`);
    if (run) {
      await db
        .update(catalogueSyncRuns)
        .set({ status: "success", finishedAt: new Date(), stats })
        .where(eq(catalogueSyncRuns.id, run.id));
    }
  } catch (error) {
    if (run) {
      await db
        .update(catalogueSyncRuns)
        .set({ status: "failed", finishedAt: new Date(), error: String(error) })
        .where(eq(catalogueSyncRuns.id, run.id));
    }
    throw error;
  } finally {
    await sql.end();
    await client.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
