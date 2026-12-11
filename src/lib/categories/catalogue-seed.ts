import type { Phrases } from "./names";

/**
 * Hand-curated data behind the facets: display names and phrases in both languages, platform merges and
 * groups, company groups, keyword and engine groups, platform launch dates. Lists of slugs and company
 * groups are adapted from game-grid's category seed (copied, never imported). Everything else (single
 * companies, franchises, collections, engines, platforms) comes from the catalogue itself.
 *
 * A slug ending in `*` matches by prefix (`capcom-*` is every Capcom studio).
 */

// ── Platforms ──────────────────────────────────────────────────────────────────────────────────────────

export interface PlatformSeed {
  /** Category slug. */
  slug: string;
  /** IGDB platform slugs counted as this one platform (regional variants and revisions). */
  igdb: string[];
  en: string;
  es: string;
  /** English article: "released on the Nintendo 64" but "released on PC". Defaults by platform type. */
  article?: boolean;
  /** Phrases replacing the generic platform ones (arcades, browsers). */
  phrases?: Phrases;
  /**
   * For platforms whose name isn't a console's: what follows "released" ("in arcades" instead of "on arcades",
   * also in "released in arcades in 1988"), and the English word before "exclusives" ("Arcade exclusives").
   */
  released?: { en: string; es: string };
  enAdjective?: string;
}

/**
 * Platforms with a curated name, or that merge several IGDB platforms. Any other platform with enough games
 * is a facet under its IGDB name.
 */
export const PLATFORM_SEEDS: PlatformSeed[] = [
  { slug: "pc", igdb: ["win"], en: "PC", es: "PC", article: false },
  { slug: "mac", igdb: ["mac"], en: "Mac", es: "Mac", article: false },
  { slug: "linux", igdb: ["linux"], en: "Linux", es: "Linux", article: false },
  { slug: "dos", igdb: ["dos"], en: "MS-DOS", es: "MS-DOS", article: false },
  { slug: "ios", igdb: ["ios"], en: "iOS", es: "iOS", article: false },
  { slug: "android", igdb: ["android"], en: "Android", es: "Android", article: false },
  {
    slug: "arcade",
    igdb: ["arcade"],
    en: "arcades",
    es: "máquinas arcade",
    phrases: {
      modifier: { en: "arcade", es: "de máquinas arcade" },
      qualifier: { en: "released in arcades", es: "lanzad{o}s en máquinas arcade" },
      alone: { en: "games released in arcades", es: "juegos de máquinas arcade" },
      prefer: "qualifier",
    },
    released: { en: "in arcades", es: "en máquinas arcade" },
    enAdjective: "arcade",
  },
  {
    slug: "browser",
    igdb: ["browser"],
    en: "web browsers",
    es: "navegadores web",
    phrases: {
      modifier: { en: "browser", es: "de navegador" },
      qualifier: { en: "released for web browsers", es: "lanzad{o}s para navegadores web" },
      alone: { en: "browser games", es: "juegos de navegador" },
      prefer: "qualifier",
    },
    released: { en: "for web browsers", es: "para navegadores web" },
    enAdjective: "browser",
  },
  { slug: "nes", igdb: ["nes", "famicom", "fds"], en: "NES", es: "NES" },
  { slug: "snes", igdb: ["snes", "sfam"], en: "Super Nintendo", es: "Super Nintendo" },
  { slug: "n64", igdb: ["n64"], en: "Nintendo 64", es: "Nintendo 64" },
  { slug: "gamecube", igdb: ["ngc"], en: "GameCube", es: "GameCube" },
  { slug: "wii", igdb: ["wii"], en: "Wii", es: "Wii" },
  { slug: "wii-u", igdb: ["wiiu"], en: "Wii U", es: "Wii U" },
  { slug: "switch", igdb: ["switch"], en: "Nintendo Switch", es: "Nintendo Switch" },
  { slug: "switch-2", igdb: ["switch-2"], en: "Nintendo Switch 2", es: "Nintendo Switch 2" },
  // One platform (D39): many Game Boy Color games also run on the Game Boy, and IGDB lists them inconsistently.
  { slug: "game-boy", igdb: ["gb", "gbc"], en: "Game Boy and Game Boy Color", es: "Game Boy y Game Boy Color" },
  { slug: "gba", igdb: ["gba"], en: "Game Boy Advance", es: "Game Boy Advance" },
  { slug: "nds", igdb: ["nds", "nintendo-dsi"], en: "Nintendo DS", es: "Nintendo DS" },
  { slug: "3ds", igdb: ["3ds", "new-3ds"], en: "Nintendo 3DS", es: "Nintendo 3DS" },
  { slug: "ps1", igdb: ["ps"], en: "PlayStation", es: "PlayStation" },
  { slug: "ps2", igdb: ["ps2"], en: "PlayStation 2", es: "PlayStation 2" },
  { slug: "ps3", igdb: ["ps3"], en: "PlayStation 3", es: "PlayStation 3" },
  { slug: "ps4", igdb: ["ps4--1"], en: "PlayStation 4", es: "PlayStation 4" },
  { slug: "ps5", igdb: ["ps5"], en: "PlayStation 5", es: "PlayStation 5" },
  { slug: "psp", igdb: ["psp"], en: "PSP", es: "PSP" },
  { slug: "ps-vita", igdb: ["psvita"], en: "PS Vita", es: "PS Vita" },
  { slug: "xbox", igdb: ["xbox"], en: "Xbox", es: "Xbox" },
  { slug: "xbox-360", igdb: ["xbox360"], en: "Xbox 360", es: "Xbox 360" },
  { slug: "xbox-one", igdb: ["xboxone"], en: "Xbox One", es: "Xbox One" },
  { slug: "xbox-series", igdb: ["series-x-s"], en: "Xbox Series X|S", es: "Xbox Series X|S" },
  { slug: "master-system", igdb: ["sms"], en: "Master System", es: "Master System" },
  {
    slug: "mega-drive",
    igdb: ["genesis-slash-megadrive"],
    en: "Sega Genesis / Mega Drive",
    es: "Sega Mega Drive / Genesis",
  },
  { slug: "saturn", igdb: ["saturn"], en: "Sega Saturn", es: "Sega Saturn" },
  { slug: "dreamcast", igdb: ["dc"], en: "Dreamcast", es: "Dreamcast" },
  { slug: "game-gear", igdb: ["gamegear"], en: "Game Gear", es: "Game Gear" },
  { slug: "sega-cd", igdb: ["sega-cd"], en: "Sega CD", es: "Sega CD" },
  { slug: "pc-engine", igdb: ["turbografx16--1"], en: "TurboGrafx-16 / PC Engine", es: "PC Engine / TurboGrafx-16" },
  { slug: "neo-geo", igdb: ["neogeoaes", "neogeomvs"], en: "Neo Geo", es: "Neo Geo" },
  { slug: "c64", igdb: ["c64"], en: "Commodore 64", es: "Commodore 64", article: false },
  { slug: "amiga", igdb: ["amiga"], en: "Amiga", es: "Amiga" },
  { slug: "atari-st", igdb: ["atari-st"], en: "Atari ST", es: "Atari ST" },
  { slug: "pc-98", igdb: ["pc-9800-series"], en: "PC-98", es: "PC-98" },
  { slug: "3do", igdb: ["3do"], en: "3DO", es: "3DO" },
];

/** IGDB platforms that never get a category of their own (not a platform players think of, or noise). */
export const EXCLUDED_PLATFORMS: ReadonlySet<string> = new Set([
  "handheld", // "Handheld Electronic LCD"
  "legacy-computer",
  "plug-and-play",
  "dvd-player",
  "mobile", // "Legacy Mobile Device"
  "winphone",
  "windows-mobile",
  "blackberry",
  "stadia",
  "firetv",
]);

/**
 * VR headsets and storefront platforms: ignored when counting a game's platforms (exclusives, number of
 * platforms), since a PS4 game playable on PS VR isn't on a second platform.
 */
export const IGNORED_FOR_PLATFORM_COUNT: ReadonlySet<string> = new Set([
  "steam-vr",
  "psvr",
  "psvr2",
  "oculus-rift",
  "oculus-quest",
  "oculus-vr",
  "oculus-go",
  "meta-quest-2",
  "meta-quest-3",
  "windows-mixed-reality",
  "daydream",
  "gear-vr",
]);

export interface PlatformGroupSeed {
  slug: string;
  /** IGDB slugs; `platformType` adds every platform of that IGDB platform type. */
  igdb: string[];
  platformType?: number;
  en: string;
  es: string;
  enAlone?: string;
  esAlone?: string;
}

const NINTENDO_HANDHELDS = ["gb", "gbc", "gba", "nds", "nintendo-dsi", "3ds", "new-3ds"];

export const PLATFORM_GROUPS: PlatformGroupSeed[] = [
  {
    slug: "handheld",
    igdb: [
      ...NINTENDO_HANDHELDS,
      "psp",
      "psvita",
      "gamegear",
      "lynx",
      "wonderswan",
      "wonderswan-color",
      "neo-geo-pocket",
      "neo-geo-pocket-color",
      "ngage",
    ],
    en: "handhelds",
    es: "consolas portátiles",
    enAlone: "handheld games",
    esAlone: "juegos de consolas portátiles",
  },
  {
    slug: "nintendo-handheld",
    igdb: NINTENDO_HANDHELDS,
    en: "Nintendo handhelds",
    es: "portátiles de Nintendo",
    esAlone: "juegos de portátiles de Nintendo",
  },
  {
    slug: "8-bit",
    igdb: ["nes", "famicom", "fds", "sms", "sg1000", "atari7800"],
    en: "8-bit consoles",
    es: "consolas de 8 bits",
  },
  {
    slug: "16-bit",
    igdb: ["snes", "sfam", "genesis-slash-megadrive", "sega-cd", "turbografx16--1", "neogeoaes"],
    en: "16-bit consoles",
    es: "consolas de 16 bits",
  },
  {
    slug: "home-computer",
    igdb: [],
    platformType: 6,
    en: "classic home computers",
    es: "computadores clásicos",
  },
];

/** IGDB platform families with a category, named in both languages. */
export const PLATFORM_FAMILIES: Record<string, { en: string; es: string }> = {
  playstation: { en: "PlayStation consoles", es: "consolas PlayStation" },
  nintendo: { en: "Nintendo consoles", es: "consolas de Nintendo" },
  xbox: { en: "Xbox consoles", es: "consolas Xbox" },
  sega: { en: "Sega consoles", es: "consolas de Sega" },
};

/**
 * Regional launch dates of the platforms with launch-title categories (IGDB slug → YYYY-MM-DD). A game is a
 * launch title when its first release on the platform falls within the launch window of any of them.
 */
export const PLATFORM_LAUNCHES: Record<string, string[]> = {
  famicom: ["1983-07-15"],
  nes: ["1985-10-18", "1986-09-01"],
  sfam: ["1990-11-21"],
  snes: ["1991-08-23", "1992-04-11"],
  "genesis-slash-megadrive": ["1988-10-29", "1989-08-14", "1990-11-30"],
  gb: ["1989-04-21", "1989-07-31", "1990-09-28"],
  gbc: ["1998-10-21", "1998-11-18", "1998-11-23"],
  gba: ["2001-03-21", "2001-06-11", "2001-06-22"],
  n64: ["1996-06-23", "1996-09-29", "1997-03-01"],
  ps: ["1994-12-03", "1995-09-09", "1995-09-29"],
  saturn: ["1994-11-22", "1995-05-11", "1995-07-08"],
  dc: ["1998-11-27", "1999-09-09", "1999-10-14"],
  ps2: ["2000-03-04", "2000-10-26", "2000-11-24"],
  ngc: ["2001-09-14", "2001-11-18", "2002-05-03"],
  xbox: ["2001-11-15", "2002-02-22", "2002-03-14"],
  nds: ["2004-11-21", "2004-12-02", "2005-03-11"],
  psp: ["2004-12-12", "2005-03-24", "2005-09-01"],
  xbox360: ["2005-11-22", "2005-12-02", "2005-12-10"],
  ps3: ["2006-11-11", "2006-11-17", "2007-03-23"],
  wii: ["2006-11-19", "2006-12-02", "2006-12-08"],
  "3ds": ["2011-02-26", "2011-03-25", "2011-03-27"],
  psvita: ["2011-12-17", "2012-02-22"],
  wiiu: ["2012-11-18", "2012-11-30", "2012-12-08"],
  "ps4--1": ["2013-11-15", "2013-11-29", "2014-02-22"],
  xboxone: ["2013-11-22", "2014-09-04"],
  switch: ["2017-03-03"],
  ps5: ["2020-11-12", "2020-11-19"],
  "series-x-s": ["2020-11-10"],
  "switch-2": ["2025-06-05"],
};

// ── Companies ──────────────────────────────────────────────────────────────────────────────────────────

export interface CompanyGroupSeed {
  slug: string;
  name: string;
  companies: string[];
}

/**
 * Developer groups: a company together with its internal studios. Every other company with enough games is
 * a developer facet on its own (Nintendo EAD too, alongside the "Nintendo" group).
 */
export const DEVELOPER_GROUPS: CompanyGroupSeed[] = [
  {
    slug: "nintendo",
    name: "Nintendo",
    companies: [
      "nintendo",
      "nintendo-entertainment-*",
      "nintendo-ead-*",
      "nintendo-epd-*",
      "nintendo-r-d*",
      "nintendo-r-and-d*",
      "nintendo-spd*",
      "nintendo-software-technology",
    ],
  },
  { slug: "capcom", name: "Capcom", companies: ["capcom", "capcom-*"] },
  { slug: "konami", name: "Konami", companies: ["konami", "konami-*"] },
  {
    slug: "sega",
    name: "Sega",
    companies: ["sega", "sega-*", "sonic-team", "amusement-vision", "smilebit", "ryu-ga-gotoku-studio--1"],
  },
  { slug: "bandai-namco", name: "Bandai Namco", companies: ["namco", "namco-*", "namcot", "bandai", "bandai-namco-*"] },
  { slug: "square-enix", name: "Square Enix", companies: ["square", "square-*", "enix"] },
  { slug: "electronic-arts", name: "EA", companies: ["electronic-arts", "electronic-arts-*", "ea-*"] },
  { slug: "ubisoft", name: "Ubisoft", companies: ["ubisoft-*", "ubi-soft-*"] },
  {
    slug: "activision",
    name: "Activision",
    companies: [
      "activision",
      "activision-*",
      "treyarch",
      "infinity-ward",
      "raven-software",
      "neversoft-entertainment",
      "sledgehammer-games",
      "vicarious-visions",
    ],
  },
  {
    slug: "playstation-studios",
    name: "PlayStation Studios",
    companies: [
      "sce-*",
      "sie-*",
      "sony-interactive-studios-america",
      "naughty-dog",
      "insomniac-games",
      "sucker-punch-productions",
      "guerrilla-games",
      "polyphony-digital",
      "media-molecule",
      "santa-monica-studio--1",
      "bend-studio",
    ],
  },
  {
    slug: "xbox-game-studios",
    name: "Xbox Game Studios",
    companies: [
      "microsoft",
      "microsoft-*",
      "343-industries",
      "the-coalition",
      "playground-games",
      "turn-10-studios",
      "mojang-studios",
    ],
  },
  {
    slug: "koei-tecmo",
    name: "Koei Tecmo",
    companies: ["koei", "koei-tecmo*", "tecmo", "tecmo-koei-games", "omega-force", "team-ninja", "gust"],
  },
  { slug: "rockstar", name: "Rockstar", companies: ["rockstar-*"] },
  { slug: "bethesda", name: "Bethesda", companies: ["bethesda-game-studios", "bethesda-softworks"] },
  { slug: "atlus", name: "Atlus", companies: ["atlus", "atlus-*"] },
  { slug: "snk", name: "SNK", companies: ["snk", "snk-*"] },
  { slug: "taito", name: "Taito", companies: ["taito", "taito-*"] },
  { slug: "bioware", name: "BioWare", companies: ["bioware", "bioware-*"] },
  { slug: "sierra", name: "Sierra", companies: ["sierra", "sierra-*"] },
  { slug: "westwood", name: "Westwood", companies: ["westwood-*"] },
  { slug: "codemasters", name: "Codemasters", companies: ["codemasters", "codemasters-*"] },
  { slug: "spike-chunsoft", name: "Spike Chunsoft", companies: ["spike-chunsoft", "chunsoft"] },
  { slug: "traveller-s-tales", name: "Traveller's Tales", companies: ["traveller-s-tales", "tt-games"] },
  { slug: "sonic-team", name: "Sonic Team", companies: ["sonic-team", "sonic-team-*"] },
  { slug: "maxis", name: "Maxis", companies: ["maxis", "maxis-*"] },
];

export const PUBLISHER_GROUPS: CompanyGroupSeed[] = [
  { slug: "nintendo", name: "Nintendo", companies: ["nintendo", "nintendo-of-*"] },
  { slug: "sega", name: "Sega", companies: ["sega", "sega-*"] },
  {
    slug: "sony",
    name: "Sony",
    companies: ["sony", "sony-computer-entertainment*", "sony-interactive-entertainment", "sony-imagesoft"],
  },
  { slug: "microsoft", name: "Microsoft", companies: ["microsoft", "microsoft-*", "xbox-game-studios"] },
  { slug: "electronic-arts", name: "EA", companies: ["electronic-arts", "electronic-arts-*", "ea-*"] },
  { slug: "activision", name: "Activision", companies: ["activision", "activision-*"] },
  { slug: "ubisoft", name: "Ubisoft", companies: ["ubisoft-entertainment", "ubi-soft-entertainment"] },
  { slug: "square-enix", name: "Square Enix", companies: ["square", "square-*", "enix", "enix-*"] },
  { slug: "capcom", name: "Capcom", companies: ["capcom", "capcom-*"] },
  { slug: "konami", name: "Konami", companies: ["konami", "konami-*"] },
  { slug: "bandai-namco", name: "Bandai Namco", companies: ["namco", "namco-*", "namcot", "bandai", "bandai-namco-*"] },
  { slug: "koei-tecmo", name: "Koei Tecmo", companies: ["koei", "koei-tecmo*", "tecmo", "tecmo-koei-games"] },
  { slug: "take-two", name: "Take-Two", companies: ["take-two-interactive", "2k", "2k-*", "rockstar-games"] },
  { slug: "warner-bros", name: "Warner Bros.", companies: ["wb-games", "warner-bros-*"] },
  { slug: "atari", name: "Atari", companies: ["atari", "atari-*", "infogrames", "infogrames-*"] },
  { slug: "acclaim", name: "Acclaim", companies: ["acclaim", "acclaim-*"] },
  { slug: "midway", name: "Midway", companies: ["midway", "midway-*"] },
  { slug: "snk", name: "SNK", companies: ["snk", "snk-*"] },
  { slug: "taito", name: "Taito", companies: ["taito", "taito-*"] },
  { slug: "hudson-soft", name: "Hudson Soft", companies: ["hudson-soft"] },
  { slug: "nis-america", name: "NIS America", companies: ["nis-america", "nippon-ichi-software"] },
  { slug: "disney", name: "Disney", companies: ["disney", "disney-*", "walt-disney-*", "buena-vista-*"] },
];

// ── Engines ────────────────────────────────────────────────────────────────────────────────────────────

/** Engine families (every version counts). Single engines with enough games are facets too (Unreal Engine 3). */
export const ENGINE_GROUPS: CompanyGroupSeed[] = [
  { slug: "unreal", name: "Unreal Engine", companies: ["unreal", "unreal-engine-*"] },
  { slug: "unity", name: "Unity", companies: ["unity", "unity-*", "unity3d"] },
  { slug: "gamemaker", name: "GameMaker", companies: ["gamemaker", "gamemaker-*", "game-maker-*"] },
  { slug: "rpg-maker", name: "RPG Maker", companies: ["rpg-maker", "rpg-maker-*"] },
  { slug: "renpy", name: "Ren'Py", companies: ["renpy", "renpy--1", "renpy-visual-novel-engine"] },
  { slug: "id-tech", name: "id Tech", companies: ["id-tech-*"] },
  { slug: "source", name: "Source", companies: ["source", "source-2"] },
  { slug: "frostbite", name: "Frostbite", companies: ["frostbite", "frostbite-*"] },
  { slug: "cryengine", name: "CryEngine", companies: ["cryengine", "cryengine-*"] },
];

/** Engines that aren't game engines a player would recognise (middleware, codecs, platforms, placeholders). */
export const EXCLUDED_ENGINES: readonly string[] = [
  "proprietary-engine",
  "custom-*",
  "havok*",
  "physx",
  "fmod",
  "java",
  "html5",
  "adobe-*",
  "neo-geo-mvs",
  "net-yaroze",
  "truemotion",
  "sega-naomi",
  "kinetica",
  "microsoft-xna",
  "phyreengine",
  "monogame",
  "fna",
  "ogre",
  "kex",
];

// ── Genres, themes, modes, perspectives, keywords ─────────────────────────────────────────────────────

const head = (en: string, es: string, esGender: "m" | "f" = "m"): Phrases => ({ head: { en, es, esGender } });
const modifier = (en: string, es: string): Phrases => ({ modifier: { en, es } });

export const GENRE_PHRASES: Record<string, Phrases> = {
  "role-playing-rpg": head("RPGs", "RPG"),
  shooter: head("shooters", "shooters"),
  platform: head("platformers", "juegos de plataformas"),
  puzzle: head("puzzle games", "juegos de puzles"),
  strategy: head("strategy games", "juegos de estrategia"),
  "turn-based-strategy-tbs": head("turn-based strategy games", "juegos de estrategia por turnos"),
  "real-time-strategy-rts": head("real-time strategy games", "juegos de estrategia en tiempo real"),
  tactical: head("tactical games", "juegos tácticos"),
  simulator: head("simulation games", "simuladores"),
  sport: head("sports games", "juegos de deportes"),
  racing: head("racing games", "juegos de carreras"),
  fighting: head("fighting games", "juegos de pelea"),
  "hack-and-slash-beat-em-up": head("beat 'em ups and hack and slash games", "beat 'em ups y hack and slash"),
  "point-and-click": head("point-and-click games", "aventuras point-and-click", "f"),
  "visual-novel": head("visual novels", "novelas visuales", "f"),
  "card-and-board-game": head("card and board games", "juegos de cartas y de mesa"),
  music: head("music games", "juegos musicales"),
  indie: head("indie games", "juegos indie"),
  adventure: head("adventure games", "juegos de aventura"),
  arcade: head("arcade-style games", "juegos de estilo arcade"),
  pinball: head("pinball games", "juegos de pinball"),
  "quiz-trivia": head("quiz games", "juegos de preguntas"),
  moba: head("MOBAs", "MOBA"),
};

/** Categories by IGDB game type (D39): remakes and remasters together. */
export const GAME_TYPE_GROUPS: { slug: string; types: readonly string[]; phrases: Phrases }[] = [
  { slug: "remakes-remasters", types: ["remake", "remaster"], phrases: head("remakes and remasters", "remakes y remasters") },
];

/**
 * "Words in the title" (D40, reviewed with their counts after step 13): a title matches when one of its words
 * starts with the word, in any case ("Dark" matches Dark Souls and Darksiders, "Star" matches Star Wars and
 * StarCraft, but "King" doesn't match The Walking Dead and "Night" doesn't match Knight).
 */
/** Title words that only match a whole word, singular or plural ("War" and "Wars", not Warcraft or Wario). */
export const WHOLE_WORD_TITLE_WORDS: ReadonlySet<string> = new Set(["War"]);

export const TITLE_WORDS: readonly string[] = [
  "Super",
  "Mega",
  "Legend",
  "Dragon",
  "Dark",
  "Shadow",
  "Night",
  "Dead",
  "Blood",
  "Star",
  "War",
  "Space",
  "World",
  "Kingdom",
  "King",
  "Knight",
  "Hero",
  "Quest",
  "Adventure",
  "Tale",
  "Chronicle",
  "Fantasy",
  "Battle",
  "Fighter",
  "Ninja",
  "Party",
  "Island",
  "City",
  "Zero",
  "Ultimate",
  "Simulator",
  "Ghost",
  "Mario",
];

/** Themes left out: "Action" (most of the catalogue), "Non-fiction" and "Erotic". */
export const THEME_PHRASES: Record<string, Phrases> = {
  fantasy: modifier("fantasy", "de fantasía"),
  "science-fiction": modifier("sci-fi", "de ciencia ficción"),
  horror: modifier("horror", "de terror"),
  comedy: modifier("comedy", "de comedia"),
  historical: modifier("historical", "históric{o}s"),
  kids: modifier("kids'", "infantiles"),
  "open-world": modifier("open-world", "de mundo abierto"),
  mystery: modifier("mystery", "de misterio"),
  warfare: modifier("war", "bélic{o}s"),
  survival: modifier("survival", "de supervivencia"),
  party: modifier("party", "de fiesta"),
  romance: modifier("romance", "de romance"),
  sandbox: modifier("sandbox", "sandbox"),
  educational: modifier("educational", "educativ{o}s"),
  drama: modifier("drama", "de drama"),
  stealth: modifier("stealth", "de sigilo"),
  business: modifier("business", "de negocios"),
  thriller: modifier("thriller", "de suspenso"),
  "4x-explore-expand-exploit-and-exterminate": modifier("4X", "4X"),
};

/** "Single player" is left out: nearly every game has it. */
export const GAME_MODE_PHRASES: Record<string, Phrases> = {
  multiplayer: modifier("multiplayer", "multijugador"),
  "co-operative": modifier("co-op", "cooperativ{o}s"),
  "split-screen": modifier("split-screen", "con pantalla dividida"),
  "massively-multiplayer-online-mmo": head("MMOs", "juegos MMO"),
  "battle-royale": head("battle royale games", "juegos battle royale"),
};

/** "Auditory" and "Text" (applied loosely in IGDB) are left out. */
export const PERSPECTIVE_PHRASES: Record<string, Phrases> = {
  "first-person": modifier("first-person", "en primera persona"),
  "third-person": modifier("third-person", "en tercera persona"),
  "side-view": modifier("side-view", "con vista lateral"),
  "bird-view-slash-isometric": modifier("top-down and isometric", "con vista cenital o isométrica"),
  "virtual-reality": modifier("VR", "de realidad virtual"),
};

export interface KeywordGroupSeed {
  slug: string;
  /** IGDB keyword slugs (all in `CURATED_KEYWORD_SLUGS`). */
  keywords: string[];
  phrases: Phrases;
}

/** Series (franchise or collection) whose IGDB name reads badly, by facet key: the name categories use instead. */
export const SERIES_NAMES: Record<string, string> = {
  "franchise:sonic-the-hedgehog": "Sonic the Hedgehog",
  "franchise:romance-of-the-three-kingdoms-koei": "Romance of the Three Kingdoms",
};

/** Curated keyword categories (D12: JRPGs come from the keyword `jrpg`), synonyms grouped. */
export const KEYWORD_GROUPS: KeywordGroupSeed[] = [
  { slug: "jrpg", keywords: ["jrpg"], phrases: head("JRPGs", "RPG japoneses") },
  { slug: "metroidvania", keywords: ["metroidvania"], phrases: head("metroidvanias", "metroidvanias") },
  { slug: "soulslike", keywords: ["soulslike"], phrases: head("soulslikes", "soulslikes") },
  {
    slug: "roguelike",
    keywords: ["roguelike", "roguelite", "action-roguelike"],
    phrases: head("roguelikes and roguelites", "roguelikes y roguelites"),
  },
  {
    slug: "shoot-em-up",
    keywords: ["shoot-em-up", "shmup", "bullet-hell"],
    phrases: head("shoot 'em ups", "shoot 'em ups"),
  },
  { slug: "survival-horror", keywords: ["survival-horror"], phrases: head("survival horror games", "juegos de survival horror") },
  { slug: "tower-defense", keywords: ["tower-defense"], phrases: head("tower defense games", "juegos de tower defense") },
  {
    slug: "deck-building",
    keywords: ["deck-building--1", "card-based-combat"],
    phrases: head("deck-building games", "juegos de construcción de mazos"),
  },
  { slug: "farming", keywords: ["farming", "farming-simulator"], phrases: head("farming games", "juegos de granja") },
  { slug: "zombies", keywords: ["zombies"], phrases: modifier("zombie", "de zombis") },
  { slug: "vampires", keywords: ["vampire", "vampires"], phrases: modifier("vampire", "de vampiros") },
  // "with ghosts": "Ghost turn-based strategy games" read as a kind of strategy game.
  { slug: "ghosts", keywords: ["ghosts"], phrases: { qualifier: { en: "with ghosts", es: "con fantasmas" } } },
  { slug: "pirates", keywords: ["pirates"], phrases: modifier("pirate", "de piratas") },
  { slug: "ninjas", keywords: ["ninja"], phrases: modifier("ninja", "de ninjas") },
  { slug: "samurai", keywords: ["samurai"], phrases: modifier("samurai", "de samuráis") },
  { slug: "robots", keywords: ["robots"], phrases: modifier("robot", "de robots") },
  { slug: "aliens", keywords: ["aliens", "alien-invasion"], phrases: modifier("alien", "de alienígenas") },
  { slug: "dinosaurs", keywords: ["dinosaurs"], phrases: modifier("dinosaur", "de dinosaurios") },
  { slug: "mechs", keywords: ["mech", "mecha"], phrases: modifier("mecha", "de mechas") },
  { slug: "cyberpunk", keywords: ["cyberpunk"], phrases: modifier("cyberpunk", "cyberpunk") },
  { slug: "post-apocalyptic", keywords: ["post-apocalyptic"], phrases: modifier("post-apocalyptic", "postapocalíptic{o}s") },
  { slug: "medieval", keywords: ["medieval"], phrases: modifier("medieval", "medievales") },
  { slug: "space", keywords: ["space"], phrases: modifier("space", "espaciales") },
  { slug: "motorsports", keywords: ["motorsports"], phrases: modifier("motorsport", "de automovilismo") },
  {
    slug: "based-on-movie",
    keywords: ["based-on-movie", "movie-tie-in"],
    phrases: { qualifier: { en: "based on movies", es: "basad{o}s en películas" } },
  },
  {
    slug: "based-on-tv-show",
    keywords: ["based-on-tv-show"],
    phrases: { qualifier: { en: "based on TV shows", es: "basad{o}s en series de TV" } },
  },
  {
    slug: "female-protagonist",
    keywords: ["female-protagonist"],
    phrases: { qualifier: { en: "with a female protagonist", es: "con protagonista femenina" } },
  },
];

// ── Age ratings and regions ────────────────────────────────────────────────────────────────────────────

/** Regions with "released only in …" categories (IGDB release_region ids). */
export const REGION_ONLY: { slug: string; regionId: number; en: string; es: string }[] = [
  { slug: "japan", regionId: 5, en: "Japan", es: "Japón" },
  { slug: "north-america", regionId: 2, en: "North America", es: "Norteamérica" },
  { slug: "europe", regionId: 1, en: "Europe", es: "Europa" },
];

/** Whether an IGDB slug matches a seed pattern (`capcom-*` is a prefix). */
export function slugMatches(slug: string, pattern: string): boolean {
  return pattern.endsWith("*") ? slug.startsWith(pattern.slice(0, -1)) : slug === pattern;
}

export const matchesAny = (slug: string, patterns: readonly string[]) => patterns.some((p) => slugMatches(slug, p));
