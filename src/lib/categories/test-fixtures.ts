// A small hand-made catalogue snapshot for the category tests (no database).
import type { CatalogueSnapshot, CompanyLink, PlatformLink, SnapshotGame } from "./snapshot";

export const PLATFORM = { n64: 4, ps1: 7, pc: 6, nes: 18, famicom: 99, switch: 130, psvr: 165, gb: 33, gbc: 22 } as const;
export const GENRE = { rpg: 12, shooter: 5 } as const;
export const COMPANY = { nintendo: 70, portHouse: 900, sonyEurope: 901 } as const;

export function game(id: number, name: string, firstReleaseDate: string, extra: Partial<SnapshotGame> = {}): SnapshotGame {
  return {
    id,
    name,
    firstReleaseDate,
    releaseYear: Number(firstReleaseDate.slice(0, 4)),
    totalRating: null,
    totalRatingCount: 0,
    popularity: 0,
    gameType: "main_game",
    ...extra,
  };
}

export const link = (
  gameId: number,
  platformId: number,
  firstReleaseDate: string | null,
  { viaVersion = false, regions = 0 }: { viaVersion?: boolean; regions?: number } = {},
): PlatformLink => ({ gameId, platformId, viaVersion, firstReleaseDate, regions });

export const company = (gameId: number, companyId: number, roles: Partial<CompanyLink>): CompanyLink => ({
  gameId,
  companyId,
  developer: false,
  publisher: false,
  viaVersion: false,
  ...roles,
});

/** An empty snapshot with the fixture platforms, genres and companies; tests add games and links. */
export function snapshot(overrides: Partial<CatalogueSnapshot> = {}): CatalogueSnapshot {
  return {
    games: [],
    platforms: [
      { id: PLATFORM.n64, slug: "n64", name: "Nintendo 64", platformType: 1, generation: 5, familyId: 5 },
      { id: PLATFORM.ps1, slug: "ps", name: "PlayStation", platformType: 1, generation: 5, familyId: 1 },
      { id: PLATFORM.pc, slug: "win", name: "PC (Microsoft Windows)", platformType: 4, generation: null, familyId: null },
      { id: PLATFORM.nes, slug: "nes", name: "Nintendo Entertainment System", platformType: 1, generation: 3, familyId: 5 },
      { id: PLATFORM.famicom, slug: "famicom", name: "Family Computer", platformType: 1, generation: 3, familyId: 5 },
      { id: PLATFORM.switch, slug: "switch", name: "Nintendo Switch", platformType: 1, generation: 8, familyId: 5 },
      { id: PLATFORM.psvr, slug: "psvr", name: "PlayStation VR", platformType: 1, generation: 8, familyId: 1 },
      { id: PLATFORM.gb, slug: "gb", name: "Game Boy", platformType: 5, generation: 4, familyId: 5 },
      { id: PLATFORM.gbc, slug: "gbc", name: "Game Boy Color", platformType: 5, generation: 5, familyId: 5 },
    ],
    platformFamilies: [
      { id: 1, slug: "playstation", name: "PlayStation" },
      { id: 5, slug: "nintendo", name: "Nintendo" },
    ],
    companies: [
      { id: COMPANY.nintendo, slug: "nintendo", name: "Nintendo" },
      { id: COMPANY.portHouse, slug: "port-house", name: "Port House" },
      { id: COMPANY.sonyEurope, slug: "sony-computer-entertainment-europe", name: "SCE Europe" },
    ],
    genres: [
      { id: GENRE.rpg, slug: "role-playing-rpg", name: "Role-playing (RPG)" },
      { id: GENRE.shooter, slug: "shooter", name: "Shooter" },
    ],
    themes: [],
    gameModes: [],
    playerPerspectives: [],
    franchises: [],
    collections: [],
    gameEngines: [],
    keywords: [],
    platformLinks: [],
    companyLinks: [],
    links: {
      genres: [],
      themes: [],
      gameModes: [],
      playerPerspectives: [],
      franchises: [],
      collections: [],
      gameEngines: [],
      keywords: [],
    },
    ageRatings: [],
    ...overrides,
  };
}
