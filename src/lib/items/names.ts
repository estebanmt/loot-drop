import { GAME_CONFIG } from "@/config/game";
import type { Tier } from "@/lib/rarity/tiers";
import type { Locale } from "@/lib/site";

/** The item slot each room fills, in room order (spec §2). Flavour only: slots don't affect scoring. */
export const SLOTS = ["weapon", "offHand", "helm", "chestArmour", "gloves", "boots", "trinket"] as const;
export type Slot = (typeof SLOTS)[number];

if (SLOTS.length !== GAME_CONFIG.rooms) throw new Error("Every room needs a slot");

export const slotForRoom = (room: number): Slot => {
  const slot = SLOTS[room - 1];
  if (!slot) throw new Error(`Rooms are numbered 1–${SLOTS.length}, got ${room}`);
  return slot;
};

type Gender = "m" | "f";
type GrammaticalNumber = "sg" | "pl";

/** Spanish slot nouns with the gender and number their adjective must agree with. */
const ES_SLOTS: Record<Slot, { noun: string; gender: Gender; number: GrammaticalNumber }> = {
  weapon: { noun: "Arma", gender: "f", number: "sg" },
  offHand: { noun: "Escudo", gender: "m", number: "sg" },
  helm: { noun: "Yelmo", gender: "m", number: "sg" },
  chestArmour: { noun: "Armadura", gender: "f", number: "sg" },
  gloves: { noun: "Guantes", gender: "m", number: "pl" },
  boots: { noun: "Botas", gender: "f", number: "pl" },
  trinket: { noun: "Amuleto", gender: "m", number: "sg" },
};

/** Spanish tier adjectives by gender and number. "Común" only changes with number. */
const ES_TIERS: Record<Tier, Record<`${Gender}${Capitalize<GrammaticalNumber>}`, string>> = {
  common: { mSg: "Común", fSg: "Común", mPl: "Comunes", fPl: "Comunes" },
  uncommon: { mSg: "Poco Común", fSg: "Poco Común", mPl: "Poco Comunes", fPl: "Poco Comunes" },
  rare: { mSg: "Raro", fSg: "Rara", mPl: "Raros", fPl: "Raras" },
  epic: { mSg: "Épico", fSg: "Épica", mPl: "Épicos", fPl: "Épicas" },
  legendary: { mSg: "Legendario", fSg: "Legendaria", mPl: "Legendarios", fPl: "Legendarias" },
};

const EN_SLOTS: Record<Slot, string> = {
  weapon: "Weapon",
  offHand: "Off-hand",
  helm: "Helm",
  chestArmour: "Chest Armour",
  gloves: "Gloves",
  boots: "Boots",
  trinket: "Trinket",
};

const EN_TIERS: Record<Tier, string> = {
  common: "Common",
  uncommon: "Uncommon",
  rare: "Rare",
  epic: "Epic",
  legendary: "Legendary",
};

/** Tier names on their own (labels, legends), in a locale. Spanish uses the masculine singular. */
export const tierLabel = (tier: Tier, locale: Locale): string =>
  locale === "en" ? EN_TIERS[tier] : ES_TIERS[tier].mSg;

export const slotLabel = (slot: Slot, locale: Locale): string =>
  locale === "en" ? EN_SLOTS[slot] : ES_SLOTS[slot].noun;

/**
 * The item a correct answer drops (spec §2):
 * - en: "{Tier} {Slot} of {Game}", e.g. "Legendary Boots of Okami";
 * - es-CL: "{Slot} {Tier} de {Game}", the adjective agreeing with the slot's gender and number,
 *   e.g. "Botas Legendarias de Okami", "Yelmo Raro de Fatal Frame II", "Guantes Poco Comunes de Doom".
 */
export function itemName(tier: Tier, slot: Slot, gameName: string, locale: Locale): string {
  const game = gameName.trim();
  if (locale === "en") return `${EN_TIERS[tier]} ${EN_SLOTS[slot]} of ${game}`;
  const { noun, gender, number } = ES_SLOTS[slot];
  const adjective = ES_TIERS[tier][`${gender}${number === "sg" ? "Sg" : "Pl"}`];
  return `${noun} ${adjective} de ${game}`;
}
