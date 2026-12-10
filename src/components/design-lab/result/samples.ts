import { loadoutFromRooms, type Loadout } from "@/components/scene/boss-fight";
import { bossOfPuzzle, type BossDesignId } from "@/components/scene/bosses";
import { GAME_CONFIG, type GameMode } from "@/config/game";
import { itemName, slotForRoom, type Slot } from "@/lib/items/names";
import type { Tier } from "@/lib/rarity/tiers";
import { bossOutcome } from "@/lib/scoring/boss";
import { gsForTier, totalGs } from "@/lib/scoring/gs";
import { buildShareText } from "@/lib/share/share-text";
import type { Locale } from "@/lib/site";

/**
 * Sample results for the result-screen lab (PLAN.md step 18): a win and a loss in each mode. Made up but plausible;
 * step 19 builds the same shape from a finished run (`RunView`) plus each room's reveal (spec §8). Every sample
 * mixes tiers with a wrong answer and a timeout, and the GS and outcome are computed by the game's own scoring, so
 * a sample can't disagree with the rules.
 */

export type Outcome = "win" | "loss";
export const SAMPLE_IDS = ["normal-win", "normal-loss", "hardcore-win", "hardcore-loss"] as const;
export type SampleId = (typeof SAMPLE_IDS)[number];
export const sampleId = (mode: GameMode, outcome: Outcome) => `${mode}-${outcome}` as SampleId;
export const isSampleId = (v: unknown): v is SampleId => SAMPLE_IDS.includes(v as SampleId);

/** One game in a room's reveal, with the tier it earned that day. */
export interface RevealGame {
  name: string;
  tier: Tier;
}

export interface RoomReveal {
  /** The 3 most common valid answers (frozen popularity order before launch, real answers after). */
  common: RevealGame[];
  /** 3 of the rarest valid answers. */
  rarest: RevealGame[];
}

/** A room as the result screen will get it: the room view's fields plus the guess and the reveal. */
export interface ResultRoom {
  room: number;
  slot: Slot;
  category: Record<Locale, string>;
  status: "correct" | "wrong" | "timeout";
  /** Correct: the game named. Wrong: the guesses, last one last (Normal may have two). Timeout: none. */
  guesses: string[];
  tier: Tier | null;
  gs: number;
  itemName: Record<Locale, string> | null;
  reveal: RoomReveal;
}

export interface ResultData {
  id: SampleId;
  mode: GameMode;
  date: string;
  puzzleNumber: number;
  boss: BossDesignId;
  gs: number;
  requirement: number;
  won: boolean;
  margin: number;
  loadout: Loadout;
  rooms: ResultRoom[];
}

type Answer = { tier: Tier; game: string } | { wrong: string[] } | "timeout";

interface Category {
  name: Record<Locale, string>;
  reveal: RoomReveal;
}

const c = (name: string): RevealGame => ({ name, tier: "common" });
const l = (name: string): RevealGame => ({ name, tier: "legendary" });
const e = (name: string): RevealGame => ({ name, tier: "epic" });

/** Normal's sample day: one broad facet per room (D39, D40). */
const NORMAL_DAY: Category[] = [
  {
    name: { "es-CL": "Juegos de Nintendo 64", en: "Nintendo 64 games" },
    reveal: { common: [c("Super Mario 64"), c("The Legend of Zelda: Ocarina of Time"), c("GoldenEye 007")], rarest: [l("Rakuga Kids"), l("Space Station Silicon Valley"), l("Mischief Makers")] },
  },
  {
    name: { "es-CL": "Juegos de terror lanzados en los 2000", en: "Horror games released in the 2000s" },
    reveal: { common: [c("Resident Evil 4"), c("Silent Hill 2"), c("Dead Space")], rarest: [l("Kuon"), l("Rule of Rose"), l("Obscure II")] },
  },
  {
    name: { "es-CL": "Juegos desarrollados por FromSoftware", en: "Games developed by FromSoftware" },
    reveal: { common: [c("Elden Ring"), c("Dark Souls"), c("Bloodborne")], rarest: [l("Echo Night"), l("Otogi 2: Immortal Warriors"), l("Enchanted Arms")] },
  },
  {
    name: { "es-CL": "Juegos con “Dark” en el título", en: "Games with “Dark” in the title" },
    reveal: { common: [c("Dark Souls"), c("Darksiders"), c("Darkest Dungeon")], rarest: [l("Darkened Skye"), l("Darkwatch"), l("Dark Messiah of Might and Magic")] },
  },
  {
    name: { "es-CL": "Juegos lanzados entre 2005 y 2009", en: "Games released 2005–2009" },
    reveal: { common: [c("Grand Theft Auto IV"), c("Portal"), c("BioShock")], rarest: [l("Zack & Wiki: Quest for Barbaros' Treasure"), l("Steal Princess"), l("Custom Robo Arena")] },
  },
  {
    name: { "es-CL": "Juegos de Game Boy y Game Boy Color", en: "Game Boy and Game Boy Color games" },
    reveal: { common: [c("Tetris"), c("Pokémon Red"), c("The Legend of Zelda: Link's Awakening")], rarest: [l("Trip World"), l("Shantae"), l("Kid Dracula")] },
  },
  {
    name: { "es-CL": "Juegos de carreras lanzados en los 90", en: "Racing games released in the 1990s" },
    reveal: { common: [c("Mario Kart 64"), c("Gran Turismo"), c("Crash Team Racing")], rarest: [l("Penny Racers"), l("Snowboard Kids 2"), l("Jet Moto 2")] },
  },
];

/** Hardcore's sample day: two facets combined, a niche facet, the triple (D9, D27). Hardcore's rarest 2 % are Legendary. */
const HARDCORE_DAY: Category[] = [
  {
    name: { "es-CL": "JRPGs lanzados en Sega Saturn", en: "JRPGs released on the Sega Saturn" },
    reveal: { common: [c("Panzer Dragoon Saga"), c("Grandia"), c("Shining Force III")], rarest: [l("Linkle Liver Story"), e("Dragon Force II"), e("Mystaria: The Realms of Lore")] },
  },
  {
    name: { "es-CL": "Juegos de pelea en Neo Geo", en: "Fighting games on the Neo Geo" },
    reveal: { common: [c("The King of Fighters '98"), c("Garou: Mark of the Wolves"), c("Samurai Shodown II")], rarest: [l("Ragnagard"), l("Kizuna Encounter"), e("Galaxy Fight: Universal Warriors")] },
  },
  {
    name: { "es-CL": "Juegos desarrollados por Treasure lanzados en los 90", en: "Games developed by Treasure released in the 1990s" },
    reveal: { common: [c("Gunstar Heroes"), c("Radiant Silvergun"), c("Guardian Heroes")], rarest: [l("Light Crusader"), l("McDonald's Treasure Land Adventure"), e("Yu Yu Hakusho: Makyō Tōitsusen")] },
  },
  {
    name: { "es-CL": "Juegos cooperativos de disparos lanzados entre 2005 y 2009", en: "Co-op shooters released 2005–2009" },
    reveal: { common: [c("Gears of War"), c("Halo 3"), c("Left 4 Dead")], rarest: [l("Damnation"), e("Shadowrun"), e("Kane & Lynch: Dead Men")] },
  },
  {
    name: { "es-CL": "Juegos de la serie Castlevania", en: "Games in the Castlevania series" },
    reveal: { common: [c("Castlevania: Symphony of the Night"), c("Super Castlevania IV"), c("Castlevania")], rarest: [l("Castlevania Legends"), l("Haunted Castle"), e("Castlevania: The Adventure ReBirth")] },
  },
  {
    name: { "es-CL": "Juegos de Final Fantasy en portátiles de Nintendo", en: "Final Fantasy games on Nintendo handhelds" },
    reveal: { common: [c("Final Fantasy Tactics Advance"), c("Final Fantasy III"), c("Final Fantasy Adventure")], rarest: [l("Final Fantasy Fables: Chocobo Tales"), e("Final Fantasy: The 4 Heroes of Light"), e("Final Fantasy Crystal Chronicles: Echoes of Time")] },
  },
  {
    name: { "es-CL": "Shoot 'em ups en PC Engine", en: "Shoot 'em ups on the PC Engine" },
    reveal: { common: [c("Gate of Thunder"), c("Blazing Lazers"), c("R-Type")], rarest: [l("Coryoon: Child of Dragon"), l("Nexzr"), e("Spriggan Mark 2")] },
  },
];

/** Each sample's seven answers. All five tiers and both failures appear in the wins; the losses are mostly misses. */
const ANSWERS: Record<SampleId, Answer[]> = {
  // 45 + 70 + 10 + 0 + 25 + 100 + 0 = 250 vs 150.
  "normal-win": [
    { tier: "rare", game: "Banjo-Kazooie" },
    { tier: "epic", game: "Fatal Frame II: Crimson Butterfly" },
    { tier: "common", game: "Dark Souls" },
    { wrong: ["Shadow of the Colossus"] },
    { tier: "uncommon", game: "Ōkami" },
    { tier: "legendary", game: "Trip World" },
    "timeout",
  ],
  // 10 + 25 + 0 + 10 + 45 + 0 + 25 = 115 vs 150.
  "normal-loss": [
    { tier: "common", game: "Super Mario 64" },
    { tier: "uncommon", game: "Silent Hill 3" },
    { wrong: ["Nioh", "Lies of P"] },
    { tier: "common", game: "Dark Souls" },
    { tier: "rare", game: "Shadow of the Colossus" },
    "timeout",
    { tier: "uncommon", game: "Diddy Kong Racing" },
  ],
  // 70 + 45 + 100 + 10 + 0 + 25 + 0 = 250 vs 250: a win by exactly the requirement.
  "hardcore-win": [
    { tier: "epic", game: "Dragon Force" },
    { tier: "rare", game: "The Last Blade 2" },
    { tier: "legendary", game: "Light Crusader" },
    { tier: "common", game: "Gears of War" },
    { wrong: ["Bloodstained: Ritual of the Night"] },
    { tier: "uncommon", game: "Final Fantasy Tactics A2: Grimoire of the Rift" },
    "timeout",
  ],
  // 10 + 0 + 45 + 0 + 0 + 10 + 25 = 90 vs 250.
  "hardcore-loss": [
    { tier: "common", game: "Grandia" },
    { wrong: ["Street Fighter Alpha 3"] },
    { tier: "rare", game: "Silhouette Mirage" },
    "timeout",
    { wrong: ["Ghosts 'n Goblins"] },
    { tier: "common", game: "Final Fantasy III" },
    { tier: "uncommon", game: "Soldier Blade" },
  ],
};

/** The lab's puzzle: today's number from launch (any number works; it picks the day's boss, L5). */
export const SAMPLE_DATE = "2026-12-09";
export const SAMPLE_PUZZLE = 9;

function room(i: number, category: Category, answer: Answer): ResultRoom {
  const slot = slotForRoom(i + 1);
  const base = { room: i + 1, slot, category: category.name, reveal: category.reveal };
  if (answer === "timeout") return { ...base, status: "timeout", guesses: [], tier: null, gs: 0, itemName: null };
  if ("wrong" in answer) return { ...base, status: "wrong", guesses: answer.wrong, tier: null, gs: 0, itemName: null };
  return {
    ...base,
    status: "correct",
    guesses: [answer.game],
    tier: answer.tier,
    gs: gsForTier(answer.tier),
    itemName: { "es-CL": itemName(answer.tier, slot, answer.game, "es-CL"), en: itemName(answer.tier, slot, answer.game, "en") },
  };
}

export function sample(id: SampleId): ResultData {
  const mode: GameMode = id.startsWith("hardcore") ? "hardcore" : "normal";
  const day = mode === "normal" ? NORMAL_DAY : HARDCORE_DAY;
  const rooms = ANSWERS[id].map((a, i) => room(i, day[i], a));
  if (rooms.length !== GAME_CONFIG.rooms) throw new Error(`Sample ${id} needs ${GAME_CONFIG.rooms} rooms`);
  const gs = totalGs(rooms.map((r) => r.tier));
  const o = bossOutcome(gs, mode);
  return {
    id,
    mode,
    date: SAMPLE_DATE,
    puzzleNumber: SAMPLE_PUZZLE,
    boss: bossOfPuzzle(SAMPLE_PUZZLE),
    gs,
    requirement: o.requirement,
    won: o.won,
    margin: o.margin,
    loadout: loadoutFromRooms(rooms),
    rooms,
  };
}

/** The address the share text ends with in the lab (the game uses the page's own host). */
export const LAB_SITE = "loot-drop-wheat.vercel.app";

export const shareTextOf = (r: ResultData, locale: Locale) =>
  buildShareText({ puzzleNumber: r.puzzleNumber, mode: r.mode, rooms: r.rooms.map((x) => x.tier), locale, site: LAB_SITE });
