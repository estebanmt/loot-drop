import { GAME_CONFIG } from "@/config/game";
import { AGE_RATING_SCALES, type AgeRatingOrganization } from "@/lib/catalogue/age-ratings";
import { regionBit } from "@/lib/catalogue/release-dates";

import { Bitset } from "./bitset";
import {
  DEVELOPER_GROUPS,
  ENGINE_GROUPS,
  GAME_TYPE_GROUPS,
  TITLE_WORDS,
  WHOLE_WORD_TITLE_WORDS,
  EXCLUDED_ENGINES,
  EXCLUDED_PLATFORMS,
  GAME_MODE_PHRASES,
  GENRE_PHRASES,
  IGNORED_FOR_PLATFORM_COUNT,
  KEYWORD_GROUPS,
  matchesAny,
  PERSPECTIVE_PHRASES,
  PLATFORM_FAMILIES,
  PLATFORM_GROUPS,
  PLATFORM_LAUNCHES,
  PLATFORM_SEEDS,
  PUBLISHER_GROUPS,
  REGION_ONLY,
  SERIES_NAMES,
  THEME_PHRASES,
  type CompanyGroupSeed,
} from "./catalogue-seed";
import { CatalogueIndex, type FacetKind } from "./membership";
import {
  decadeLabel,
  decadePhrases,
  developerPhrases,
  enginePhrases,
  openRangePhrases,
  platformGroupPhrases,
  platformPhrases,
  publisherPhrases,
  rangePhrases,
  seriesPhrases,
  titleWordPhrases,
  withArticle,
  yearPhrases,
  type Phrases,
} from "./names";
import type { CatalogueSnapshot, Named, SnapshotPlatform } from "./snapshot";

/** One value of a facet ("platform: Nintendo 64", "decade: 1990s") and the catalogue games it holds. */
export interface FacetValue {
  /** Stable id, `kind:slug` ("platform:n64", "platform-year:ps2:2004" is `platformYear:ps2-2004`). */
  key: string;
  kind: FacetKind;
  slug: string;
  /** Short English label for dev tools. */
  label: string;
  phrases: Phrases;
  members: Bitset;
  /** `members.count()`, kept. */
  size: number;
}

export interface FacetOptions {
  /** Values with fewer games are dropped: no category built on them could reach a pool minimum. */
  minGames: number;
  /** Today (YYYY-MM-DD); bounds year and decade values. */
  asOf: string;
}

/**
 * Every facet value of the catalogue with at least `minGames` games. Order matters downstream: when two
 * categories hold exactly the same games, the one built from earlier values wins (so a curated group
 * beats a single company, and a franchise beats a collection with the same games).
 */
export function buildFacetValues(snapshot: CatalogueSnapshot, options: FacetOptions): FacetValue[] {
  const index = new CatalogueIndex(snapshot);
  const cfg = GAME_CONFIG.categories;
  const values: FacetValue[] = [];
  const add = (kind: FacetKind, slug: string, label: string, phrases: Phrases, members: Bitset) => {
    const size = members.count();
    if (size >= options.minGames) values.push({ key: `${kind}:${slug}`, kind, slug, label, phrases, members, size });
  };

  // ── Platforms ────────────────────────────────────────────────────────────────────────────────────────
  const platformBySlug = new Map(snapshot.platforms.map((p) => [p.slug, p]));
  const platformById = new Map(snapshot.platforms.map((p) => [p.id, p]));
  const idsOf = (slugs: readonly string[]) =>
    new Set(slugs.map((s) => platformBySlug.get(s)?.id).filter((id): id is number => id !== undefined));

  interface PlatformEntry {
    slug: string;
    ids: Set<number>;
    en: string;
    es: string;
    article: boolean;
    phrases: Phrases;
    /** "on the Nintendo 64" / "en Nintendo 64", after "released" ("in arcades" for arcades). */
    released: { en: string; es: string };
    /** "Nintendo 64" in "Nintendo 64 exclusives" ("arcade" for arcades). */
    enAdjective: string;
  }
  const platforms: PlatformEntry[] = [];
  const seeded = new Set<string>();
  for (const seed of PLATFORM_SEEDS) {
    const ids = idsOf(seed.igdb);
    seed.igdb.forEach((s) => seeded.add(s));
    if (!ids.size) continue;
    const first = platformBySlug.get(seed.igdb.find((s) => platformBySlug.has(s))!)!;
    const article = seed.article ?? isConsole(first);
    platforms.push({
      slug: seed.slug,
      ids,
      en: seed.en,
      es: seed.es,
      article,
      phrases: seed.phrases ?? platformPhrases({ en: seed.en, es: seed.es, article }),
      released: seed.released ?? { en: `on ${withArticle(seed.en, article)}`, es: `en ${seed.es}` },
      enAdjective: seed.enAdjective ?? seed.en,
    });
  }
  for (const p of snapshot.platforms) {
    if (seeded.has(p.slug) || EXCLUDED_PLATFORMS.has(p.slug) || IGNORED_FOR_PLATFORM_COUNT.has(p.slug)) continue;
    const article = isConsole(p);
    platforms.push({
      slug: p.slug,
      ids: new Set([p.id]),
      en: p.name,
      es: p.name,
      article,
      phrases: platformPhrases({ en: p.name, es: p.name, article }),
      released: { en: `on ${withArticle(p.name, article)}`, es: `en ${p.name}` },
      enAdjective: p.name,
    });
  }
  const platformSets = new Map(platforms.map((p) => [p.slug, index.onPlatforms(p.ids)]));
  for (const p of platforms) add("platform", p.slug, p.en, p.phrases, platformSets.get(p.slug)!);

  for (const group of PLATFORM_GROUPS) {
    const ids = idsOf(group.igdb);
    if (group.platformType !== undefined) {
      for (const p of snapshot.platforms) if (p.platformType === group.platformType) ids.add(p.id);
    }
    add("platformGroup", group.slug, group.en, platformGroupPhrases(group), index.onPlatforms(ids));
  }

  for (const family of snapshot.platformFamilies) {
    const name = PLATFORM_FAMILIES[family.slug];
    if (!name) continue;
    const ids = new Set(snapshot.platforms.filter((p) => p.familyId === family.id).map((p) => p.id));
    add("platformFamily", family.slug, name.en, platformGroupPhrases(name), index.onPlatforms(ids));
  }

  // Platform + year: "Games released on the PlayStation 2 in 2004" (the platform's release year).
  const lastYear = Number(options.asOf.slice(0, 4));
  for (const p of platforms) {
    if (platformSets.get(p.slug)!.count() < options.minGames) continue;
    const years = new Set(index.linksOn(p.ids).map((l) => Number(l.firstReleaseDate!.slice(0, 4))));
    for (const year of [...years].sort()) {
      if (year > lastYear) continue;
      const { en, es } = p.released;
      add(
        "platformYear",
        `${p.slug}-${year}`,
        `${p.en} ${year}`,
        {
          qualifier: { en: `released ${en} in ${year}`, es: `lanzad{o}s ${es} en ${year}` },
          alone: { en: `games released ${en} in ${year}`, es: `juegos lanzados ${es} en ${year}` },
        },
        index.onPlatformsInYear(p.ids, year),
      );
    }
  }

  // Launch titles.
  const launchWindow = cfg.launchTitleWindowDays;
  for (const p of platforms) {
    const launches = new Map<number, string[]>();
    for (const id of p.ids) {
      const slug = platformById.get(id)!.slug;
      if (PLATFORM_LAUNCHES[slug]) launches.set(id, PLATFORM_LAUNCHES[slug]);
    }
    if (!launches.size) continue;
    add(
      "launchTitle",
      p.slug,
      `${p.en} launch titles`,
      {
        qualifier: {
          en: `released at the launch of ${withArticle(p.en, p.article)}`,
          es: `lanzad{o}s junto con ${p.es}`,
        },
        alone: { en: `${p.en} launch titles`, es: `juegos de lanzamiento de ${p.es}` },
      },
      index.launchTitles(launches, launchWindow, cfg.launchTitleMaxAgeDays),
    );
  }

  // Exclusives and number of platforms: variants of one platform (NES and Famicom) count once, VR headsets
  // not at all.
  const countAs = new Map<number, string>();
  for (const p of platforms) for (const id of p.ids) countAs.set(id, p.slug);
  const ignored = idsOf([...IGNORED_FOR_PLATFORM_COUNT]);
  const counts = index.platformCounts(countAs, ignored);
  for (const p of platforms) {
    const on = platformSets.get(p.slug)!;
    if (on.count() < options.minGames) continue;
    const exclusive = new Bitset(index.size);
    for (const i of on) if (counts[i] === 1) exclusive.add(i);
    add(
      "exclusive",
      p.slug,
      `${p.en} exclusives`,
      {
        qualifier: { en: `exclusive to ${withArticle(p.en, p.article)}`, es: `exclusiv{o}s de ${p.es}` },
        alone: { en: `${p.enAdjective} exclusives`, es: `exclusivos de ${p.es}` },
      },
      exclusive,
    );
  }
  for (const n of cfg.platformCountAtLeast) {
    const set = new Bitset(index.size);
    counts.forEach((c, i) => c >= n && set.add(i));
    add(
      "platformCount",
      `${n}-plus`,
      `${n}+ platforms`,
      { qualifier: { en: `released on ${n} or more platforms`, es: `lanzad{o}s en ${n} o más plataformas` } },
      set,
    );
  }

  for (const region of REGION_ONLY) {
    add(
      "regionOnly",
      region.slug,
      `only in ${region.en}`,
      { qualifier: { en: `released only in ${region.en}`, es: `lanzad{o}s solo en ${region.es}` } },
      index.regionsOnly(regionBit(region.regionId)),
    );
  }

  // ── Companies ────────────────────────────────────────────────────────────────────────────────────────
  for (const role of ["developer", "publisher"] as const) {
    const groups = role === "developer" ? DEVELOPER_GROUPS : PUBLISHER_GROUPS;
    const phrases = role === "developer" ? developerPhrases : publisherPhrases;
    const groupSlugs = new Set(groups.map((g) => g.slug));
    for (const group of groups) {
      add(role, group.slug, group.name, phrases(group.name), index.byCompanies(matching(snapshot.companies, group), role));
    }
    for (const company of snapshot.companies) {
      if (groupSlugs.has(company.slug) || index.companyLinkCount(company.id) < options.minGames) continue;
      add(role, company.slug, company.name, phrases(company.name), index.byCompanies(new Set([company.id]), role));
    }
  }

  // ── Series ───────────────────────────────────────────────────────────────────────────────────────────
  const franchiseValues: FacetValue[] = [];
  for (const f of snapshot.franchises) {
    if (index.pairCount(snapshot.links.franchises, f.id) < options.minGames) continue;
    const before = values.length;
    const name = SERIES_NAMES[`franchise:${f.slug}`] ?? f.name;
    add("franchise", f.slug, name, seriesPhrases(name), index.fromPairs(snapshot.links.franchises, new Set([f.id])));
    if (values.length > before) franchiseValues.push(values[values.length - 1]);
  }
  // A collection that is nearly the same set as a franchise ("Castlevania" twice) is left out.
  for (const c of snapshot.collections) {
    if (index.pairCount(snapshot.links.collections, c.id) < options.minGames) continue;
    const members = index.fromPairs(snapshot.links.collections, new Set([c.id]));
    const size = members.count();
    const twin = franchiseValues.some((f) => {
      const shared = f.members.andCount(members);
      return shared >= cfg.maxPartOverlap * size && shared >= cfg.maxPartOverlap * f.size;
    });
    const name = SERIES_NAMES[`collection:${c.slug}`] ?? c.name;
    if (!twin) add("collection", c.slug, name, seriesPhrases(name), members);
  }

  // ── Genres, themes, modes, perspectives, keywords ────────────────────────────────────────────────────
  const curated = (kind: FacetKind, refs: Named[], pairs: CatalogueSnapshot["links"]["genres"], table: Record<string, Phrases>) => {
    for (const ref of refs) {
      const phrases = table[ref.slug];
      if (phrases) add(kind, ref.slug, ref.name, phrases, index.fromPairs(pairs, new Set([ref.id])));
    }
  };
  curated("genre", snapshot.genres, snapshot.links.genres, GENRE_PHRASES);
  curated("theme", snapshot.themes, snapshot.links.themes, THEME_PHRASES);
  curated("gameMode", snapshot.gameModes, snapshot.links.gameModes, GAME_MODE_PHRASES);
  curated("perspective", snapshot.playerPerspectives, snapshot.links.playerPerspectives, PERSPECTIVE_PHRASES);

  const keywordBySlug = new Map(snapshot.keywords.map((k) => [k.slug, k.id]));
  for (const group of KEYWORD_GROUPS) {
    const ids = new Set(group.keywords.map((s) => keywordBySlug.get(s)).filter((id): id is number => id !== undefined));
    add("keyword", group.slug, group.slug, group.phrases, index.fromPairs(snapshot.links.keywords, ids));
  }

  // ── Engines ──────────────────────────────────────────────────────────────────────────────────────────
  const groupedEngineSlugs = new Set(ENGINE_GROUPS.map((g) => g.slug));
  for (const group of ENGINE_GROUPS) {
    add("engine", group.slug, group.name, enginePhrases(group.name), index.fromPairs(snapshot.links.gameEngines, matching(snapshot.gameEngines, group)));
  }
  for (const engine of snapshot.gameEngines) {
    if (groupedEngineSlugs.has(engine.slug) || matchesAny(engine.slug, EXCLUDED_ENGINES)) continue;
    if (index.pairCount(snapshot.links.gameEngines, engine.id) < options.minGames) continue;
    add("engine", engine.slug, engine.name, enginePhrases(engine.name), index.fromPairs(snapshot.links.gameEngines, new Set([engine.id])));
  }

  // ── Release years ────────────────────────────────────────────────────────────────────────────────────
  for (let decade = Math.floor(cfg.firstYear / 10) * 10; decade <= lastYear; decade += 10) {
    add("decade", String(decade), `${decade}s (${decadeLabel(decade).es})`, decadePhrases(decade), index.releasedBetween(decade, decade + 9));
  }
  const span = cfg.rangeYears;
  let from = Math.ceil(cfg.firstYear / span) * span;
  for (; from + span - 1 <= lastYear; from += span) {
    add("range", `${from}-${from + span - 1}`, `${from}–${from + span - 1}`, rangePhrases(from, from + span - 1), index.releasedBetween(from, from + span - 1));
  }
  // The span still under way is open-ended: "released in 2025 or later" (D39).
  if (from <= lastYear) add("range", `${from}-plus`, `${from}+`, openRangePhrases(from), index.releasedBetween(from, lastYear));

  // ── Game types ───────────────────────────────────────────────────────────────────────────────────────
  for (const group of GAME_TYPE_GROUPS) {
    const types = new Set(group.types);
    const members = new Bitset(index.size);
    snapshot.games.forEach((g, i) => types.has(g.gameType) && members.add(i));
    add("gameType", group.slug, group.phrases.head!.en, group.phrases, members);
  }

  // ── Words in the title (D40) ─────────────────────────────────────────────────────────────────────────
  for (const word of TITLE_WORDS) {
    // A word of the title starts with it: "Dark" matches Darksiders, "King" doesn't match Walking. Whole-word
    // ones match the word or its plural only ("War", "Wars").
    const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = new RegExp(WHOLE_WORD_TITLE_WORDS.has(word) ? `\\b${escaped}s?\\b` : `\\b${escaped}`, "i");
    const members = new Bitset(index.size);
    snapshot.games.forEach((g, i) => pattern.test(g.name) && members.add(i));
    add("titleWord", word.toLowerCase(), `“${word}” in the title`, titleWordPhrases(word), members);
  }
  for (let year = cfg.firstYear; year <= lastYear; year++) {
    add("year", String(year), String(year), yearPhrases(year), index.releasedBetween(year, year));
  }

  // ── Age ratings and scores ───────────────────────────────────────────────────────────────────────────
  for (const [organization, scale] of Object.entries(AGE_RATING_SCALES) as [AgeRatingOrganization, readonly string[]][]) {
    for (const rating of scale) {
      add("ageRating", `${organization.toLowerCase()}-${rating.toLowerCase().replace("+", "-plus")}`, `${organization} ${rating}`, ageRatingPhrases(organization, rating), index.ratedBy(organization, rating));
    }
  }
  const minRatings = cfg.scoreMinRatings;
  for (const n of cfg.scoreAtLeast) {
    add("score", `${n}-plus`, `score ≥ ${n}`, { qualifier: { en: `with a score of ${n} or more`, es: `con nota de ${n} o más` } }, index.scored({ atLeast: n, minRatings }));
  }
  for (const n of cfg.scoreBelow) {
    add("score", `below-${n}`, `score < ${n}`, { qualifier: { en: `with a score below ${n}`, es: `con nota menor a ${n}` } }, index.scored({ below: n, minRatings }));
  }

  return values;
}

/** Consoles and handhelds take "the" in English ("released on the Sega Saturn"). */
const isConsole = (p: Pick<SnapshotPlatform, "platformType">) => p.platformType === 1 || p.platformType === 5;

const matching = (refs: readonly Named[], group: CompanyGroupSeed) =>
  new Set(refs.filter((r) => matchesAny(r.slug, group.companies)).map((r) => r.id));

export function ageRatingPhrases(organization: AgeRatingOrganization, rating: string): Phrases {
  return organization === "ESRB"
    ? { qualifier: { en: `rated ${rating} by the ESRB`, es: `con clasificación ${rating} de la ESRB` } }
    : { qualifier: { en: `rated ${organization} ${rating}`, es: `con clasificación ${organization} ${rating}` } };
}
