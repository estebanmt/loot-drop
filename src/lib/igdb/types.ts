// Shapes of the IGDB v4 responses we request. Only the fields we ask for are typed;
// IGDB omits empty fields, so almost everything is optional.

export interface IgdbNamedEntity {
  id: number;
  name: string;
  slug?: string;
}

export interface IgdbPlatform extends IgdbNamedEntity {
  abbreviation?: string;
  generation?: number;
  /** 1 console, 2 arcade, 3 platform, 4 operating system, 5 portable console, 6 computer. */
  platform_type?: number;
  platform_family?: number;
}

export interface IgdbInvolvedCompany {
  id: number;
  company?: number;
  developer?: boolean;
  publisher?: boolean;
  porting?: boolean;
}

export interface IgdbReleaseDate {
  id: number;
  platform?: number;
  /** Unix seconds; absent for "TBD" entries. */
  date?: number;
  /** IGDB release_date_statuses id (6 = Full Release, 5 = Cancelled, …); absent on most older data. */
  status?: number;
  /** IGDB release_date_regions id (1 Europe, 2 North America, 5 Japan, 8 Worldwide, …). */
  release_region?: number;
}

export interface IgdbGame {
  id: number;
  name: string;
  slug?: string;
  game_type?: number;
  parent_game?: number;
  version_parent?: number;
  ports?: number[];
  expanded_games?: number[];
  cover?: { id: number; image_id?: string };
  first_release_date?: number; // unix seconds
  total_rating?: number;
  total_rating_count?: number;
  updated_at?: number; // unix seconds
  platforms?: number[];
  genres?: number[];
  themes?: number[];
  game_modes?: number[];
  player_perspectives?: number[];
  franchise?: number;
  franchises?: number[];
  game_engines?: number[];
  keywords?: number[];
  involved_companies?: IgdbInvolvedCompany[];
  alternative_names?: { id: number; name?: string }[];
  game_localizations?: { id: number; name?: string }[];
  release_dates?: IgdbReleaseDate[];
  /** IGDB collections (series) the game belongs to. */
  collections?: number[];
  age_ratings?: IgdbAgeRating[];
}

/** Current IGDB schema: ids into `age_rating_organizations` and `age_rating_categories`. */
export interface IgdbAgeRating {
  id: number;
  organization?: number;
  rating_category?: number;
}

export interface IgdbAgeRatingCategory {
  id: number;
  rating: string;
  organization: number;
}

export interface IgdbPopularityPrimitive {
  id: number;
  game_id: number;
  popularity_type: number;
  value: number;
}
