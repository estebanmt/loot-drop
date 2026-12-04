/**
 * IGDB `game_types` ids (https://api-docs.igdb.com/#game-type) and how Loot Drop treats each.
 *
 * - Catalogue games (their own answers): main games, expansions, standalone expansions, remakes and
 *   remasters (D4, D5, D20).
 * - Versions (folded into their parent, D5): ports and expanded editions, plus any game that IGDB
 *   links to a parent through `version_parent` (editions such as "Game of the Year Edition").
 * - Everything else (DLC, bundles, mods, episodes, seasons, forks, packs, updates) is ignored.
 */
export const IGDB_GAME_TYPE = {
  mainGame: 0,
  dlc: 1,
  expansion: 2,
  bundle: 3,
  standaloneExpansion: 4,
  mod: 5,
  episode: 6,
  season: 7,
  remake: 8,
  remaster: 9,
  expandedGame: 10,
  port: 11,
} as const;

export const CATALOGUE_GAME_TYPES = {
  [IGDB_GAME_TYPE.mainGame]: "main_game",
  [IGDB_GAME_TYPE.expansion]: "expansion",
  [IGDB_GAME_TYPE.standaloneExpansion]: "standalone_expansion",
  [IGDB_GAME_TYPE.remake]: "remake",
  [IGDB_GAME_TYPE.remaster]: "remaster",
} as const satisfies Record<number, string>;

export type CatalogueGameType = (typeof CATALOGUE_GAME_TYPES)[keyof typeof CATALOGUE_GAME_TYPES];

export const CATALOGUE_GAME_TYPE_IDS = Object.keys(CATALOGUE_GAME_TYPES).map(Number);

/** Game types that are always versions of another game. */
export const VERSION_GAME_TYPE_IDS: readonly number[] = [IGDB_GAME_TYPE.expandedGame, IGDB_GAME_TYPE.port];

/** Older IGDB records may lack `game_type`; they are main games. */
export const gameTypeId = (gameType: number | undefined) => gameType ?? IGDB_GAME_TYPE.mainGame;

export function toCatalogueGameType(gameType: number | undefined): CatalogueGameType | undefined {
  return (CATALOGUE_GAME_TYPES as Record<number, CatalogueGameType>)[gameTypeId(gameType)];
}

/** A version is folded into its parent rather than stored as its own game. */
export function isVersion(game: { game_type?: number; version_parent?: number }): boolean {
  return game.version_parent !== undefined || VERSION_GAME_TYPE_IDS.includes(gameTypeId(game.game_type));
}
