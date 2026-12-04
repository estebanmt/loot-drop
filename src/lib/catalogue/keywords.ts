/**
 * IGDB keyword slugs Loot Drop keeps. IGDB keywords are community tags (thousands of them, unevenly
 * applied), so only the ones category templates may use are stored. Starting set adapted from game-grid's
 * keyword categories; slugs that don't exist in IGDB are reported by the sync and skipped.
 */
export const CURATED_KEYWORD_SLUGS: readonly string[] = [
  // Sub-genres IGDB has no genre for
  "jrpg",
  "metroidvania",
  "soulslike",
  "roguelike",
  "roguelite",
  "action-roguelike",
  "shoot-em-up",
  "shmup",
  "bullet-hell",
  "survival-horror",
  "tower-defense",
  "deck-building--1",
  "card-based-combat",
  "farming",
  "farming-simulator",
  // Settings and subjects
  "zombies",
  "vampire",
  "vampires",
  "ghosts",
  "pirates",
  "ninja",
  "samurai",
  "robots",
  "aliens",
  "alien-invasion",
  "dinosaurs",
  "mech",
  "mecha",
  "cyberpunk",
  "post-apocalyptic",
  "medieval",
  "space",
  "motorsports",
  // Origins and protagonists
  "based-on-movie",
  "movie-tie-in",
  "based-on-tv-show",
  "female-protagonist",
];

/** IGDB keyword id of "homebrew"; games carrying it are never in the catalogue. */
export const HOMEBREW_KEYWORD_SLUG = "homebrew";
