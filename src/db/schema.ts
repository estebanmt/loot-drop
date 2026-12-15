import { sql } from "drizzle-orm";
import {
  boolean,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  primaryKey,
  real,
  serial,
  smallint,
  text,
  pgSchema,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

import { DB_SCHEMA } from "./constants";

// Column names are declared in camelCase and mapped to snake_case via `casing: "snake_case"`.
// Every table lives in the `loot_drop` schema; game-grid's `public` tables are never declared here.
export const lootDrop = pgSchema(DB_SCHEMA);

const updatedAt = timestamp({ withTimezone: true })
  .notNull()
  .defaultNow()
  .$onUpdate(() => new Date());

/** Small key/value table for app-level facts. */
export const appMeta = lootDrop.table("app_meta", {
  key: text().primaryKey(),
  value: text().notNull(),
  updatedAt,
});

// ─────────────────────────────────────────────────────────────────────────────
// Catalogue: Loot Drop's own copy of IGDB data (D3–D6). Primary keys are IGDB ids.
// ─────────────────────────────────────────────────────────────────────────────

export const gameTypeEnum = lootDrop.enum("game_type", [
  "main_game",
  "expansion",
  "standalone_expansion",
  "remake",
  "remaster",
]);

/** Complete: official release on a generation ≤ 7 console or handheld; light: 3+ IGDB ratings (D4). */
export const catalogueTierEnum = lootDrop.enum("catalogue_tier", ["complete", "light"]);

export const aliasSourceEnum = lootDrop.enum("alias_source", ["alternative_name", "localization", "version"]);

export const syncStatusEnum = lootDrop.enum("sync_status", ["running", "success", "failed"]);

/** Age-rating boards kept (D6); ratings are their own labels ("M", "18", "Z"). */
export const ageRatingOrganizationEnum = lootDrop.enum("age_rating_organization", ["ESRB", "PEGI", "CERO"]);

const namedEntity = {
  id: integer().primaryKey(),
  name: text().notNull(),
  slug: text().notNull(),
};

export const platformFamilies = lootDrop.table("platform_families", namedEntity);

export const platforms = lootDrop.table("platforms", {
  ...namedEntity,
  abbreviation: text(),
  generation: smallint(),
  /** IGDB platform_type: 1 console, 2 arcade, 3 platform, 4 operating system, 5 portable console, 6 computer. */
  platformType: smallint(),
  platformFamilyId: integer().references(() => platformFamilies.id, { onDelete: "set null" }),
});

export const genres = lootDrop.table("genres", namedEntity);
export const themes = lootDrop.table("themes", namedEntity);
export const gameModes = lootDrop.table("game_modes", namedEntity);
export const playerPerspectives = lootDrop.table("player_perspectives", namedEntity);
export const franchises = lootDrop.table("franchises", namedEntity);
export const companies = lootDrop.table("companies", namedEntity);
export const gameEngines = lootDrop.table("game_engines", namedEntity);
/** Curated keywords only (`src/lib/catalogue/keywords.ts`). */
export const keywords = lootDrop.table("keywords", namedEntity);
/** IGDB collections (series) with at least two catalogue games (`src/lib/catalogue/collections.ts`). */
export const collections = lootDrop.table("collections", namedEntity);

export const games = lootDrop.table(
  "games",
  {
    id: integer().primaryKey(),
    name: text().notNull(),
    slug: text().notNull(),
    gameType: gameTypeEnum().notNull(),
    /** Remakes/remasters: their original; expansions: their base game. Not a foreign key. */
    parentGameId: integer(),
    coverImageId: text().notNull(),
    firstReleaseDate: date({ mode: "string" }).notNull(),
    releaseYear: smallint().notNull(),
    totalRating: real(),
    totalRatingCount: integer().notNull().default(0),
    /** IGDB popularity "Played" (type 4); feeds the popularity prior (D7). */
    played: real(),
    tier: catalogueTierEnum().notNull(),
    igdbUpdatedAt: timestamp({ withTimezone: true }),
    updatedAt,
  },
  (t) => [
    index("games_name_trgm_idx").using("gin", t.name.op("gin_trgm_ops")),
    index("games_release_year_idx").on(t.releaseYear),
  ],
);

/** Extra searchable names: IGDB alternative names, localizations, and names of folded versions (D5). */
export const gameAliases = lootDrop.table(
  "game_aliases",
  {
    gameId: integer()
      .notNull()
      .references(() => games.id, { onDelete: "cascade" }),
    name: text().notNull(),
    source: aliasSourceEnum().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.gameId, t.name] }),
    index("game_aliases_name_trgm_idx").using("gin", t.name.op("gin_trgm_ops")),
  ],
);

export const gamePlatforms = lootDrop.table(
  "game_platforms",
  {
    gameId: integer()
      .notNull()
      .references(() => games.id, { onDelete: "cascade" }),
    platformId: integer()
      .notNull()
      .references(() => platforms.id, { onDelete: "cascade" }),
    /** Only a folded port or edition reached this platform. */
    viaVersion: boolean().notNull().default(false),
    /** First official release on this platform, from the game and its folded versions; null when undated. */
    firstReleaseDate: date({ mode: "string" }),
    /** Regions of those releases as a bitmask: IGDB release_region id n is bit n − 1 (`release-dates.ts`). */
    regions: smallint().notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.gameId, t.platformId] }), index().on(t.platformId)],
);

export const gameCompanies = lootDrop.table(
  "game_companies",
  {
    gameId: integer()
      .notNull()
      .references(() => games.id, { onDelete: "cascade" }),
    companyId: integer()
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    developer: boolean().notNull().default(false),
    publisher: boolean().notNull().default(false),
    porting: boolean().notNull().default(false),
    /** The company only worked on a folded port or edition. */
    viaVersion: boolean().notNull().default(false),
  },
  (t) => [primaryKey({ columns: [t.gameId, t.companyId] }), index().on(t.companyId)],
);

// Simple many-to-many links, each with the reverse index used by category queries.
export const gameGenres = lootDrop.table(
  "game_genres",
  {
    gameId: integer()
      .notNull()
      .references(() => games.id, { onDelete: "cascade" }),
    genreId: integer()
      .notNull()
      .references(() => genres.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.gameId, t.genreId] }), index().on(t.genreId)],
);

export const gameThemes = lootDrop.table(
  "game_themes",
  {
    gameId: integer()
      .notNull()
      .references(() => games.id, { onDelete: "cascade" }),
    themeId: integer()
      .notNull()
      .references(() => themes.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.gameId, t.themeId] }), index().on(t.themeId)],
);

export const gameGameModes = lootDrop.table(
  "game_game_modes",
  {
    gameId: integer()
      .notNull()
      .references(() => games.id, { onDelete: "cascade" }),
    gameModeId: integer()
      .notNull()
      .references(() => gameModes.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.gameId, t.gameModeId] }), index().on(t.gameModeId)],
);

export const gamePlayerPerspectives = lootDrop.table(
  "game_player_perspectives",
  {
    gameId: integer()
      .notNull()
      .references(() => games.id, { onDelete: "cascade" }),
    playerPerspectiveId: integer()
      .notNull()
      .references(() => playerPerspectives.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.gameId, t.playerPerspectiveId] }), index().on(t.playerPerspectiveId)],
);

export const gameFranchises = lootDrop.table(
  "game_franchises",
  {
    gameId: integer()
      .notNull()
      .references(() => games.id, { onDelete: "cascade" }),
    franchiseId: integer()
      .notNull()
      .references(() => franchises.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.gameId, t.franchiseId] }), index().on(t.franchiseId)],
);

export const gameGameEngines = lootDrop.table(
  "game_game_engines",
  {
    gameId: integer()
      .notNull()
      .references(() => games.id, { onDelete: "cascade" }),
    gameEngineId: integer()
      .notNull()
      .references(() => gameEngines.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.gameId, t.gameEngineId] }), index().on(t.gameEngineId)],
);

export const gameKeywords = lootDrop.table(
  "game_keywords",
  {
    gameId: integer()
      .notNull()
      .references(() => games.id, { onDelete: "cascade" }),
    keywordId: integer()
      .notNull()
      .references(() => keywords.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.gameId, t.keywordId] }), index().on(t.keywordId)],
);

export const gameCollections = lootDrop.table(
  "game_collections",
  {
    gameId: integer()
      .notNull()
      .references(() => games.id, { onDelete: "cascade" }),
    collectionId: integer()
      .notNull()
      .references(() => collections.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.gameId, t.collectionId] }), index().on(t.collectionId)],
);

/** ESRB, PEGI and CERO ratings, one per organization (`src/lib/catalogue/age-ratings.ts`). */
export const gameAgeRatings = lootDrop.table(
  "game_age_ratings",
  {
    gameId: integer()
      .notNull()
      .references(() => games.id, { onDelete: "cascade" }),
    organization: ageRatingOrganizationEnum().notNull(),
    rating: text().notNull(),
  },
  (t) => [primaryKey({ columns: [t.gameId, t.organization] }), index().on(t.organization, t.rating)],
);

// ─────────────────────────────────────────────────────────────────────────────
// Popularity (D7, spec §5.2, §5.5)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Per-game popularity. `prior` comes from IGDB (`npm run popularity:prior`); `observed_*` from players'
 * valid answers (step 24); `blended` is what tiers use: `w · observed + (1 − w) · prior` with
 * `w = n / (n + 200)`, which is exactly `prior` until a game has been answered.
 */
export const gamePopularity = lootDrop.table("game_popularity", {
  gameId: integer()
    .primaryKey()
    .references(() => games.id, { onDelete: "cascade" }),
  prior: real().notNull(),
  /** Valid answers naming this game, across all days and categories (dates ≥ LAUNCH_DATE, D18). */
  observedCount: integer().notNull().default(0),
  /** This game's share of all valid answers, on the prior's scale (step 24). */
  observedShare: real().notNull().default(0),
  blended: real().notNull(),
});

export const catalogueSyncRuns = lootDrop.table("catalogue_sync_runs", {
  id: serial().primaryKey(),
  status: syncStatusEnum().notNull().default("running"),
  /** "full" or "sample" (`--limit`). */
  kind: text().notNull(),
  startedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  finishedAt: timestamp({ withTimezone: true }),
  /** Counts per step: fetched, accepted per tier, rejections, rows written per table, IGDB requests. */
  stats: jsonb().$type<Record<string, unknown>>(),
  error: text(),
});

/** Raw SQL for "name of a table inside loot_drop", for the few hand-written queries. */
export const qualified = (table: string) => sql.raw(`"${DB_SCHEMA}"."${table}"`);

// ─────────────────────────────────────────────────────────────────────────────
// Puzzles (spec §6.4, D13)
// ─────────────────────────────────────────────────────────────────────────────

export const puzzleModeEnum = lootDrop.enum("puzzle_mode", ["normal", "hardcore"]);

/**
 * candidate: generated, not chosen (step 22); approved: chosen, categories and valid sets frozen;
 * locked: popularity snapshot and tier cutoffs stored, ready to play (D13). Locked puzzles never change:
 * a trigger (migration 0005) refuses updates to them and to their rooms, except the room names.
 */
export const puzzleStatusEnum = lootDrop.enum("puzzle_status", ["candidate", "approved", "locked"]);

export const puzzles = lootDrop.table(
  "puzzles",
  {
    id: serial().primaryKey(),
    /** The day it's played (YYYY-MM-DD, starting at `GAME_CONFIG.day.resetHourUtc`). */
    date: date({ mode: "string" }).notNull(),
    mode: puzzleModeEnum().notNull(),
    status: puzzleStatusEnum().notNull().default("candidate"),
    /**
     * "sample" (seed script), "generator" (step 22), "admin" (a generator puzzle with a room the admin rerolled,
     * so reruns of the generator keep it, D57) or "auto" (auto-approved fallback).
     */
    source: text().notNull(),
    /** Generator ranking (higher is better); null for sample puzzles. */
    score: real(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    approvedAt: timestamp({ withTimezone: true }),
    lockedAt: timestamp({ withTimezone: true }),
  },
  (t) => [
    // At most one chosen puzzle per day and mode; candidates are unlimited.
    uniqueIndex("puzzles_one_chosen_per_day")
      .on(t.date, t.mode)
      .where(sql`${t.status} in ('approved', 'locked')`),
    index().on(t.date, t.mode),
  ],
);

export const puzzleRooms = lootDrop.table(
  "puzzle_rooms",
  {
    puzzleId: integer()
      .notNull()
      .references(() => puzzles.id, { onDelete: "cascade" }),
    /** 1–7, in the order the generator (or the sample seed) picked them: no difficulty arc (D51). */
    room: smallint().notNull(),
    /** Category engine key, e.g. "keyword:jrpg+platform:saturn". */
    categoryKey: text().notNull(),
    templateId: text().notNull(),
    nameEsCl: text().notNull(),
    nameEn: text().notNull(),
    /** Frozen at approval: every catalogue game released by the puzzle's date that fits (D8, D17), ascending. */
    validGameIds: integer().array().notNull(),
    /** Pool sizes at freezing: valid games, floor-eligible ones, top-quartile ones. */
    totalGames: integer().notNull(),
    eligibleGames: integer().notNull(),
    topQuartileGames: integer().notNull(),
    /** Sum of the valid games' popularity at freezing (how easy the room is); stored, not used to order rooms (D51). */
    ease: real().notNull(),
    /** Snapshotted at lock: each valid game's popularity, in `validGameIds` order (D13). */
    popularity: real().array(),
    /** Snapshotted at lock: the lowest popularity of each tier (`src/lib/rarity/tiers.ts`). */
    cutoffs: jsonb().$type<{ common: number; uncommon: number; rare: number; epic: number }>(),
  },
  (t) => [primaryKey({ columns: [t.puzzleId, t.room] })],
);

// ─────────────────────────────────────────────────────────────────────────────
// Play (spec §7, D14)
// ─────────────────────────────────────────────────────────────────────────────

export const roomResultEnum = lootDrop.enum("room_result", ["correct", "wrong", "timeout"]);
export const tierEnum = lootDrop.enum("tier", ["common", "uncommon", "rare", "epic", "legendary"]);

/**
 * One player's run of one puzzle (one per player, mode and day). The id is a random UUID: together with the
 * player id every request carries, it keeps players from acting on each other's runs.
 */
export const runs = lootDrop.table(
  "runs",
  {
    id: uuid().primaryKey().defaultRandom(),
    // Restrict: a played puzzle can't be deleted by accident (D30); the sample seed's --force deletes runs first.
    puzzleId: integer()
      .notNull()
      .references(() => puzzles.id, { onDelete: "restrict" }),
    /** Anonymous id stored in the browser (spec §7). */
    playerId: uuid().notNull(),
    mode: puzzleModeEnum().notNull(),
    date: date({ mode: "string" }).notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    /** Set when room 7 is resolved, with the total GS and the boss outcome. */
    finishedAt: timestamp({ withTimezone: true }),
    totalGs: integer(),
    bossWon: boolean(),
    /**
     * The character the run is played with (step 28, `src/lib/character/looks.ts`), fixed once room 1 starts. Plain
     * text with no database check, so a new character needs no migration; the API accepts only known ids, and an id
     * this code doesn't know reads as the regular adventurer.
     */
    look: varchar({ length: 32 }).notNull().default("adventurer"),
  },
  (t) => [uniqueIndex().on(t.puzzleId, t.playerId), index().on(t.playerId)],
);

/** A room of a run, created when its input first becomes active (D14). */
export const runRooms = lootDrop.table(
  "run_rooms",
  {
    runId: uuid()
      .notNull()
      .references(() => runs.id, { onDelete: "cascade" }),
    room: smallint().notNull(),
    /** Server time the room's input became active; the deadline is this + timer + grace. */
    startedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    wrongGuesses: smallint().notNull().default(0),
    /** Null while the room is open. */
    result: roomResultEnum(),
    resolvedAt: timestamp({ withTimezone: true }),
    /** The valid answer (correct rooms only), its tier and GS. */
    gameId: integer(),
    tier: tierEnum(),
    gs: smallint().notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.runId, t.room] })],
);

/** Every guess, valid or not (the valid ones are the answer log of spec §5.5). */
export const guesses = lootDrop.table(
  "guesses",
  {
    id: serial().primaryKey(),
    runId: uuid()
      .notNull()
      .references(() => runs.id, { onDelete: "cascade" }),
    room: smallint().notNull(),
    gameId: integer().notNull(),
    /** 1 for the first guess in the room, 2 for Normal's retry. */
    attempt: smallint().notNull(),
    valid: boolean().notNull(),
    /** "correct", "retry", "wrong" or "timeout" (`src/lib/runs/rules.ts`). */
    outcome: text().notNull(),
    /** Informational, from the client (D14). */
    clientElapsedMs: integer(),
    /** Milliseconds since the room's server start. */
    serverElapsedMs: integer().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index().on(t.runId), index().on(t.gameId).where(sql`${t.valid}`)],
);

/** Fixed-window request counters for the write endpoints (`src/lib/rate-limit/db.ts`); old rows are cleaned up nightly (step 24). */
export const rateLimits = lootDrop.table(
  "rate_limits",
  {
    key: text().notNull(),
    windowStart: timestamp({ withTimezone: true }).notNull(),
    count: integer().notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.key, t.windowStart] }), index().on(t.windowStart)],
);

/** Where an answer report stands: pending until the admin page (step 23) approves or rejects it. */
export const reportStatusEnum = lootDrop.enum("report_status", ["pending", "approved", "rejected"]);

/**
 * "Creo que era correcta" (spec §7): a player thinks a guess judged wrong was a valid answer. One report per
 * run, room and game; only guesses the run actually made and that were judged wrong can be reported.
 * Approving one (step 23) adds the game to that day's valid set for later players (`accepted_answers`).
 */
export const answerReports = lootDrop.table(
  "answer_reports",
  {
    id: serial().primaryKey(),
    runId: uuid()
      .notNull()
      .references(() => runs.id, { onDelete: "cascade" }),
    puzzleId: integer()
      .notNull()
      .references(() => puzzles.id, { onDelete: "restrict" }),
    room: smallint().notNull(),
    gameId: integer().notNull(),
    status: reportStatusEnum().notNull().default("pending"),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    resolvedAt: timestamp({ withTimezone: true }),
  },
  (t) => [uniqueIndex().on(t.runId, t.room, t.gameId), index().on(t.status, t.puzzleId)],
);

/**
 * Games an approved answer report made valid in a locked room (step 23): answer checking and the reveal read them
 * together with the room's frozen valid set, which stays as it was locked (D30). Each keeps the popularity it had
 * when it was accepted, and its tier comes from the room's stored cutoffs (D13). A trigger (migration 0008) only
 * lets rows be added to locked puzzles, and refuses any change to them afterwards.
 */
export const acceptedAnswers = lootDrop.table(
  "accepted_answers",
  {
    puzzleId: integer().notNull(),
    room: smallint().notNull(),
    gameId: integer().notNull(),
    /** `game_popularity.blended` when the report was approved (0 without a row). */
    popularity: real().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.puzzleId, t.room, t.gameId] }),
    foreignKey({ columns: [t.puzzleId, t.room], foreignColumns: [puzzleRooms.puzzleId, puzzleRooms.room] }).onDelete("cascade"),
  ],
);
