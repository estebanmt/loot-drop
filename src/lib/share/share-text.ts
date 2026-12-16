import { GAME_CONFIG, type GameMode } from "@/config/game";
import type { Tier } from "@/lib/rarity/tiers";
import { bossOutcome } from "@/lib/scoring/boss";
import { totalGs, type RoomOutcome } from "@/lib/scoring/gs";
import { SITE_NAME, type Locale } from "@/lib/site";

/** One square per room (spec §4): grey, green, blue, purple, orange; black for an empty slot. */
export const TIER_EMOJI: Record<Tier, string> = {
  common: "⬜",
  uncommon: "🟩",
  rare: "🟦",
  epic: "🟪",
  legendary: "🟧",
};
export const EMPTY_EMOJI = "⬛";

const MODE_NAMES: Record<Locale, Record<GameMode, string>> = {
  "es-CL": { normal: "Normal", hardcore: "Hardcore" },
  en: { normal: "Normal", hardcore: "Hardcore" },
};

/** The stat's name (step 30, D89; "GS" before), the same in both languages. */
const AURA = "Aura";

const OUTCOMES: Record<Locale, { won: string; lost: string }> = {
  "es-CL": { won: "Jefe derrotado ⚔️", lost: "Derrotado por el jefe 💀" },
  en: { won: "Boss defeated ⚔️", lost: "Defeated by the boss 💀" },
};

export interface ShareInput {
  puzzleNumber: number;
  /** The puzzle's day (YYYY-MM-DD), which sets the boss requirement (D73). */
  date: string;
  mode: GameMode;
  /** The 7 rooms' tiers, null for empty slots. */
  rooms: readonly RoomOutcome[];
  locale: Locale;
  /** The site's address as shown, without the protocol (e.g. "loot-drop-wheat.vercel.app"). */
  site: string;
}

/**
 * The spoiler-free result players paste into chats (spec §8):
 *
 *   Loot Drop #142 · Normal
 *   ⬜🟦🟦🟩⬜🟪⬛
 *   Aura 205 · Boss defeated ⚔️
 *   lootdrop.example
 *
 * The Aura (`gs`) and outcome are computed here from the rooms, so the text can't disagree with the scoring.
 */
export function buildShareText({ puzzleNumber, date, mode, rooms, locale, site }: ShareInput): string {
  if (rooms.length !== GAME_CONFIG.rooms) {
    throw new Error(`A finished run has ${GAME_CONFIG.rooms} rooms, got ${rooms.length}`);
  }
  const gs = totalGs(rooms);
  const { won } = bossOutcome(gs, mode, date);
  const squares = rooms.map((tier) => (tier === null ? EMPTY_EMOJI : TIER_EMOJI[tier])).join("");
  return [
    `${SITE_NAME} #${puzzleNumber} · ${MODE_NAMES[locale][mode]}`,
    squares,
    `${AURA} ${gs} · ${won ? OUTCOMES[locale].won : OUTCOMES[locale].lost}`,
    site.replace(/^https?:\/\//, "").replace(/\/$/, ""),
  ].join("\n");
}
