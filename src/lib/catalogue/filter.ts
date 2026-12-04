import type { IgdbGame, IgdbReleaseDate } from "@/lib/igdb/types";

import { isVersion, toCatalogueGameType } from "./game-types";
import { OFFICIAL_RELEASE_STATUSES } from "./platform-eras";

export interface FilterContext {
  /** IGDB platform id → last year of its commercial era, for complete-tier platforms only. */
  eraEndYearByPlatform: ReadonlyMap<number, number>;
  /** IGDB id of the "homebrew" keyword, when it exists. */
  homebrewKeywordId: number | undefined;
  /** Light tier threshold (`GAME_CONFIG.catalogue.minRatingCount`). */
  minRatingCount: number;
  /** Unix seconds; games first released after this are not in the catalogue yet (D17). */
  now: number;
}

export type CatalogueTier = "complete" | "light";

/** Why a non-version game can't be in the catalogue, whatever its tier. */
export type BaseRejection =
  | "game_type"
  | "version"
  | "no_cover"
  | "no_release_date"
  | "unreleased"
  | "homebrew";

export function isHomebrew(game: Pick<IgdbGame, "keywords">, ctx: FilterContext): boolean {
  return ctx.homebrewKeywordId !== undefined && (game.keywords ?? []).includes(ctx.homebrewKeywordId);
}

/** The requirements every catalogue game meets on its own (D4, D17). */
export function baseRejection(game: IgdbGame, ctx: FilterContext): BaseRejection | null {
  if (isVersion(game)) return "version";
  if (!toCatalogueGameType(game.game_type)) return "game_type";
  if (!game.cover?.image_id) return "no_cover";
  if (game.first_release_date === undefined) return "no_release_date";
  if (game.first_release_date > ctx.now) return "unreleased";
  if (isHomebrew(game, ctx)) return "homebrew";
  return null;
}

const yearOf = (unixSeconds: number) => new Date(unixSeconds * 1000).getUTCFullYear();

/**
 * An official release on a complete-tier platform within that platform's commercial era: a dated release
 * whose status is absent (most older data) or one of the official statuses. Cancelled, alpha, beta and
 * early-access entries don't count.
 */
export function isOfficialEraRelease(release: IgdbReleaseDate, ctx: FilterContext): boolean {
  if (release.platform === undefined || release.date === undefined) return false;
  const endYear = ctx.eraEndYearByPlatform.get(release.platform);
  if (endYear === undefined) return false;
  if (release.status !== undefined && !OFFICIAL_RELEASE_STATUSES.has(release.status)) return false;
  return release.date <= ctx.now && yearOf(release.date) <= endYear;
}

export function hasOfficialEraRelease(game: Pick<IgdbGame, "release_dates">, ctx: FilterContext): boolean {
  return (game.release_dates ?? []).some((r) => isOfficialEraRelease(r, ctx));
}

/**
 * The tier of a game that passed `baseRejection`, given the versions folded into it (D4):
 * complete when it or one of its (non-homebrew) versions had an official era release on a complete-tier
 * platform — so an official N64 port makes its original count for N64 — otherwise light when it and its
 * versions together have enough IGDB ratings, otherwise not in the catalogue.
 */
export function classifyTier(
  game: IgdbGame,
  versions: readonly IgdbGame[],
  ctx: FilterContext,
): CatalogueTier | null {
  if (hasOfficialEraRelease(game, ctx)) return "complete";
  if (versions.some((v) => !isHomebrew(v, ctx) && hasOfficialEraRelease(v, ctx))) return "complete";
  if (combinedRatingCount(game, versions) >= ctx.minRatingCount) return "light";
  return null;
}

/**
 * Ratings of a game and its folded versions together. IGDB often puts most ratings on an edition or port
 * (e.g. Final Fantasy VII's international edition has 1,643, the Japanese original it folds into 11).
 */
export function combinedRatingCount(game: IgdbGame, versions: readonly IgdbGame[]): number {
  return [game, ...versions].reduce((sum, g) => sum + (g.total_rating_count ?? 0), 0);
}
