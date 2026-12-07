import type { AgeRatingOrganization } from "@/lib/catalogue/age-ratings";

import { Bitset } from "./bitset";
import type { CatalogueSnapshot, CompanyLink, Pair, PlatformLink } from "./snapshot";

/**
 * Which data counts for each facet kind (PLAN.md step 6). "versions": the game's own data plus what its
 * folded ports and editions bring (D5); "game": only the game's own data.
 *
 * - Platforms (and everything derived from them) count folded versions: Final Fantasy VII is a PC game
 *   because its PC port folds into it. Only links with a first release date count (D26): an undated link is
 *   usually a platform IGDB lists in error.
 * - Developer counts the game's own developers only: a port's developer is a porting studio, stored apart.
 * - Publisher counts versions too: the publisher of a game's European release still published it.
 * - Franchise, collection, engine and the release year are the game's own.
 * - Genre, theme, game mode, perspective and keyword: the catalogue stores the game's own (step 3), which in
 *   practice match its editions'.
 * - Age ratings and the score already merge versions in the catalogue (D21, D23).
 */
export const VERSION_SCOPE = {
  platform: "versions",
  platformGroup: "versions",
  platformFamily: "versions",
  platformYear: "versions",
  launchTitle: "versions",
  exclusive: "versions",
  platformCount: "versions",
  regionOnly: "versions",
  developer: "game",
  publisher: "versions",
  franchise: "game",
  collection: "game",
  genre: "game",
  theme: "game",
  keyword: "game",
  gameMode: "game",
  perspective: "game",
  engine: "game",
  year: "game",
  decade: "game",
  range: "game",
  gameType: "game",
  titleWord: "game",
  ageRating: "versions",
  score: "versions",
} as const;

export type FacetKind = keyof typeof VERSION_SCOPE;
export const FACET_KINDS = Object.keys(VERSION_SCOPE) as FacetKind[];

const DAY_MS = 86_400_000;

/** The catalogue's games numbered 0…n−1, with helpers that turn facet data into member sets. */
export class CatalogueIndex {
  readonly size: number;
  private readonly indexOf = new Map<number, number>();
  /** Platform links with a first release date (D26), by game index. */
  readonly datedLinks: (PlatformLink & { index: number })[];

  constructor(readonly snapshot: CatalogueSnapshot) {
    snapshot.games.forEach((g, i) => this.indexOf.set(g.id, i));
    this.size = snapshot.games.length;
    this.datedLinks = snapshot.platformLinks
      .filter((l) => l.firstReleaseDate !== null && this.indexOf.has(l.gameId))
      .map((l) => ({ ...l, index: this.indexOf.get(l.gameId)! }));
  }

  private linksByPlatform?: Map<number, (PlatformLink & { index: number })[]>;

  /** Dated links of the given platforms. */
  linksOn(platformIds: ReadonlySet<number>): (PlatformLink & { index: number })[] {
    if (!this.linksByPlatform) {
      this.linksByPlatform = new Map();
      for (const l of this.datedLinks) {
        const list = this.linksByPlatform.get(l.platformId);
        if (list) list.push(l);
        else this.linksByPlatform.set(l.platformId, [l]);
      }
    }
    return [...platformIds].flatMap((id) => this.linksByPlatform!.get(id) ?? []);
  }

  index(gameId: number): number | undefined {
    return this.indexOf.get(gameId);
  }

  /** The set of the given game ids that are in the catalogue. */
  set(gameIds: Iterable<number>): Bitset {
    const set = new Bitset(this.size);
    for (const id of gameIds) {
      const i = this.indexOf.get(id);
      if (i !== undefined) set.add(i);
    }
    return set;
  }

  private readonly pairIndexes = new WeakMap<readonly Pair[], Map<number, number[]>>();

  private pairIndex(pairs: readonly Pair[]): Map<number, number[]> {
    let byOther = this.pairIndexes.get(pairs);
    if (!byOther) {
      byOther = new Map();
      for (const [gameId, other] of pairs) {
        const list = byOther.get(other);
        if (list) list.push(gameId);
        else byOther.set(other, [gameId]);
      }
      this.pairIndexes.set(pairs, byOther);
    }
    return byOther;
  }

  /** Upper bound of `fromPairs(pairs, {id}).count()`, without building the set. */
  pairCount(pairs: readonly Pair[], id: number): number {
    return this.pairIndex(pairs).get(id)?.length ?? 0;
  }

  /** Games linked to one of `ids` in a link table (genres, franchises…). */
  fromPairs(pairs: readonly Pair[], ids: ReadonlySet<number>): Bitset {
    const byOther = this.pairIndex(pairs);
    const set = new Bitset(this.size);
    for (const id of ids) {
      for (const gameId of byOther.get(id) ?? []) {
        const i = this.indexOf.get(gameId);
        if (i !== undefined) set.add(i);
      }
    }
    return set;
  }

  /** Games released (dated link) on one of `platformIds`, by the game itself or one of its versions. */
  onPlatforms(platformIds: ReadonlySet<number>): Bitset {
    const set = new Bitset(this.size);
    for (const l of this.linksOn(platformIds)) set.add(l.index);
    return set;
  }

  /** Games first released on one of `platformIds` in `year` (the platform's release, not the game's). */
  onPlatformsInYear(platformIds: ReadonlySet<number>, year: number): Bitset {
    const set = new Bitset(this.size);
    const prefix = String(year);
    for (const l of this.linksOn(platformIds)) if (l.firstReleaseDate!.startsWith(prefix)) set.add(l.index);
    return set;
  }

  /**
   * Launch titles: games first released on a platform within `windowDays` after one of its regional launches
   * (`launches`: platform id → YYYY-MM-DD dates), and themselves at most `maxAgeDays` older than the
   * platform's first launch (a Virtual Console re-release or a late port of an old game isn't a launch title).
   */
  launchTitles(launches: ReadonlyMap<number, readonly string[]>, windowDays: number, maxAgeDays: number): Bitset {
    const set = new Bitset(this.size);
    const firstLaunch = Math.min(...[...launches.values()].flat().map((d) => Date.parse(d)));
    for (const l of this.datedLinks) {
      const dates = launches.get(l.platformId);
      if (!dates) continue;
      if (Date.parse(this.snapshot.games[l.index].firstReleaseDate) < firstLaunch - maxAgeDays * DAY_MS) continue;
      const released = Date.parse(l.firstReleaseDate!);
      if (dates.some((d) => released >= Date.parse(d) && released <= Date.parse(d) + windowDays * DAY_MS)) {
        set.add(l.index);
      }
    }
    return set;
  }

  /**
   * How many distinct platforms each game was released on, counting platforms that share a `countAs` key
   * once (NES and Famicom) and skipping `ignored` ones (VR headsets).
   */
  platformCounts(countAs: ReadonlyMap<number, string>, ignored: ReadonlySet<number>): Uint16Array {
    const seen = new Map<number, Set<string>>();
    for (const l of this.datedLinks) {
      if (ignored.has(l.platformId)) continue;
      const key = countAs.get(l.platformId) ?? String(l.platformId);
      const keys = seen.get(l.index) ?? new Set<string>();
      keys.add(key);
      seen.set(l.index, keys);
    }
    const counts = new Uint16Array(this.size);
    for (const [index, keys] of seen) counts[index] = keys.size;
    return counts;
  }

  /** Games whose every dated release is in exactly the regions of `mask` (a link with no region data disqualifies). */
  regionsOnly(mask: number): Bitset {
    const union = new Int32Array(this.size);
    const unknown = new Uint8Array(this.size);
    for (const l of this.datedLinks) {
      if (l.regions === 0) unknown[l.index] = 1;
      union[l.index] |= l.regions;
    }
    const set = new Bitset(this.size);
    for (let i = 0; i < this.size; i++) if (!unknown[i] && union[i] === mask) set.add(i);
    return set;
  }

  private companyIndex?: Map<number, CompanyLink[]>;

  private companyLinksOf(companyId: number): CompanyLink[] {
    if (!this.companyIndex) {
      this.companyIndex = new Map();
      for (const c of this.snapshot.companyLinks) {
        const list = this.companyIndex.get(c.companyId);
        if (list) list.push(c);
        else this.companyIndex.set(c.companyId, [c]);
      }
    }
    return this.companyIndex.get(companyId) ?? [];
  }

  /** Upper bound of a single company's `byCompanies` size, without building the set. */
  companyLinkCount(companyId: number): number {
    return this.companyLinksOf(companyId).length;
  }

  /** Games a company developed (own data only) or published (own or a version's). */
  byCompanies(companyIds: ReadonlySet<number>, role: "developer" | "publisher"): Bitset {
    const set = new Bitset(this.size);
    for (const id of companyIds) {
      for (const c of this.companyLinksOf(id)) {
        if (role === "developer" ? !c.developer || c.viaVersion : !c.publisher) continue;
        const i = this.indexOf.get(c.gameId);
        if (i !== undefined) set.add(i);
      }
    }
    return set;
  }

  /** Games whose own first release falls in `from`…`to` (inclusive; null is open). */
  releasedBetween(from: number | null, to: number | null): Bitset {
    const set = new Bitset(this.size);
    this.snapshot.games.forEach((g, i) => {
      if ((from === null || g.releaseYear >= from) && (to === null || g.releaseYear <= to)) set.add(i);
    });
    return set;
  }

  ratedBy(organization: AgeRatingOrganization, rating: string): Bitset {
    return this.set(
      this.snapshot.ageRatings.filter((r) => r.organization === organization && r.rating === rating).map((r) => r.gameId),
    );
  }

  /** Games with at least `minRatings` ratings and a score ≥ `atLeast` (or < `below`). */
  scored({ atLeast, below, minRatings }: { atLeast?: number; below?: number; minRatings: number }): Bitset {
    const set = new Bitset(this.size);
    this.snapshot.games.forEach((g, i) => {
      if (g.totalRating === null || g.totalRatingCount < minRatings) return;
      if (atLeast !== undefined && g.totalRating < atLeast) return;
      if (below !== undefined && g.totalRating >= below) return;
      set.add(i);
    });
    return set;
  }
}
