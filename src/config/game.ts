/**
 * Every tunable number in Loot Drop lives here (docs/CLAUDE_CODE_PROMPT.md, spec §3–§6). Values are the
 * spec's starting values, except the boss requirements tuned in step 25 with simulated runs (`npm run tuning:simulate`).
 */

/** Rarity tiers from most to least common (spec §4). */
export type TierShares = Readonly<Record<"common" | "uncommon" | "rare" | "epic" | "legendary", number>>;

/** One tier's chest-reveal effects (`GAME_CONFIG.reveal.tiers`, DECISIONS L3). */
export interface RevealTierEffects {
  rays: number;
  rayLength: number;
  spin: boolean;
  sparks: number;
  sparkReach: number;
  wash: number;
  glow: number;
  flash: number;
}

export interface ModeConfig {
  /** Seconds a room's input stays open (spec §3). */
  roomTimerSeconds: number;
  /** Guesses per room: Normal allows one retry after the first wrong guess, Hardcore none. */
  attemptsPerRoom: number;
  /**
   * Share of a category's total popularity each tier covers, in percent, walking from the most popular
   * answer down (spec §4). Must add up to 100.
   */
  tierShares: TierShares;
  /** Characters typed before autocomplete answers (D10). */
  autocompleteMinChars: number;
  /** Autocomplete shows cover art (D10: Normal only). */
  autocompleteCovers: boolean;
  /** Category pool-size rules (spec §6.2, D9), used by the category engine from step 6. */
  pool: {
    minGames: number;
    maxGames: number;
    /** Normal only: answers that must sit in the top popularity quartile of the Normal pool. */
    minTopQuartileGames: number;
    /**
     * Hardcore only: floor-eligible (well-known) answers a category must have, on top of the spec's rule.
     * 0 = the spec as written (any 15–150 games, even if none is well known).
     */
    minFloorEligibleGames: number;
    /** A single-facet category of one of these kinds may have any number of games above the minimum (D39). */
    uncappedKinds: readonly string[];
    /** The same for single categories, by key ("genre:indie", D40). */
    uncappedKeys: readonly string[];
    /** A lower or higher `minGames` for single-facet categories of a kind (D39). */
    minGamesByKind: Readonly<Partial<Record<string, number>>>;
  };
}

/** Gear Score needed to defeat the boss in each mode (spec §3, §13), for puzzle days from `from` on. */
export interface BossRequirements {
  from: string;
  normal: number;
  hardcore: number;
}

export const GAME_CONFIG = {
  /** Rooms per run, one item slot each (spec §2). */
  rooms: 7,

  /**
   * Boss requirements by puzzle date (D73; read them with `bossRequirement(mode, date)`). An entry holds from its
   * `from` day until the next entry's; the first also covers every earlier date (the browser tests' date, D18). A
   * run is judged by its puzzle's date, so new numbers never re-judge a finished run: to change them, add an entry
   * dated on a day nobody has played yet (after the deploy), and never edit an entry whose days have been played.
   */
  bossRequirements: [
    // The spec's starting values.
    { from: "2026-12-01", normal: 150, hardcore: 250 },
    // Step 25 (D74): simulated runs put about 35 % of Normal players and 30 % of Hardcore players past these.
    { from: "2026-12-15", normal: 200, hardcore: 50 },
  ] as readonly BossRequirements[],

  modes: {
    normal: {
      roomTimerSeconds: 30,
      attemptsPerRoom: 2,
      // D38: Common < 20 %, Uncommon 20–30, Rare 30–40, Epic 40–70, Legendary 70 % and over (the spec had 50/30/15/4/1).
      tierShares: { common: 20, uncommon: 10, rare: 10, epic: 30, legendary: 30 },
      autocompleteMinChars: 2,
      autocompleteCovers: true,
      pool: {
        minGames: 40,
        maxGames: 400,
        minTopQuartileGames: 10,
        minFloorEligibleGames: 0,
        // D39: the 5-year ranges and remakes/remasters are wanted although they hold hundreds of well-known games.
        uncappedKinds: ["range", "gameType"],
        // D40: these genres on their own instead of by decade.
        uncappedKeys: [
          "genre:arcade",
          "genre:indie",
          "genre:music",
          "genre:point-and-click",
          "genre:puzzle",
          "genre:simulator",
        ],
        // D39: smaller studios (FromSoftware, Naughty Dog, Valve…) with 25+ well-known games.
        minGamesByKind: { developer: 25 },
      },
    },
    hardcore: {
      roomTimerSeconds: 15,
      attemptsPerRoom: 1,
      tierShares: { common: 40, uncommon: 30, rare: 20, epic: 8, legendary: 2 },
      autocompleteMinChars: 4,
      autocompleteCovers: false,
      pool: { minGames: 15, maxGames: 150, minTopQuartileGames: 0, minFloorEligibleGames: 0, uncappedKinds: [], uncappedKeys: [], minGamesByKind: {} },
    },
  } satisfies Record<string, ModeConfig>,

  /** Gear Score per tier; an empty slot (wrong answer or timeout) scores 0 (spec §4). */
  gearScore: { common: 10, uncommon: 25, rare: 45, epic: 70, legendary: 100 } satisfies TierShares,

  /** Extra time the server accepts after a room's timer ends, for network latency (spec §7, D14). */
  latencyGraceMs: 1500,

  autocomplete: {
    /** Exact alias matches ("FF7", "KH2") answer from this many characters, even in Hardcore (D10). */
    exactAliasMinChars: 2,
    maxResults: 8,
    /** The input waits this long after the last keystroke before searching. */
    debounceMs: 200,
  },

  /**
   * Between rooms (spec §10.1, PLAN.md steps 13 and 29). After an answer: walk to the chest, open it, hold the loot
   * (or show the failure); then the game waits for the player (D88). Going on: walk out through the door, fade, walk
   * into the next room, whose timer only starts then. Each half has its limit, not counting the server's replies:
   * from the answer's reply to the way on showing, `maxOutcomeMs` plus the tier's `extraRevealHoldMs` (DECISIONS L3);
   * from the tap to asking for the next room, `maxAdvanceMs`.
   */
  transitions: {
    walkToChestMs: 350,
    chestOpenMs: 250,
    /** How long the loot stays up before it flies to its slot and the way on shows. */
    revealHoldMs: 900,
    /** Epic and Legendary loot stays up longer (DECISIONS L3); this time adds to `maxOutcomeMs` for that room. */
    extraRevealHoldMs: { epic: 250, legendary: 500 } as Readonly<Partial<Record<"common" | "uncommon" | "rare" | "epic" | "legendary", number>>>,
    /** A wrong answer or a timeout: after trying the chest, it stays locked (or lies open and empty) this long. */
    missHoldMs: 700,
    walkOutMs: 450,
    /** Fade between rooms (each way). */
    fadeMs: 150,
    walkInMs: 400,
    /** From the answer's reply to the way on showing (the outcome's plan is 1.5 s; a miss 1.3 s). */
    maxOutcomeMs: 1600,
    /** From the tap (or Enter) to asking for the next room (the walk out, the fade and the walk in: 1.0 s). */
    maxAdvanceMs: 1100,
  },

  /**
   * The chest and item reveal (DECISIONS L3, set E "rays, spin and sparks"; PLAN.md step 15). Times count from
   * the moment the adventurer reaches the chest, inside `transitions.chestOpenMs` + the hold.
   */
  reveal: {
    /** The lid opens after this anticipation (at most `transitions.chestOpenMs`). */
    lidOpensAtMs: 200,
    /** The item rises out of the chest over this long. */
    riseMs: 360,
    /** The label appears this long before the item has fully risen. */
    labelLeadMs: 100,
    /** After the hold, the item flies to its inventory slot while the adventurer walks out (at most `walkOutMs`). */
    flyToSlotMs: 350,
    /** The slot flashes in the tier's colour when the item lands. */
    slotFlashMs: 400,
    /** The rays fade out this long after the item leaves. */
    raysFadeMs: 150,
    sparkMs: 650,
    /** Sparks leave in up to 4 waves this far apart. */
    sparkWaveMs: 30,
    /** Common's puff of dust. */
    puffMs: 600,
    /**
     * Per tier: rays turning behind the item (count, length in scene pixels), the item spinning as it rises, sparks
     * (count, reach in scene pixels), the room's light in the tier colour (peak opacity), the item's glow, and a
     * flash over the room (peak opacity).
     */
    tiers: {
      common: { rays: 0, rayLength: 0, spin: false, sparks: 0, sparkReach: 0, wash: 0, glow: 0.6, flash: 0 },
      uncommon: { rays: 6, rayLength: 12, spin: false, sparks: 0, sparkReach: 0, wash: 0.05, glow: 0.8, flash: 0 },
      rare: { rays: 8, rayLength: 16, spin: true, sparks: 0, sparkReach: 0, wash: 0.1, glow: 1, flash: 0 },
      epic: { rays: 10, rayLength: 22, spin: true, sparks: 24, sparkReach: 24, wash: 0.15, glow: 1.3, flash: 0 },
      legendary: { rays: 14, rayLength: 70, spin: true, sparks: 36, sparkReach: 34, wash: 0.22, glow: 1.7, flash: 0.5 },
    } as Readonly<Record<"common" | "uncommon" | "rare" | "epic" | "legendary", RevealTierEffects>>,
    flashMs: 260,
    /** A wrong answer: the chest rattles (3 shakes) and a padlock pops up. */
    rattleAtMs: 120,
    rattleShakeMs: 240,
    padlockAtMs: 150,
    /** A timeout: the chest opens dark and empty; dust, then two moths fly out. */
    dustMs: 900,
    mothMs: 900,
    /** Failure effects (padlock, darkness) linger this long into the walk out. */
    failLingerMs: 300,
  },

  /**
   * The boss fight after room 7 (PLAN.md step 17, DECISIONS L4: strike exchange). Times in ms from the moment the
   * adventurer faces the boss; the walk from room 7 into the boss room uses `transitions` (walk out, fade, walk in).
   * Every fight lasts `minFightMs`–`maxFightMs` (spec §10.1: 2–4 s).
   */
  boss: {
    /** In the boss room, a pause facing the boss (the stakes in the dialogue box) before the fight starts. */
    standoffMs: 1000,
    /** The adventurer steps up to the boss. */
    approachMs: 300,
    /** One strike per item, this far apart. */
    strikeEveryMs: 230,
    /** A strike lands this long after it starts (the lunge lasts `strikeLungeMs`). */
    strikeImpactMs: 110,
    strikeLungeMs: 140,
    /** The boss flashes when hit, then crumbles. */
    hitFlashMs: 80,
    crumbleMs: 600,
    /** After the seventh strike, the boss's lunge starts this long after the strike ends and lands after `counterHitMs`. */
    counterGapMs: 40,
    counterHitMs: 200,
    /** The outcome label appears this long after the deciding hit. */
    labelAfterKillMs: 400,
    labelAfterHitMs: 350,
    /** The fight ends this long after the deciding hit (a win waits for the crumble). */
    endAfterKillMs: 1100,
    endAfterHitMs: 800,
    minFightMs: 2000,
    maxFightMs: 4000,
    /** Reduced motion: the standoff, a fade to the outcome at `switchMs`, the label, the end. */
    reducedSwitchMs: 900,
    reducedLabelMs: 1050,
    reducedTotalMs: 2200,
  },

  /** Room screen layout (DECISIONS L2). */
  /**
   * The result screen (spec §8, DECISIONS L6: the character sheet). Entrance times count from the moment it
   * shows; with reduced motion every piece fades in at once over `fadeMs`.
   */
  result: {
    /** Each room's reveal lists this many of the most common valid answers, and this many of the rarest. */
    revealCommon: 3,
    revealRarest: 3,
    /**
     * A room's reveal switches from the frozen popularity order to real answers once this many players have
     * answered it correctly (spec §8).
     */
    realAnswersMin: 100,
    /** The GS bar's scale: the larger of the requirement and the GS, times these, so the mark and the fill fit. */
    meterScaleOverRequirement: 1.5,
    meterScaleOverGs: 1.1,
    /** The outcome banner drops in. */
    bannerAtMs: 0,
    bannerMs: 480,
    /** The GS counts up. */
    meterAtMs: 300,
    meterCountMs: 900,
    /** The slots pop in, in room order, this far apart. */
    slotsAtMs: 500,
    slotEveryMs: 110,
    slotPopMs: 360,
    /** The room rows rise, in order, this far apart; then the share block. */
    rowsAtMs: 1360,
    rowEveryMs: 60,
    shareAtMs: 1800,
    riseMs: 420,
    /** Reduced motion. */
    fadeMs: 250,
    /** "Copiado" shows this long after copying the share text. */
    copiedMs: 2000,
  },

  /**
   * The home screen (DECISIONS L7: the camp by the castle). Entrance times count from the moment it shows; with
   * reduced motion the scene and the picker fade in together over `fadeMs` and the castle's light switches at once.
   */
  home: {
    /** Choosing Hardcore lights the castle red: the light fades in (and out) over this long. */
    castleFadeMs: 600,
    /** The scene fades in, then the mode picker rises under it. */
    sceneFadeAtMs: 0,
    sceneFadeMs: 250,
    pickerRiseAtMs: 200,
    pickerRiseMs: 420,
    /** Reduced motion. */
    fadeMs: 250,
    /** The room being played breathes in the mode's slot row, once per this long. */
    currentRoomPulseMs: 1200,
    /**
     * The scene's size: the largest whole number of CSS pixels per scene pixel, within [min, max], that fits the
     * visible width less `reserveWidthPx` and the visible height less `reserveHeightPx` (the header, the picker
     * and the footer under it). Phones keep both modes, the countdown and the button on the first screen.
     */
    scenePixel: {
      phone: { min: 2, max: 4, reserveWidthPx: 24, reserveHeightPx: 330 },
      wide: { min: 2, max: 7, reserveWidthPx: 96, reserveHeightPx: 272 },
    },
    /** Tap targets inside the scene are at least this big (WCAG 2.5.5). */
    minTapPx: 44,
  },

  ui: {
    /** Layout C (side panel) from this visible width; layout A below it. */
    wideLayoutFromPx: 768,
    /** Autocomplete rows shown with the on-screen keyboard open, and otherwise. */
    suggestionsWithKeyboard: 3,
    suggestions: 5,
    /** Category names up to this many characters may use the pixel font; longer ones never do (L2). */
    pixelLabelMaxChars: 14,
    /** The timer turns amber, then red, in a room's last seconds. */
    timerWarnSeconds: 10,
    timerDangerSeconds: 5,
    /** Desktop (layout C): the scene and the side panel together never get wider than this, centred. */
    maxScreenWidthPx: 1440,
    /** …and never taller than this: on a taller visible area it sits in the middle, on a whole pixel. */
    maxScreenHeightPx: 900,
  },

  popularity: {
    /**
     * Prior (D7): `playedWeight · norm(log(1 + Played · playedScale)) + ratingWeight · norm(log(1 + ratings))`,
     * each term min–max normalised over the catalogue (`src/lib/popularity/prior.ts`).
     */
    playedWeight: 0.6,
    ratingWeight: 0.4,
    /** IGDB "Played" values are tiny fractions (≈ 1e-6 to 1e-2); scaled before the log. */
    playedScale: 1e6,
    /** Normal's popularity floor: games at or above this percentile of the catalogue (spec §5.4, D8). */
    normalFloorPercentile: 70,
    /**
     * Player-data blend (spec §5.5, `src/lib/popularity/blend.ts`): `blended = w · observed + (1 − w) · prior` with
     * `w = n / (n + blendConstant)`, n being the game's valid answers and `observed = log(1 + n) / log(1 + max n)`.
     */
    blendConstant: 200,
  },

  /** The nightly job (`/api/cron/daily`, PLAN.md step 24): 22:00 UTC, before the next puzzle day starts (D15). */
  cron: {
    /** `rate_limits` windows older than this are deleted (the longest window is an hour). */
    rateLimitRetentionHours: 24,
    /** `CRON_SECRET` shorter than this leaves the job disabled. */
    minSecretLength: 16,
  },

  day: {
    /** Hour (UTC) a new puzzle starts (spec §6.5). */
    resetHourUtc: 0,
    /** Puzzle #1. Placeholder until step 27; dates before it never count toward stats (D18). */
    launchDate: "2026-12-01",
  },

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

  /**
   * Request limits (best effort, D34). The read endpoints (search, puzzle, run, result, health) use an in-memory
   * window per IP on each server instance; the write endpoints count in `loot_drop.rate_limits`, per player (run
   * creation per IP too). Per-IP numbers leave room for many players behind one address (a school, a carrier's
   * shared mobile IP; step 26): a player sends about one search per second while typing, and one run per mode a day.
   */
  rateLimits: {
    /** Autocomplete, per IP (the CDN also caches each `(q, mode)`). */
    search: { limit: 150, windowSeconds: 10 },
    /** Run creation or resume, per IP… */
    runs: { limit: 120, windowSeconds: 60 },
    /** …and per player (a page load sends one). */
    runsPerPlayer: { limit: 10, windowSeconds: 60 },
    /** `GET /api/puzzle`, `/api/runs/:id` and `/api/runs/:id/result`, per IP (the play page sends one or two). */
    reads: { limit: 120, windowSeconds: 10 },
    /** `GET /api/health`, per IP (it queries the database). */
    health: { limit: 30, windowSeconds: 10 },
    rooms: { limit: 60, windowSeconds: 60 },
    answers: { limit: 40, windowSeconds: 60 },
    /** Answer reports ("Creo que era correcta"), per player; a run can report each wrong guess once anyway. */
    reports: { limit: 10, windowSeconds: 60 },
    /** Admin login attempts (step 23), right or wrong, per IP… */
    adminLogin: { limit: 5, windowSeconds: 900 },
    /** …and from every IP together, so rotating addresses doesn't help a password guesser. */
    adminLoginGlobal: { limit: 30, windowSeconds: 3600 },
  },

  /** The admin page (PLAN.md step 23, spec §6.4). */
  admin: {
    /** How long a login lasts. */
    sessionHours: 12,
    /** `ADMIN_PASSWORD` and `ADMIN_SESSION_SECRET` shorter than these leave the admin page disabled. */
    minPasswordLength: 12,
    minSecretLength: 32,
    /** Room names (either language) after trimming: the generator's longest is 70 characters. */
    roomName: { minLength: 3, maxLength: 80 },
    /** Upcoming days the puzzles page lists after today. */
    daysAhead: 7,
    /** Options a reroll offers at a time. */
    rerollOptions: 3,
    /** Days of player data the tuning panel shows (from launch on, D18). */
    tuningDays: 30,
    /** Width of a bar of the tuning panel's GS distribution. */
    gsBucket: 50,
  },

  puzzles: {
    /**
     * Two rooms of one run may share at most this share of the smaller room's games (so "Final Fantasy" as a
     * franchise and as a collection never meet in one run).
     */
    maxRoomOverlap: 0.5,
  },

  /**
   * The puzzle generator (PLAN.md step 22, spec §6.4): candidate puzzles for upcoming days, several per day and
   * mode, seeded by date, ranked by a quality score. Rooms keep the order they're drawn in (D51: no difficulty arc).
   */
  generator: {
    /** Days ahead `npm run puzzles:generate` fills by default (spec §6.4). */
    daysAhead: 7,
    /** Candidates kept per day and mode, best first. */
    candidatesPerDay: 5,
    /** Runs built per day and mode; the best `candidatesPerDay` (that differ enough) are kept. */
    attemptsPerDay: 60,
    /** Two candidates of the same day share at most this many categories, so the admin has real alternatives. */
    maxSharedCategories: 2,
    /**
     * How templates are drawn: facet weights (`categories.facetWeights`) × (the template's number of categories) ^
     * this. 0 draws every template alike (Hardcore: thousands of categories per template); 0.5 lets Normal's big
     * templates (36 genre-and-decade, 33 title words) come up more often than its one-category ones (remakes).
     */
    templateSizeExponent: { normal: 0.5, hardcore: 0.25 } as Record<"normal" | "hardcore", number>,
    /**
     * Facet kinds grouped by what they ask about, for variety: a run uses at most `maxRoomsPerGroup` rooms that
     * touch one group and `maxRoomsPerKind` rooms that touch one kind (a room touches each group of its parts once).
     */
    facetGroups: {
      platform: ["platform", "platformGroup", "platformFamily", "platformYear", "launchTitle", "exclusive", "platformCount", "regionOnly"],
      company: ["developer", "publisher", "engine"],
      series: ["franchise", "collection"],
      genre: ["genre", "theme", "keyword", "gameMode", "perspective"],
      time: ["year", "decade", "range"],
      other: ["gameType", "titleWord", "ageRating", "score"],
    } as Record<string, readonly string[]>,
    maxRoomsPerGroup: { normal: 2, hardcore: 4 } as Record<"normal" | "hardcore", number>,
    maxRoomsPerKind: { normal: 2, hardcore: 3 } as Record<"normal" | "hardcore", number>,
    /**
     * Cooldown, against the other days' puzzles of the same mode (the chosen one, or for an earlier day without
     * one, its top candidate): a category isn't used again within `categoryDays` days before or after, a facet
     * value ("Castlevania", "Sega Saturn") within `valueDays`, and within `overlapDays` no category may share more
     * than `puzzles.maxRoomOverlap` of its games with one used nearby (D31 across days: "Mario games" and "Games
     * with “Mario” in the title" are different keys but the same answers). Years, decades and ranges qualify too
     * many categories to cool down as values; as whole categories ("Juegos lanzados entre 1990 y 1994") they do.
     * `kindDays` cools down a whole facet kind: the ranking likes title words (Normal) and critic scores (Hardcore,
     * where every game is well known), which then came up nearly every day.
     */
    cooldown: {
      categoryDays: { normal: 10, hardcore: 60 } as Record<"normal" | "hardcore", number>,
      valueDays: { normal: 3, hardcore: 3 } as Record<"normal" | "hardcore", number>,
      overlapDays: { normal: 3, hardcore: 3 } as Record<"normal" | "hardcore", number>,
      valueExemptKinds: ["year", "decade", "range"] as readonly string[],
      kindDays: {
        normal: { titleWord: 1 },
        hardcore: { score: 1 },
      } as Record<"normal" | "hardcore", Partial<Record<string, number>>>,
    },
    /**
     * The quality score (0–100): a weighted mean of four parts, each 0–1 and averaged over the rooms where it's per
     * room. **familiarity**: well-known answers (Normal: top-quartile games, Hardcore: floor-eligible ones), full at
     * `familiarTarget`, mixing the rooms' mean with the worst room by `worstRoomWeight` (one room nobody can answer
     * spoils a run); **coverage**: how complete the facets' data is (`kindCoverage`, a room multiplies its parts');
     * **variety**: facet groups the run touches, full at `varietyGroups` (not all six: in Normal the sixth is mostly
     * title words, and asking for it put one in nearly every puzzle); **poolFit**: the pool size's closeness to the
     * middle of the mode's range on a log scale (1 there, `poolFitAtEdge` at the minimum, the maximum and beyond).
     */
    score: {
      weights: { familiarity: 0.35, coverage: 0.25, variety: 0.2, poolFit: 0.2 },
      familiarTarget: { normal: 30, hardcore: 15 } as Record<"normal" | "hardcore", number>,
      worstRoomWeight: 0.5,
      varietyGroups: 5,
      /** 1 when unlisted: platforms, companies, series, dates, title words and IGDB's game type are well covered. */
      kindCoverage: { genre: 0.8, gameMode: 0.7, perspective: 0.7, ageRating: 0.8, engine: 0.6, theme: 0.4, keyword: 0.4 } as Partial<
        Record<string, number>
      >,
      poolFitAtEdge: 0.25,
    },
  },

  categories: {
    /**
     * Normal's "top popularity quartile" (spec §6.2): floor-eligible games at or above this percentile of the
     * Normal pool's popularity.
     */
    topQuartilePercentile: 75,
    /**
     * A combined category must be cut by every part: the combination may hold at most this share of the
     * games the other parts give on their own (so "Mario games published by Nintendo" is refused).
     */
    maxPartOverlap: 0.9,
    /** A launch title came out on a platform within this many days of one of its regional launches… */
    launchTitleWindowDays: 14,
    /**
     * …and is at most this many days older than the platform's first launch, so re-releases (Super Mario
     * World on the Wii's Virtual Console) and late ports of old games aren't launch titles.
     */
    launchTitleMaxAgeDays: 365,
    /** Score categories only count games with at least this many IGDB ratings (game and versions). */
    scoreMinRatings: 10,
    /** "Score of N or more" categories, and "score below N" ones. */
    scoreAtLeast: [80, 85, 90],
    scoreBelow: [50],
    /** "Released on N or more platforms" categories (platform variants such as NES and Famicom count once). */
    platformCountAtLeast: [5, 8, 12],
    /**
     * Length of the year ranges ("2005–2009"), aligned to multiples of it. The current, unfinished span is an
     * open range ("released in 2025 or later", D39).
     */
    rangeYears: 5,
    /** The first year with year, decade and range categories. */
    firstYear: 1971,
    /**
     * How often each facet kind is picked when categories are sampled (1 when unlisted). Keyword and theme
     * data is community-edited and less complete, so they are rare, especially in Normal (spec §6.2).
     */
    facetWeights: {
      normal: { keyword: 0.25, theme: 0.25 },
      hardcore: { keyword: 0.6, theme: 0.6 },
    } as Record<"normal" | "hardcore", Partial<Record<string, number>>>,
  },
} as const;

export type GameMode = keyof typeof GAME_CONFIG.modes;
export const GAME_MODES = Object.keys(GAME_CONFIG.modes) as GameMode[];

export const modeConfig = (mode: GameMode): ModeConfig => GAME_CONFIG.modes[mode];
