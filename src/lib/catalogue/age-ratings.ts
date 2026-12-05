import type { IgdbGame } from "@/lib/igdb/types";

/**
 * Age ratings Loot Drop keeps (D6): ESRB, PEGI and CERO, one rating per organization and game.
 *
 * IGDB's current schema (since 2025) gives each `age_ratings` entry an `organization` and a
 * `rating_category`; both are ids into `age_rating_organizations` / `age_rating_categories`, which the sync
 * fetches so this module never hard-codes IGDB ids. Each organization's ratings are listed from least to
 * most restrictive; anything else IGDB returns (e.g. ESRB "RP", rating pending) is not a rating and is
 * dropped.
 */
export const AGE_RATING_SCALES = {
  ESRB: ["EC", "E", "E10+", "T", "M", "AO"],
  PEGI: ["3", "7", "12", "16", "18"],
  CERO: ["A", "B", "C", "D", "Z"],
} as const satisfies Record<string, readonly string[]>;

export type AgeRatingOrganization = keyof typeof AGE_RATING_SCALES;
export const AGE_RATING_ORGANIZATIONS = Object.keys(AGE_RATING_SCALES) as AgeRatingOrganization[];

export interface AgeRatingRow {
  gameId: number;
  organization: AgeRatingOrganization;
  rating: string;
}

/** An IGDB `age_rating_categories` row resolved to its organization's name. */
export interface AgeRatingCategory {
  organization: string;
  rating: string;
}

export const isAgeRatingOrganization = (name: string): name is AgeRatingOrganization =>
  Object.hasOwn(AGE_RATING_SCALES, name);

/** Position of a rating on its organization's scale, or -1 when it isn't a kept rating. */
export function ratingRank(organization: AgeRatingOrganization, rating: string): number {
  return (AGE_RATING_SCALES[organization] as readonly string[]).indexOf(rating);
}

/** The kept ratings among one game's IGDB `age_ratings`, by organization (strictest wins on duplicates). */
function strictestByOrganization(
  game: Pick<IgdbGame, "age_ratings">,
  categories: ReadonlyMap<number, AgeRatingCategory>,
): Map<AgeRatingOrganization, string> {
  const result = new Map<AgeRatingOrganization, string>();
  for (const entry of game.age_ratings ?? []) {
    if (entry.rating_category === undefined) continue;
    const category = categories.get(entry.rating_category);
    if (!category || !isAgeRatingOrganization(category.organization)) continue;
    const organization = category.organization;
    if (ratingRank(organization, category.rating) < 0) continue;
    const current = result.get(organization);
    if (current === undefined || ratingRank(organization, category.rating) > ratingRank(organization, current)) {
      result.set(organization, category.rating);
    }
  }
  return result;
}

/**
 * One rating per organization for a catalogue game. The game's own rating wins; when it has none from an
 * organization, its folded versions' rating is used (Final Fantasy VII's ratings all sit on its
 * international edition). Several ratings from one source (re-ratings, re-releases) resolve to the
 * strictest.
 */
export function mapAgeRatings(
  game: Pick<IgdbGame, "id" | "age_ratings">,
  folded: readonly Pick<IgdbGame, "age_ratings">[],
  categories: ReadonlyMap<number, AgeRatingCategory>,
): AgeRatingRow[] {
  const own = strictestByOrganization(game, categories);
  const fromVersions = strictestByOrganization(
    { age_ratings: folded.flatMap((v) => v.age_ratings ?? []) },
    categories,
  );
  return AGE_RATING_ORGANIZATIONS.flatMap((organization) => {
    const rating = own.get(organization) ?? fromVersions.get(organization);
    return rating === undefined ? [] : [{ gameId: game.id, organization, rating }];
  });
}
