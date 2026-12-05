// Small hand-made IGDB records for the catalogue tests (no network).
import type { IgdbGame, IgdbReleaseDate } from "@/lib/igdb/types";

import type { FilterContext } from "./filter";

export const N64 = 4;
export const PC = 6;
export const PS4 = 48;
export const HOMEBREW = 1617;

/** Unix seconds at 00:00 UTC on 1 January of `year` (+ `days`). */
export const at = (year: number, days = 0) => Date.UTC(year, 0, 1 + days) / 1000;

export const ctx: FilterContext = {
  eraEndYearByPlatform: new Map([[N64, 2002]]),
  homebrewKeywordId: HOMEBREW,
  minRatingCount: 3,
  now: at(2026, 337), // 2026-12-04
};

/** An IGDB release on `platform`, dated day 100 of `year` (+ `days`), optionally with status and region. */
export const release = (
  platform: number,
  year: number,
  status?: number,
  region?: number,
  days = 0,
): IgdbReleaseDate => ({
  id: platform * 10_000 + year,
  platform,
  date: at(year, 100 + days),
  status,
  release_region: region,
});

/** IGDB release_date_regions ids. */
export const EU = 1;
export const NA = 2;
export const JP = 5;
export const WW = 8;

let nextId = 1000;
/** A catalogue-ready main game unless overridden. */
export function game(overrides: Partial<IgdbGame> = {}): IgdbGame {
  const id = overrides.id ?? nextId++;
  return {
    id,
    name: `Game ${id}`,
    slug: `game-${id}`,
    game_type: 0,
    cover: { id, image_id: `co${id}` },
    first_release_date: at(1998, 50),
    total_rating_count: 0,
    ...overrides,
  };
}

/** A port (IGDB game type 11) of `parent`. */
export function port(parent: number, overrides: Partial<IgdbGame> = {}): IgdbGame {
  const id = overrides.id ?? nextId++;
  return { id, name: `Port ${id}`, game_type: 11, parent_game: parent, ...overrides };
}
