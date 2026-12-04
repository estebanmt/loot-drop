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
  },
} as const;
