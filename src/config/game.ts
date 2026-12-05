/**
 * Every tunable number in Loot Drop lives here (docs/CLAUDE_CODE_PROMPT.md, spec §3–§6). Values are the
 * spec's starting values; step 25 tunes the boss requirements and tier shares with simulated runs.
 */

/** Rarity tiers from most to least common (spec §4). */
export type TierShares = Readonly<Record<"common" | "uncommon" | "rare" | "epic" | "legendary", number>>;

export interface ModeConfig {
  /** Seconds a room's input stays open (spec §3). */
  roomTimerSeconds: number;
  /** Guesses per room: Normal allows one retry after the first wrong guess, Hardcore none. */
  attemptsPerRoom: number;
  /**
   * Share of a category's total popularity each tier covers, in percent, walking from the most popular
   * answer down (spec §4). Must add up to 100.
   */
  tierShares: TierShares;
  /** Gear Score needed to defeat the boss (spec §3, §13). */
  bossRequirement: number;
  /** Characters typed before autocomplete answers (D10). */
  autocompleteMinChars: number;
  /** Autocomplete shows cover art (D10: Normal only). */
  autocompleteCovers: boolean;
  /** Category pool-size rules (spec §6.2, D9), used by the category engine from step 6. */
  pool: {
    minGames: number;
    maxGames: number;
    /** Normal only: answers that must sit in the top popularity quartile of the Normal pool. */
    minTopQuartileGames: number;
  };
}

export const GAME_CONFIG = {
  /** Rooms per run, one item slot each (spec §2). */
  rooms: 7,

  modes: {
    normal: {
      roomTimerSeconds: 30,
      attemptsPerRoom: 2,
      tierShares: { common: 50, uncommon: 30, rare: 15, epic: 4, legendary: 1 },
      bossRequirement: 150,
      autocompleteMinChars: 2,
      autocompleteCovers: true,
      pool: { minGames: 40, maxGames: 400, minTopQuartileGames: 10 },
    },
    hardcore: {
      roomTimerSeconds: 15,
      attemptsPerRoom: 1,
      tierShares: { common: 40, uncommon: 30, rare: 20, epic: 8, legendary: 2 },
      bossRequirement: 250,
      autocompleteMinChars: 4,
      autocompleteCovers: false,
      pool: { minGames: 15, maxGames: 150, minTopQuartileGames: 0 },
    },
  } satisfies Record<string, ModeConfig>,

  /** Gear Score per tier; an empty slot (wrong answer or timeout) scores 0 (spec §4). */
  gearScore: { common: 10, uncommon: 25, rare: 45, epic: 70, legendary: 100 } satisfies TierShares,

  /** Extra time the server accepts after a room's timer ends, for network latency (spec §7, D14). */
  latencyGraceMs: 1500,

  autocomplete: {
    /** Exact alias matches ("FF7", "KH2") answer from this many characters, even in Hardcore (D10). */
    exactAliasMinChars: 2,
    maxResults: 8,
  },

  popularity: {
    /**
     * Prior (D7): `playedWeight · norm(log(1 + Played · playedScale)) + ratingWeight · norm(log(1 + ratings))`,
     * each term min–max normalised over the catalogue (`src/lib/popularity/prior.ts`).
     */
    playedWeight: 0.6,
    ratingWeight: 0.4,
    /** IGDB "Played" values are tiny fractions (≈ 1e-6 to 1e-2); scaled before the log. */
    playedScale: 1e6,
    /** Normal's popularity floor: games at or above this percentile of the catalogue (spec §5.4, D8). */
    normalFloorPercentile: 70,
    /** Player-data blend `w = n / (n + blendConstant)` (spec §5.5; computed from step 24). */
    blendConstant: 200,
  },

  day: {
    /** Hour (UTC) a new puzzle starts (spec §6.5). */
    resetHourUtc: 0,
    /** Puzzle #1. Placeholder until step 27; dates before it never count toward stats (D18). */
    launchDate: "2026-12-01",
  },

  catalogue: {
    /** Light tier (D4): games outside the complete-tier platforms need at least this many IGDB ratings. */
    minRatingCount: 3,
    /** IGDB popularity type stored as `games.played` (4 = "Played", D7). */
    playedPopularityType: 4,
    /** A collection (series) is stored only when at least this many catalogue games belong to it. */
    minCollectionGames: 2,
    /**
     * Size guard: the sync refuses to write when the `loot_drop` schema would pass this many MB (Neon free
     * plan: 1 GB for the whole database, game-grid included; target for the full catalogue ≤ 150 MB).
     */
    maxSchemaMb: 250,
    /** Size guard: tables with fewer rows than this are estimated with `fallbackRowBytes`, not measured. */
    sizeEstimateMinRows: 10_000,
    /** Size guard: bytes per written row (heap plus indexes) for tables too small to measure. */
    fallbackRowBytes: 200,
  },
} as const;

export type GameMode = keyof typeof GAME_CONFIG.modes;
export const GAME_MODES = Object.keys(GAME_CONFIG.modes) as GameMode[];

export const modeConfig = (mode: GameMode): ModeConfig => GAME_CONFIG.modes[mode];
