import type { IgdbGame } from "@/lib/igdb/types";

import {
  baseRejection,
  classifyTier,
  combinedRatingCount,
  hasOfficialEraRelease,
  isHomebrew,
  type BaseRejection,
  type CatalogueTier,
  type FilterContext,
} from "./filter";
import { mapAgeRatings, type AgeRatingCategory, type AgeRatingRow } from "./age-ratings";
import { filterCollectionLinks } from "./collections";
import { groupVersionsByRoot } from "./fold";
import { toCatalogueGameType, type CatalogueGameType } from "./game-types";
import { compactReleases, NO_RELEASE, type PlatformRelease } from "./release-dates";

export interface GameRow {
  id: number;
  name: string;
  slug: string;
  gameType: CatalogueGameType;
  /** Remakes/remasters: their original; expansions: their base game. Informational, not a foreign key. */
  parentGameId: number | null;
  coverImageId: string;
  firstReleaseDate: string; // YYYY-MM-DD (UTC)
  releaseYear: number;
  /** IGDB critic+user score, averaged over the game and its folded versions, weighted by rating count. */
  totalRating: number | null;
  /** IGDB ratings of the game plus its folded versions (see `combinedRatingCount`). */
  totalRatingCount: number;
  /** IGDB popularity "Played" (D7) summed over the game and its folded versions; null when IGDB has none. */
  played: number | null;
  tier: CatalogueTier;
  igdbUpdatedAt: Date | null;
}

export type AliasSource = "alternative_name" | "localization" | "version";
export interface AliasRow {
  gameId: number;
  name: string;
  source: AliasSource;
}
export interface PlatformLink extends PlatformRelease {
  gameId: number;
  platformId: number;
  /** Only a folded port or edition was released on this platform, not the game itself. */
  viaVersion: boolean;
}
export interface CompanyLink {
  gameId: number;
  companyId: number;
  developer: boolean;
  publisher: boolean;
  porting: boolean;
  /** The company only worked on a folded port or edition. */
  viaVersion: boolean;
}
/** `[gameId, otherId]` for the simple link tables. */
export type Pair = readonly [number, number];

export interface DesiredCatalogue {
  games: GameRow[];
  aliases: AliasRow[];
  platforms: PlatformLink[];
  companies: CompanyLink[];
  genres: Pair[];
  themes: Pair[];
  gameModes: Pair[];
  playerPerspectives: Pair[];
  franchises: Pair[];
  gameEngines: Pair[];
  keywords: Pair[];
  /** Collections (series) with at least `minCollectionGames` catalogue games. */
  collections: Pair[];
  ageRatings: AgeRatingRow[];
  /** Ids of every folded version, so their popularity can be fetched and added to their game's. */
  versionIds: number[];
  report: BuildReport;
}

export interface BuildReport {
  candidates: number;
  complete: number;
  light: number;
  rejected: Partial<Record<BaseRejection | "below_threshold", number>>;
  /** Versions folded into a catalogue game. */
  foldedVersions: number;
}

export interface BuildInput {
  /** Non-version games that might be in the catalogue. */
  candidates: readonly IgdbGame[];
  /** Ports, expanded editions and editions (anything `isVersion`). */
  versions: readonly IgdbGame[];
  ctx: FilterContext;
  /** Curated keyword ids (others are dropped). */
  allowedKeywordIds: ReadonlySet<number>;
  /** IGDB "Played" popularity by game id, for games and versions alike. */
  played: ReadonlyMap<number, number>;
  /** IGDB `age_rating_categories` by id, resolved to organization names. None: no age ratings. */
  ageRatingCategories?: ReadonlyMap<number, AgeRatingCategory>;
  /** Collections with fewer catalogue games are dropped (`GAME_CONFIG.catalogue.minCollectionGames`). */
  minCollectionGames?: number;
}

const toIsoDate = (unixSeconds: number) => new Date(unixSeconds * 1000).toISOString().slice(0, 10);

const uniq = (ids: (number | undefined)[]) => [
  ...new Set(ids.filter((id): id is number => typeof id === "number")),
];

const PARENT_LINK_TYPES: ReadonlySet<CatalogueGameType> = new Set([
  "remake",
  "remaster",
  "expansion",
  "standalone_expansion",
]);

/** Turns fetched IGDB games into the catalogue's rows: filter (D4), fold versions (D5), map facets. */
export function buildCatalogue({
  candidates,
  versions,
  ctx,
  allowedKeywordIds,
  played,
  ageRatingCategories = new Map(),
  minCollectionGames = 1,
}: BuildInput): DesiredCatalogue {
  const unique = new Map(candidates.map((g) => [g.id, g]));
  const usableVersions = versions.filter((v) => !isHomebrew(v, ctx));
  const versionsByRoot = groupVersionsByRoot(usableVersions, unique.values());
  // A remake's IGDB parent may itself be a folded edition (FF7 Remake → FF7 International → FF7).
  const rootOf = new Map<number, number>();
  for (const [root, group] of versionsByRoot) for (const v of group) rootOf.set(v.id, root);

  const out: DesiredCatalogue = {
    games: [],
    aliases: [],
    platforms: [],
    companies: [],
    genres: [],
    themes: [],
    gameModes: [],
    playerPerspectives: [],
    franchises: [],
    gameEngines: [],
    keywords: [],
    collections: [],
    ageRatings: [],
    versionIds: [],
    report: { candidates: unique.size, complete: 0, light: 0, rejected: {}, foldedVersions: 0 },
  };
  const reject = (reason: BaseRejection | "below_threshold") => {
    out.report.rejected[reason] = (out.report.rejected[reason] ?? 0) + 1;
  };

  for (const game of [...unique.values()].sort((a, b) => a.id - b.id)) {
    const rejection = baseRejection(game, ctx);
    if (rejection) {
      reject(rejection);
      continue;
    }
    const folded = versionsByRoot.get(game.id) ?? [];
    const tier = classifyTier(game, folded, ctx);
    if (!tier) {
      reject("below_threshold");
      continue;
    }
    out.report[tier]++;
    out.report.foldedVersions += folded.length;
    out.versionIds.push(...folded.map((v) => v.id));
    addGame(out, game, folded, tier, { allowedKeywordIds, played, rootOf, ageRatingCategories, now: ctx.now });
  }

  out.collections = filterCollectionLinks(out.collections, minCollectionGames);
  return out;
}

interface AddGameContext {
  allowedKeywordIds: ReadonlySet<number>;
  played: ReadonlyMap<number, number>;
  rootOf: ReadonlyMap<number, number>;
  ageRatingCategories: ReadonlyMap<number, AgeRatingCategory>;
  now: number;
}

function addGame(
  out: DesiredCatalogue,
  game: IgdbGame,
  folded: readonly IgdbGame[],
  tier: CatalogueTier,
  { allowedKeywordIds, played, rootOf, ageRatingCategories, now }: AddGameContext,
) {
  const gameId = game.id;
  const parent = game.parent_game === undefined ? null : (rootOf.get(game.parent_game) ?? game.parent_game);
  const gameType = toCatalogueGameType(game.game_type)!;
  const firstReleaseDate = toIsoDate(game.first_release_date!);

  out.games.push({
    id: gameId,
    name: game.name.trim(),
    slug: game.slug ?? String(gameId),
    gameType,
    parentGameId: PARENT_LINK_TYPES.has(gameType) ? parent : null,
    coverImageId: game.cover!.image_id!,
    firstReleaseDate,
    releaseYear: Number(firstReleaseDate.slice(0, 4)),
    totalRating: weightedRating([game, ...folded]),
    totalRatingCount: combinedRatingCount(game, folded),
    played: sumPlayed([game, ...folded], played),
    tier,
    igdbUpdatedAt: game.updated_at ? new Date(game.updated_at * 1000) : null,
  });

  // Platforms: the game's own, plus those only its folded versions reached, each with its first official
  // release and regions (from the game and its versions together, see `compactReleases`).
  const releases = compactReleases([game, ...folded], now);
  const link = (platformId: number, viaVersion: boolean): PlatformLink => ({
    gameId,
    platformId,
    viaVersion,
    ...(releases.get(platformId) ?? NO_RELEASE),
  });
  const platforms = new Map<number, PlatformLink>();
  for (const platformId of uniq(game.platforms ?? [])) platforms.set(platformId, link(platformId, false));
  for (const version of folded) {
    for (const platformId of uniq(version.platforms ?? [])) {
      if (!platforms.has(platformId)) platforms.set(platformId, link(platformId, true));
    }
  }
  out.platforms.push(...platforms.values());

  // Companies: roles merged per company; a company seen only on versions is flagged `viaVersion`.
  const companies = new Map<number, CompanyLink>();
  const addCompanies = (source: IgdbGame, viaVersion: boolean) => {
    for (const ic of source.involved_companies ?? []) {
      if (ic.company === undefined) continue;
      const row = companies.get(ic.company) ?? {
        gameId,
        companyId: ic.company,
        developer: false,
        publisher: false,
        porting: false,
        viaVersion,
      };
      // A version's developer is the porting studio, not the game's developer.
      if (viaVersion) {
        row.porting ||= !!ic.developer || !!ic.porting;
        row.publisher ||= !!ic.publisher;
      } else {
        row.developer ||= !!ic.developer;
        row.publisher ||= !!ic.publisher;
        row.porting ||= !!ic.porting;
        row.viaVersion = false;
      }
      companies.set(ic.company, row);
    }
  };
  addCompanies(game, false);
  for (const version of folded) addCompanies(version, true);
  out.companies.push(...[...companies.values()].filter((c) => c.developer || c.publisher || c.porting));

  // Simple facets come from the game itself.
  const pairs = (ids: (number | undefined)[]) => uniq(ids).map((id) => [gameId, id] as const);
  out.genres.push(...pairs(game.genres ?? []));
  out.themes.push(...pairs(game.themes ?? []));
  out.gameModes.push(...pairs(game.game_modes ?? []));
  out.playerPerspectives.push(...pairs(game.player_perspectives ?? []));
  out.franchises.push(...pairs([game.franchise, ...(game.franchises ?? [])]));
  out.gameEngines.push(...pairs(game.game_engines ?? []));
  out.keywords.push(...pairs((game.keywords ?? []).filter((id) => allowedKeywordIds.has(id))));
  out.collections.push(...pairs(game.collections ?? []));
  out.ageRatings.push(...mapAgeRatings(game, folded, ageRatingCategories));

  out.aliases.push(...collectAliases(game, folded));
}

/** Score averaged over a game and its versions, weighted by how many ratings each has. */
function weightedRating(games: readonly IgdbGame[]): number | null {
  let weight = 0;
  let total = 0;
  for (const g of games) {
    if (g.total_rating === undefined) continue;
    const w = Math.max(g.total_rating_count ?? 0, 1);
    weight += w;
    total += g.total_rating * w;
  }
  return weight ? total / weight : null;
}

function sumPlayed(games: readonly IgdbGame[], played: ReadonlyMap<number, number>): number | null {
  const values = games.map((g) => played.get(g.id)).filter((v): v is number => v !== undefined);
  return values.length ? values.reduce((a, v) => a + v, 0) : null;
}

/** IGDB lists some executables and disc images as alternative names ("FF7_Launcher.exe"). */
const FILE_NAME = /.(exe|bat|bin|iso|cue|rom|zip|app|apk)$/i;

/** Searchable extra names, deduplicated case-insensitively and excluding the main name. */
export function collectAliases(game: IgdbGame, folded: readonly IgdbGame[]): AliasRow[] {
  const seen = new Set([game.name.trim().toLowerCase()]);
  const aliases: AliasRow[] = [];
  const add = (name: string | undefined, source: AliasSource) => {
    const trimmed = name?.trim();
    if (!trimmed || FILE_NAME.test(trimmed)) return;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    aliases.push({ gameId: game.id, name: trimmed, source });
  };

  for (const alt of game.alternative_names ?? []) add(alt.name, "alternative_name");
  for (const loc of game.game_localizations ?? []) add(loc.name, "localization");
  for (const version of folded) {
    add(version.name, "version");
    for (const alt of version.alternative_names ?? []) add(alt.name, "version");
    for (const loc of version.game_localizations ?? []) add(loc.name, "version");
  }
  return aliases;
}

/**
 * Parents worth fetching: games not fetched yet whose folded versions could put them in the catalogue —
 * an official complete-tier release (e.g. the obscure PC original of an official N64 port) or IGDB ratings
 * (e.g. an original whose ratings all sit on its international edition).
 */
export function unknownRootsToFetch(
  candidates: readonly IgdbGame[],
  versions: readonly IgdbGame[],
  ctx: FilterContext,
): number[] {
  const known = new Set(candidates.map((g) => g.id));
  const usable = versions.filter((v) => !isHomebrew(v, ctx));
  const roots: number[] = [];
  for (const [root, group] of groupVersionsByRoot(usable, candidates)) {
    if (known.has(root)) continue;
    if (group.some((v) => hasOfficialEraRelease(v, ctx) || (v.total_rating_count ?? 0) > 0)) roots.push(root);
  }
  return roots.sort((a, b) => a - b);
}
