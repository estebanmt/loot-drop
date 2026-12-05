import type { IgdbGame, IgdbReleaseDate } from "@/lib/igdb/types";

/**
 * IGDB `release_date_regions` ids (https://api-docs.igdb.com/#release-date-region). A platform's regions are
 * stored as a bitmask: region id `n` is bit `n - 1`, so "Japan only" is `regionMask([5])`.
 */
export const RELEASE_REGION = {
  europe: 1,
  northAmerica: 2,
  australia: 3,
  newZealand: 4,
  japan: 5,
  china: 6,
  asia: 7,
  worldwide: 8,
  korea: 9,
  brazil: 10,
} as const;

export type ReleaseRegion = keyof typeof RELEASE_REGION;

/** Short labels for dev tools and logs. */
export const REGION_CODES: Record<ReleaseRegion, string> = {
  europe: "EU",
  northAmerica: "NA",
  australia: "AU",
  newZealand: "NZ",
  japan: "JP",
  china: "CN",
  asia: "Asia",
  worldwide: "WW",
  korea: "KR",
  brazil: "BR",
};

/** Highest region id a `smallint` mask can hold (bit 14; bit 15 is the sign). */
const MAX_REGION_ID = 15;

/** IGDB release_date_statuses that count as an official release. Absent status (most older data) counts too. */
export const OFFICIAL_RELEASE_STATUSES: ReadonlySet<number> = new Set([
  6, // Full Release
  4, // Offline (released, later delisted)
  34, // Advanced Access (released to pre-order buyers)
]);

export const regionBit = (regionId: number): number =>
  Number.isInteger(regionId) && regionId >= 1 && regionId <= MAX_REGION_ID ? 1 << (regionId - 1) : 0;

export const regionMask = (regionIds: Iterable<number>): number => {
  let mask = 0;
  for (const id of regionIds) mask |= regionBit(id);
  return mask;
};

/** Region names in a mask, in IGDB id order (unknown bits are ignored). */
export function decodeRegions(mask: number): ReleaseRegion[] {
  return (Object.entries(RELEASE_REGION) as [ReleaseRegion, number][])
    .filter(([, id]) => mask & regionBit(id))
    .map(([name]) => name);
}

/** A dated release, already out (`date <= now`), with an absent or official status. */
export function isOfficialRelease(release: IgdbReleaseDate, now: number): boolean {
  if (release.date === undefined || release.date > now) return false;
  return release.status === undefined || OFFICIAL_RELEASE_STATUSES.has(release.status);
}

export interface PlatformRelease {
  /** First official release on the platform, YYYY-MM-DD (UTC); null when IGDB has no dated official one. */
  firstReleaseDate: string | null;
  /** Regions of the official releases on the platform (`regionMask`). 0 when none or unknown. */
  regions: number;
}

const toIsoDate = (unixSeconds: number) => new Date(unixSeconds * 1000).toISOString().slice(0, 10);

/**
 * Compacts IGDB `release_dates` into one entry per platform: the first official release date and the
 * regions it reached. Releases of a game and of every version folded into it count together, on every
 * platform: IGDB often files a game's western releases under an edition (Final Fantasy VII's NA and EU
 * PlayStation releases sit on its international edition; the original only has the Japanese one), so
 * using only the game's own releases would make it look Japan-only.
 */
export function compactReleases(games: readonly Pick<IgdbGame, "release_dates">[], now: number) {
  const byPlatform = new Map<number, { first: number | undefined; regions: number }>();
  for (const game of games) {
    for (const release of game.release_dates ?? []) {
      if (release.platform === undefined || !isOfficialRelease(release, now)) continue;
      const entry = byPlatform.get(release.platform) ?? { first: undefined, regions: 0 };
      if (entry.first === undefined || release.date! < entry.first) entry.first = release.date;
      if (release.release_region !== undefined) entry.regions |= regionBit(release.release_region);
      byPlatform.set(release.platform, entry);
    }
  }
  const result = new Map<number, PlatformRelease>();
  for (const [platform, { first, regions }] of byPlatform) {
    result.set(platform, { firstReleaseDate: first === undefined ? null : toIsoDate(first), regions });
  }
  return result;
}

/** What a platform link gets when none of its game's releases are on that platform. */
export const NO_RELEASE: PlatformRelease = { firstReleaseDate: null, regions: 0 };
