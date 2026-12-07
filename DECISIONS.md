# Decisions

Every decision that changes or settles something in [`docs/LOOT_DROP_SPEC.md`](docs/LOOT_DROP_SPEC.md), newest last. Design-lab choices (spec §10.2) are added here as each lab is decided.

## Phase 1 — data and scope (2026-12-04)

| # | Decision | Spec |
|---|---|---|
| D1 | Reference project is `../game-grid`: Next.js 16 (App Router; Loot Drop uses 16.4.6 because 16.3.8 has critical security advisories), React 19.2, TypeScript, Tailwind v4, shadcn/ui (`base-nova`), Drizzle ORM on `postgres`, Neon, npm, `node:test` via `tsx`, ESLint. Its code is copied and adapted, never imported. | §12 |
| D2 | All Loot Drop tables live in the Postgres schema `loot_drop` of the existing Neon production database, with Loot Drop's own migrations table (`loot_drop.__drizzle_migrations`). Nothing in `public` (game-grid) is read or written. Development uses this same database; there is no dev branch. | §12 |
| D3 | Loot Drop keeps its own IGDB catalogue in `loot_drop`, because game-grid only stores games with 5+ ratings (e.g. 260 of about 390 official N64 games). | §5.4, §12 |
| D4 | Catalogue filter: IGDB main games, expansions, standalone expansions, remakes and remasters with a cover and a release date, not tagged homebrew, that meet one of: (a) complete tier, an official full release on a console or handheld of generation ≤ 7 within that platform's commercial years; (b) light tier, 3+ IGDB ratings. About 37k games, about 120–150 MB. | §5.4 |
| D5 | Ports and expanded editions fold into their parent game (names become search aliases, platforms count for the parent). Remakes and remasters are separate answers. | §5.4 |
| D6 | Extra IGDB data fetched: collections, release dates per platform and region, age ratings. Not fetched: characters (too sparse in IGDB), supported languages, multiplayer details, time to beat. | §6.1 |
| D7 | Popularity prior: `0.6 · norm(log(1 + Played · 1e6)) + 0.4 · norm(log(1 + total_rating_count))`, each term min–max normalised over the catalogue. "Played" is IGDB popularity type 4. No Visits or Playing. | §5.2 |
| D8 | Both modes accept any catalogue game. Normal's popularity floor (70th percentile) only decides which categories can be chosen. Autocomplete searches the whole catalogue in both modes. | §3, §5.4 |
| D9 | Hardcore may use one niche facet (15–150 games) as well as two combined facets. | §3, §6.1 |
| D10 | Autocomplete hides the release year. Hardcore needs 4+ characters, except exact alias matches (e.g. "FF7"), which work from 2. Normal: 2+ characters, with covers. | §3, §7 |
| D11 | Chilean Spanish (es-CL) by default, with a switch to English. Category names are generated and stored in both languages. | §6.1, §8 |
| D12 | No character categories. Collections give sub-series that franchises miss. JRPGs come from the IGDB keyword `jrpg`. | §6.1 |
| D13 | Approval freezes categories and valid sets; popularity values and tier cutoffs are snapshotted when the day is locked (nightly, before it starts) and never change afterwards. Cutoffs are stored as popularity thresholds. | §5.5, §6.4 |
| D14 | The server owns the room timer: start is recorded when the input becomes active; the deadline is start + timer + grace. The client's `elapsedMs` is informational. | §7, §10.1 |
| D15 | Cron at 22:00 UTC locks tomorrow's puzzle, with an on-request fallback that locks the top candidate if a day is still missing. | §6.4, §12 |
| D16 | Work happens only on `main`, which deploys to production. Design labs and dev tools only work under `npm run dev` and return 404 in deployed builds. | §10.2, §11 |
| D17 | Unreleased games are never valid answers. | §5.4 |
| D18 | End-to-end tests use Playwright, on a reserved past date (`2000-01-01`) through the dev date override, cleaning up after themselves. Dates before `LAUNCH_DATE` never count toward stats or observed popularity. | §11 |
| D19 | Same-name games in autocomplete: a "Remake" / "Remaster" badge, and the year only when two results in the list share the same name. | §7 |
| D20 | Non-standalone expansions are included as answers, under the same catalogue filter (D4). | §5.4 |
| D21 | A game's rating count and IGDB "Played" popularity are **summed over its folded versions**, and its critic score is their rating-weighted average. IGDB often puts most ratings on an edition (Final Fantasy VII's international edition has 1,643, the Japanese original it folds into 11). The light-tier threshold uses the same combined count. | §5.2, §5.4 |

## Step 4 — catalogue details (2026-12-04)

| # | Decision | Spec |
|---|---|---|
| D22 | **Release dates** are compacted to one entry per game and platform: the first official release date (status absent, Full Release, Offline or Advanced Access; dated and already out) and a region bitmask. Releases of the game **and of all its folded versions** count, on every platform, not only the platforms versions bring in: IGDB often files a game's western releases under an edition (Final Fantasy VII's NA and EU PlayStation releases sit on its international edition; the original has only the Japanese one), so the game's own releases alone would make it "Japan only". | §6.1 |
| D23 | **Age ratings:** ESRB, PEGI and CERO, one rating per board and game. The game's own rating wins; a board it lacks is filled from its folded versions; several ratings from one source resolve to the strictest. ESRB "RP" (rating pending) is not stored. | §6.1 |
| D24 | **Collections:** a game's own IGDB collections (not its folded versions'), stored only when at least 2 catalogue games belong to the collection (`GAME_CONFIG.catalogue.minCollectionGames`). | §6.1 |

## Step 5 — rules (2026-12-05)

| # | Decision | Spec |
|---|---|---|
| D25 | **Ties in the tier walk:** games with exactly the same popularity get the same tier, the tier of their **average** share before (as if the walk visited them in every order; for a single game this is just its share before). The block holding the most popular game is always Common. Real categories have large ties: about a third of the Saturn library shares IGDB's minimum "Played" value and no ratings, and giving such a block the tier of its first member emptied the tiers it spans. Cutoffs stay popularity thresholds (D13). | §5.3 |

## Step 6 — categories (2026-12-05)

| # | Decision | Spec |
|---|---|---|
| D26 | **Platform facets count only dated platform links** (a first official release date on that platform). IGDB lists some games on platforms they were never released on (GTA and Tomb Raider on the N64), and those links have no date. Folded versions' releases count for the game (D5, D22). | §6.1 |
| D27 | **Templates.** Normal: one facet, or a genre or theme with a decade ("Horror games released in the 2000s": the spec counts the decade as part of the template). Hardcore: one facet with 15–150 games (D9), one of the listed pairs (genre × platform, theme × decade, franchise × platform group, developer × decade…), or the spec's triple game mode × genre × year range ("Co-op shooters released 2005–2009"). A platform is never paired with a release year or decade: "platform + year" is its own facet and uses the year of the release on that platform. Every part of a combination must cut it (at most 90% of what the other parts give). Of two categories with exactly the same games, the first built is kept. | §6.1, §6.2 |
| D28 | **New facets:** launch titles (first release on the platform within 14 days of one of its regional launches, and the game at most a year older than the platform), released only in Japan / North America / Europe (every dated release in that region), exclusives and number of platforms (regional variants count once, VR headsets not at all), critic score (10+ ratings), age rating. Age ratings are not paired with platforms: a game's rating may come from another platform's version. | §6.1 |

## Step 7 — puzzles (2026-12-05)

| # | Decision | Spec |
|---|---|---|
| D29 | **Room order:** rooms go from easiest (1) to hardest (7) by their **ease**, the sum of the valid games' popularity, which grows with both the pool size and how well known its games are (spec §6.3). | §6.3 |
| D30 | **Locked means immutable in the database:** triggers refuse updates to a locked puzzle and to its rooms' category, valid set, popularity snapshot and cutoffs. Room names stay editable for typo fixes. A puzzle can still be deleted (the sample seed's `--force`); runs will refuse that through their foreign key (step 8). | §6.4 |
| D31 | **Rooms of one run** never repeat a template, a facet value or a name, and share at most half of the smaller room's games (`GAME_CONFIG.puzzles.maxRoomOverlap`), so "Final Fantasy" as a franchise and as a collection never meet. The generator (step 22) uses the same check. | §6.1 |
| D32 | **Run requests carry the player id** next to the run id; another player's run answers "not found". Actions the rules refuse (wrong room, a double submission whose `attempt` doesn't follow, the same game twice in a room) answer 409 with a code and **don't cost an attempt**. `POST /api/answer` returns the spec's fields plus `gameName`, `timedOut` and the run's state. | §7 |
| D33 | **Games may be reused** within a run (changes spec §7): a game that opened one room can open another, and the autocomplete doesn't grey out used games. Only guessing the same game twice in one room is refused. A **late answer is a timeout** even when it's right, judged against the server's start + timer + grace; the room closes when the late request arrives, and so does any room found past its deadline (lazy expiry). In production only today's runs can start rooms. | §3, §7, D14 |
| D34 | **Rate limits are best effort:** search counts per IP in memory on each server instance (plus CDN caching per `(q, mode)`), the write endpoints count per player (run creation per IP) in `loot_drop.rate_limits`; limits in `GAME_CONFIG.rateLimits`. Search leaves out games not yet released. | §7 |
| D35 | **Stats streaks count consecutive puzzle days won** (boss defeated); a loss or a missed day ends the streak, and the current streak survives until today's puzzle is played. The browser keeps one history entry per mode and day; dates before `launchDate` never count (D18). | §9 |
| D36 | **A room's category name is only sent once that room has started** (your request after step 11). `GET /api/puzzle` lists the rooms' numbers and slots only; each room in the run view carries its name from the moment it opens (and keeps it once resolved), so the network never shows a category before its timer runs. The play page's server render no longer embeds the names either. |
| D37 | **Rooms flow into each other without a button** (step 13). After an answer the adventurer walks to the chest, it opens (or rattles shut), he walks out through the door and into the next room, whose input becomes active and whose timer the server starts at that moment. Only the run's start (and continuing after a reload between rooms) needs a tap. The 2.5 s budget (`GAME_CONFIG.transitions`) covers the animation from the answer's reply to asking for the next room; the two server round trips come on top. The answer input stays mounted for the whole run and is read-only between rooms, so a phone keyboard that is open stays open. While playing, the room screen covers the page, fixed to the visible area above the keyboard. With reduced motion the walks take no time and rooms change with fades. |
| D38 | **Normal's tier shares are 20 / 10 / 10 / 30 / 30** (your call, after step 13): Common while the games above hold under 20 % of the category's popularity, Uncommon 20–30 %, Rare 30–40 %, Epic 40–70 %, Legendary 70 % and over. The spec had 50 / 30 / 15 / 4 / 1. Hardcore keeps 40 / 30 / 20 / 8 / 2. Only puzzles locked after the change use it: locked rooms keep the cutoffs they were locked with (D13, D30). The boss requirement (150) isn't changed here; step 25's simulations retune it. |

## Design labs

| # | Lab | Choice | Why | Step |
|---|---|---|---|---|
| L1 | Art style (`/design-lab/art-style`) | **Option 1: pixel art drawn in code.** Sprites are strings of palette letters rendered as crisp SVG rects (no image files), on a dark brick dungeon with torches; frame-based animation (2-frame walk); tier glow as a coloured halo, Legendary adds turning rays; banner in Press Start 2P (SIL OFL), wrapping to two lines. | Reads instantly as a dungeon loot game, tier colours stand out on the dark room, sprites are tiny and cheap to extend (new frames, items, and dressing the adventurer per slot by layering sprites). Chosen over flat vector, CSS-only and hand-drawn. | 10 |
| L2 | Room layout and HUD (`/design-lab/room-layout`) | **Layout A on phones, layout C on desktop** (switching at a 768 px wide visible area). Phone: inventory and room counter on top, the room at a whole-number scale, the category banner over it, then the input docked at the bottom with the timer ring beside it; suggestions open upwards (3 with the keyboard open, 5 without). Desktop (revised after your step 13 review): the play happens inside the scene. The category hangs on a banner above the chest with the question spelled out ("Nombra un juego de:"), and the input sits in an RPG-style dialogue box at the bottom centre, suggestions opening upwards. The side panel is the inventory and progress panel: room count, score (GS and the boss's requirement) and the seven slots with readable names. Scene and panel together are capped at 1440 px and centred. **Fonts:** the pixel font (Press Start 2P) for headings and short labels (room counter, panel headings, the score, buttons, category names up to 14 characters); small labels such as slot and tier names, and longer category names, use the plain interface font. Both layouts spell out the question, show the running score, label the timer with a clock that turns amber in the last 10 s and red in the last 5 s, and bold the typed text in the suggestions. | On a phone A keeps the input where the thumb is, right above the keyboard, and the whole room stays visible as it shrinks a scale step. On desktop C uses the width for a large room and a calm reading panel. Long category names in the pixel font were hard to read in the lab. | 12 |
