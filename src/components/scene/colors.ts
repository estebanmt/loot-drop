import type { Tier } from "@/lib/rarity/tiers";

/** Tier colours of the pixel-art kit (spec §4: grey, green, blue, purple, orange; DECISIONS L1). */
export const TIER_COLORS: Record<Tier, { base: string; light: string; dark: string; gem: string }> = {
  common: { base: "#a1a1aa", light: "#e4e4e7", dark: "#52525b", gem: "#d4d4d8" },
  uncommon: { base: "#22c55e", light: "#86efac", dark: "#166534", gem: "#bbf7d0" },
  rare: { base: "#3b82f6", light: "#93c5fd", dark: "#1e3a8a", gem: "#dbeafe" },
  epic: { base: "#a855f7", light: "#d8b4fe", dark: "#581c87", gem: "#f5d0fe" },
  legendary: { base: "#f97316", light: "#fdba74", dark: "#9a3412", gem: "#fff7c2" },
};

/** Dungeon palette shared by the room pieces. */
export const ROOM_COLORS = {
  night: "#211b30",
  brick: "#332b47",
  brickLight: "#3a3150",
  floor: "#4a3b2a",
  floorLight: "#5c4a35",
  floorDark: "#3a2e20",
  doorFrame: "#140f1c",
  wood: "#5b3a1f",
  woodDark: "#47301a",
  gold: "#e0b04a",
  banner: "#8f2d3a",
  bannerLight: "#b23a48",
  bannerEdge: "#1a1426",
  rod: "#6b4a2b",
  parchment: "#fff4d6",
  ink: "#14101f",
} as const;
