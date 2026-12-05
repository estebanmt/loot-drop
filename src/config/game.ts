/**
 * Every tunable number in Loot Drop lives here (docs/CLAUDE_CODE_PROMPT.md). Step 5 adds the game rules:
 * timers, tier thresholds, Gear Score, boss requirements, pool sizes and popularity weights.
 */
export const GAME_CONFIG = {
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
