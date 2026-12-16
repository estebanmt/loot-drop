# Loot Drop — Implementation Plan

Spec: [`docs/LOOT_DROP_SPEC.md`](docs/LOOT_DROP_SPEC.md) · Working rules: [`docs/CLAUDE_CODE_PROMPT.md`](docs/CLAUDE_CODE_PROMPT.md) · Reference project: `../game-grid` (read-only).

**How this plan runs:** one step at a time. At the end of each step Claude runs `npm run lint`, `npm run typecheck` and `npm test` (and `npm run test:e2e` once it exists), reports what changed and how to test it locally, then **stops**. After your go-ahead the step is committed to `main` and pushed. Every push deploys to production on Vercel. Steps marked 🎨 **STOP** end with a design lab and wait for your choice; each choice is recorded in `DECISIONS.md`.

---

## Progress

- [x] 1. Project skeleton, git, first Vercel deployment
- [x] 2. Database connection and the `loot_drop` schema
- [x] 3. Catalogue sync, part 1: games, facets, aliases
- [x] 4. Catalogue sync, part 2: release dates, collections, age ratings, size guard, weekly job
- [x] 5. Game config, popularity prior, rarity, GS, boss and share logic (unit tests)
- [x] 6. Category engine: facets, templates, names in two languages, pool rules
- [x] 7. Puzzle tables, freezing and the sample-puzzle seed
- [x] 8. Game API: runs, room timer, answers, search, rate limits
- [x] 9. Languages and a plain playable game (no art yet) + end-to-end smoke test
- [x] 10. 🎨 Design lab: art style — **STOP**
- [x] 11. Build the chosen art style
- [x] 12. 🎨 Design lab: room layout and HUD (mobile and desktop) — **STOP**
- [x] 13. Build the room scene, HUD and room transitions
- [x] 14. 🎨 Design lab: chest opening and item reveal per tier — **STOP**
- [x] 15. Build the chest and item animations
- [x] 16. 🎨 Design lab: boss encounter — **STOP**
- [x] 17. Build the boss encounter
- [x] 18. 🎨 Design lab: result screen and character sheet — **STOP**
- [x] 19. Build the result screen, reveal, share and answer reports
- [x] 20. 🎨 Design lab: home screen and mode select — **STOP**
- [x] 21. Build the home screen, stats modal, language switch and footer
- [x] 22. Puzzle generator: candidates for upcoming days
- [x] 23. Admin page: approve, reroll, rename, reports
- [x] 24. Player data: answer log, blended popularity, day lock, cron
- [x] 25. Tuning: simulated runs and boss requirements
- [x] 26. Hardening: security, accessibility, performance, error states
- [ ] 27. Production launch: environment, cron, secrets, launch checklist (built 2026-12-14; launch 2026-12-21, open items below)
- [x] 28. Character picker: choose your adventurer
- [x] 29. 🎨 A confirmation between rooms (lab, then build)
- [x] 30. Gear Score becomes Aura

---

## Decisions made in Phase 1 (changes to the spec)

These go into `DECISIONS.md` in step 1.

| # | Decision | Spec section affected |
|---|---|---|
| D1 | Reference project is `../game-grid`: Next.js 16 (App Router; Loot Drop uses 16.4.6 because 16.3.8 has critical security advisories), React 19.2, TypeScript, Tailwind v4, shadcn/ui (`base-nova`), Drizzle ORM on `postgres`, Neon, npm, `node:test` via `tsx`, ESLint. | §12 |
| D2 | All Loot Drop tables live in the Postgres schema **`loot_drop`** of the existing Neon production database, with Loot Drop's own migrations table (`loot_drop.__drizzle_migrations`). Nothing in `public` (game-grid) is read or written. Development also uses this production database; there is no separate dev branch. | §12 |
| D3 | **Loot Drop keeps its own IGDB catalogue** in `loot_drop` instead of reading game-grid's tables, because game-grid only stores games with 5+ ratings (it has 260 of about 390 official N64 games). | §5.4, §12 |
| D4 | **Catalogue filter:** IGDB main games, standalone expansions, remakes and remasters with a cover and a release date, not tagged homebrew, that meet one of: **(a) complete tier**: an official full release on a console or handheld of generation ≤ 7 within that platform's commercial years; **(b) light tier**: 3+ IGDB ratings. About 37k games, about 120–150 MB. | §5.4 |
| D5 | **Ports and expanded editions** fold into their parent game (their names become search aliases, their platforms count for the parent). **Remakes and remasters are separate answers** (unlike game-grid). | §5.4 |
| D6 | Extra IGDB data fetched: **collections**, **release dates per platform and region**, **age ratings**. Not fetched: characters (too sparse in IGDB), supported languages, multiplayer details, time to beat. | §6.1 |
| D7 | **Popularity prior = option A:** `0.6 · norm(log(1 + Played · 1e6)) + 0.4 · norm(log(1 + total_rating_count))`, each term min–max normalised over the catalogue to [0, 1]. "Played" is IGDB popularity type 4 (the value game-grid also stores). No Visits or Playing. | §5.2 |
| D8 | **Both modes accept any catalogue game.** Normal's popularity floor (70th percentile) only decides which categories can be chosen (pool-size rules, difficulty), not which answers count. Autocomplete searches the whole catalogue in both modes. | §3, §5.4 |
| D9 | Hardcore may use **one niche facet** (15–150 games) as well as two combined facets. | §3, §6.1 |
| D10 | Autocomplete **hides the release year**. Hardcore needs 4+ characters, except **exact alias matches** (e.g. "FF7", "KH2"), which work from 2. Normal: 2+ characters, with covers. | §3, §7 |
| D11 | Language: **Chilean Spanish (es-CL) by default**, with a switch to English. Category names are generated and stored in both languages. | §6.1, §8 |
| D12 | No character categories. Collections (series) give sub-series that franchises miss. JRPGs come from the IGDB keyword `jrpg`. | §6.1 |
| D13 | **Day lock:** approving a puzzle freezes its categories and valid sets. Popularity values and tier cutoffs are snapshotted when the day is **locked** (nightly, before it starts) and never change afterwards. Cutoffs are stored as popularity thresholds, so a game added later through an approved report gets a consistent tier. | §5.5, §6.4 |
| D14 | The **server owns the room timer**: it records when a room's input becomes active and enforces start + timer + grace. The client's `elapsedMs` is informational. | §7, §10.1 |
| D15 | Cron runs at **22:00 UTC** to lock tomorrow's puzzle (Vercel Hobby only guarantees the hour), with an on-request fallback that locks the top candidate if a day is still missing. | §6.4, §12 |
| D16 | Work happens only on `main`; `main` deploys to production. Design labs and dev tools only work under `npm run dev` (`NODE_ENV=development`) and return 404 in every deployed build, so labs are reviewed locally. | §10.2, §11 |
| D17 | Unreleased games (release date after the puzzle date) are never valid answers. | §5.4 |
| D18 | End-to-end tests use **Playwright** (game-grid has none). E2E runs use a reserved past date (`2000-01-01`) through the dev date override and clean up after themselves; dates before `LAUNCH_DATE` never count toward stats or observed popularity. | §11 |

| D19 | **Same-name games** in autocomplete: a "Remake" / "Remaster" badge, and the year is shown **only** when two results in the list share the same name. | §7 |
| D20 | **Non-standalone expansions** (IGDB game type "expansion", e.g. *Blood and Wine*) are included as answers, under the same catalogue filter (D4). | §5.4 |
| D21 | A game's rating count and IGDB "Played" popularity are **summed over its folded versions**, and its critic score is their rating-weighted average. IGDB often puts most ratings on an edition (Final Fantasy VII's international edition has 1,643, the Japanese original it folds into 11). The light-tier threshold uses the same combined count. | §5.2, §5.4 |

---

## Architecture overview

```
loot-drop/
  docs/                    spec and prompt
  drizzle/                 migrations for the loot_drop schema only
  e2e/                     Playwright tests
  scripts/                 tsx scripts (catalogue, categories, puzzles, tuning), each imports scripts/load-env.ts
  src/
    app/                   pages and API routes (App Router)
      api/                 runs, answer, search, reports, admin, cron, health
      admin/               password-protected admin pages
      design-lab/[topic]/  dev-only design labs
      dev/                 dev-only inspection pages (catalogue, categories, puzzle)
    components/            ui/ (shadcn), game/, scene/, admin/, design-lab/
    config/game.ts         every tunable number (timers, thresholds, GS, boss, pool sizes, weights…)
    db/                    schema.ts (loot_drop tables), index.ts (app client), client.ts (script factory)
    i18n/                  es-CL and en dictionaries, locale helpers
    lib/                   igdb/, catalogue/, popularity/, rarity/, categories/, puzzles/, runs/, search/, share/, stats/, admin/, rate-limit/, dev/
```

Conventions follow game-grid: kebab-case files, camelCase columns mapped to snake_case, logic in `src/lib/<domain>` with `*.test.ts` next to it, API in `src/app/api/**/route.ts`. Code that can be reused (IGDB client, version folding, fuzzy search SQL, category slug lists, player-id storage, share helpers) is **copied and adapted** from game-grid, never imported from it.

**Main tables (`loot_drop` schema):**
- *Catalogue:* `games`, `game_aliases`, `platforms`, `platform_families`, `companies`, `franchises`, `collections`, `genres`, `themes`, `game_modes`, `player_perspectives`, `game_engines`, `keywords` (curated keywords only), their link tables, `game_platforms` (with the first release date and regions per platform), `game_age_ratings`, `catalogue_sync_runs`
- *Popularity:* `game_popularity` (prior, observed count and share, blended)
- *Puzzles:* `puzzles` (mode, date, status: candidate / approved / locked), `puzzle_rooms` (category, names in es-CL and en, frozen valid game ids, popularity snapshot, tier cutoffs)
- *Play:* `runs`, `run_rooms` (server timer, attempts, result), `guesses`, `answer_reports`, `rate_limits`

**Environment variables** (all documented in `.env.example`): `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `IGDB_CLIENT_ID`, `IGDB_CLIENT_SECRET`, `CRON_SECRET`, `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET`, `NEXT_PUBLIC_SITE_URL`. Local values come from game-grid's `.env` (copied, never committed).

---

## Steps

### Step 1 — Project skeleton, git, first Vercel deployment

- **Goal:** an empty Loot Drop app with the same stack and tooling as game-grid, deployed to Vercel, so deployment problems show up on day one.
- **Touches:** `package.json`, `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`, `postcss.config.mjs`, `components.json`, `.gitignore`, `.env.example`, `AGENTS.md` / `CLAUDE.md` (same Next 16 notice as game-grid), `src/app/{layout,page}.tsx`, `src/app/globals.css`, `src/lib/utils.ts`, `src/lib/env.test.ts`, `DECISIONS.md`, `README.md`, `PLAN.md`.
- **Work:** create the app with the same versions as game-grid (Next 16.4.6, the patched release of game-grid's 16.3.8; React 19.2.8, Tailwind 4, shadcn base-nova, lucide, sonner) and npm scripts `dev`, `build`, `start`, `lint`, `typecheck`, `test`. Before writing Next code, read the relevant guides in `node_modules/next/dist/docs/`, as game-grid's `AGENTS.md` requires. Placeholder home page: "Loot Drop — próximamente", with an IGDB credit in the footer. `git init`, branch `main`, remote `git@github-personal:estebanmt/loot-drop.git`. Write `DECISIONS.md` with D1–D20.
- **Run:**
  ```
  npm install
  npm run dev        # http://localhost:3000
  npm run lint; npm run typecheck; npm test; npm run build
  ```
- **You see / test:** the placeholder page locally. After approval, commit and push; Vercel builds, and the production URL shows the same page.
- **Automated tests:** a trivial `node:test` test, so `npm test` runs.
- **Done when:** lint, typecheck, test and build pass; the Vercel production deployment is green and serves the page.

### Step 2 — Database connection and the `loot_drop` schema

- **Goal:** Loot Drop connects to Neon and owns a `loot_drop` schema with its own migration history, without touching game-grid's tables.
- **Touches:** `drizzle.config.ts` (`schemaFilter: ["loot_drop"]`, `migrations: { schema: "loot_drop", table: "__drizzle_migrations" }`, `casing: "snake_case"`), `src/db/{schema,index,client}.ts`, `scripts/load-env.ts`, `drizzle/0000_*.sql`, `src/app/api/health/route.ts`, `.env.example`.
- **Work:** create the schema with `pgSchema("loot_drop")` and a first small table (`app_meta`). Add `db:generate`, `db:migrate`, `db:studio`. `GET /api/health` returns `{ ok, db: "up", schema: "loot_drop", migrations: n }`. Check that `pg_trgm` (already installed in `public`) can be used from `loot_drop`.
- **Run:**
  ```
  copy ..\game-grid\.env .env      # PowerShell; then keep only the variables Loot Drop uses
  npm run db:generate
  npm run db:migrate
  npm run dev                      # open http://localhost:3000/api/health
  ```
- **You see / test:** `/api/health` reports the database up. In Neon (or `npm run db:studio`), `loot_drop` exists and `public` is unchanged (`drizzle.__drizzle_migrations` still has 4 rows). After the push: add `DATABASE_URL` in Vercel if it isn't there, and `/api/health` on the production URL also reports up.
- **Automated tests:** a unit test for the health payload builder (no DB). A script check, `npm run db:check`, confirms the migrations table lives in `loot_drop`.
- **Done when:** migrations apply cleanly, game-grid's migration table is untouched, and health is green locally and on Vercel.

### Step 3 — Catalogue sync, part 1: games, facets, aliases

- **Goal:** Loot Drop's own IGDB catalogue with the D4 filter and D5 folding, loadable with a small sample first.
- **Touches:** `src/lib/igdb/{client,types,mappers}.ts` (adapted from game-grid), `src/lib/catalogue/{filter,platform-eras,fold,keywords}.ts`, `scripts/catalogue/sync.ts`, schema and migration for the catalogue tables, `src/app/dev/catalogue/page.tsx`.
- **Work:**
  - `platform-eras.ts`: curated list of consoles and handhelds of generation ≤ 7 with the last year of their commercial life (e.g. N64 → 2002, Saturn → 2000), and merged groups (SNES + Super Famicom + Satellaview).
  - Filter: complete tier (official full release on a listed platform within its era, release status "Full Release" or empty, not tagged homebrew) **or** light tier (`total_rating_count ≥ 3`); cover and release date required; no unreleased games.
  - Folding: ports and expanded editions (and editions pointing at a parent through `version_parent`) are not stored as games. Their names become aliases (`source = "version"`) and their platforms are added to the parent with `via_version = true`. Remakes and remasters stay separate, and keep a link to their original.
  - Facets: platforms, companies (developer / publisher / porting), franchises, genres, themes, game modes, player perspectives, engines, curated keywords (e.g. `jrpg`, `metroidvania`, `roguelike`, `souls-like`), alternative names and localizations, and IGDB "Played" popularity.
  - Writes only rows that changed (no delete-and-reinsert), to avoid table bloat. Flags: `--full`, `--limit N`, `--dry-run`, `--since`.
  - Dev page `/dev/catalogue`: game counts per tier and per platform, and a search box that shows a game's facets, aliases and folded versions.
- **Run:**
  ```
  npm run db:generate; npm run db:migrate
  npm run catalogue:sync -- --limit 500 --dry-run   # prints what would be written
  npm run catalogue:sync -- --limit 500
  npm run dev                                       # http://localhost:3000/dev/catalogue
  ```
- **You see / test:** a 500-game sample in `/dev/catalogue`. Search "Final Fantasy VII": the PC and PS4 ports appear as aliases or platforms of the 1997 game, and the 2020 *Remake* is its own game.
- **Automated tests:** filter rules (complete vs light tier, homebrew, unreleased, era cut-off), folding (port chains, cycles, remake kept separate), mappers. Fixtures are recorded IGDB JSON, so tests need no network.
- **Done when:** the sample sync is correct and re-running it writes 0 changed rows.
- **Changes made while building it:**
  - Every run scans IGDB in full (about 300 requests, a few minutes) and writes only changed rows, so `--full` and `--since` were dropped. `--include <ids>` was added, to add specific IGDB games to a sample for spot checks.
  - Ratings and popularity are summed over folded versions (D21), and a remake's original link follows folds (FF7 Remake → FF7).
  - Alternative names that are file names (`re2.exe`) are skipped.
  - The IGDB client also retries network-level failures.

### Step 4 — Catalogue sync, part 2: release dates, collections, age ratings, size guard, weekly job

- **Goal:** the full catalogue with the extra data (D6), a storage guard and a weekly refresh.
- **Touches:** `src/lib/catalogue/{release-dates,collections,age-ratings,size}.ts`, `scripts/catalogue/{sync,size}.ts`, migration, `.github/workflows/catalogue-sync.yml`, `/dev/catalogue` (new panels).
- **Work:**
  - Release dates are compacted to one row per game and platform: the first full-release date plus a region bitmask (Japan, North America, Europe, …). This enables "launch titles", "released only in Japan" and "PS2 games of 2004".
  - Collections: names and memberships, limited to catalogue games (drops fan-hack noise).
  - Age ratings: ESRB, PEGI and CERO only.
  - Size guard: the sync aborts when the `loot_drop` schema would exceed `GAME_CONFIG.catalogue.maxSchemaMb` (default 250). `npm run db:size` prints the size per table and the whole database's size against the 1 GB limit.
  - GitHub Action: Mondays 08:00 UTC (two hours after game-grid's sync), plus manual runs. It needs repository secrets `DATABASE_URL_UNPOOLED`, `IGDB_CLIENT_ID` and `IGDB_CLIENT_SECRET` (you add them in GitHub; instructions in the README).
- **Run:**
  ```
  npm run db:migrate
  npm run catalogue:sync -- --dry-run  # about 7 minutes; prints the plan and the size guard's projection
  npm run catalogue:sync               # full load (writes only what changed)
  npm run db:size
  npm run dev                          # http://localhost:3000/dev/catalogue
  ```
- **You see / test:** about 37k games. N64 has 380–400 games and Saturn about 950. *Hey You, Pikachu!* is present. `db:size` shows `loot_drop` ≤ 150 MB. A rerun is incremental and fast.
- **Automated tests:** release-date compaction and region masks, collection filtering, age-rating mapping, the size-guard decision.
- **Done when:** the full load finishes under the size limit, the N64 count is in range, and the Action file passes a dry run (`workflow_dispatch` once secrets exist; may be deferred to step 27).
- **Changes made while building it:**
  - Release dates of a game **and its folded versions** count on every platform, not only on platforms that versions bring in (D22): Final Fantasy VII's NA and EU PlayStation releases are filed under its international edition.
  - Age ratings use IGDB's current schema (`organization` + `rating_category`); the sync fetches `age_rating_categories` instead of hard-coding ids. One rating per board, game's own first, strictest wins (D23).
  - Collections need at least 2 catalogue games (`minCollectionGames`, D24).
  - The store is split into `planCatalogue` (read and diff) and `writeCatalogue` (one transaction), so the size guard decides between them. The guard counts inserted and updated rows as growth, measures bytes per row on tables with 10,000+ rows and uses a 200-byte fallback below that (config).
  - The weekly Action has no `--full` input (every run is full since step 3); it runs `db:migrate` before the sync and prints `db:size` after.
  - The root-fetch rounds remember ids IGDB doesn't return (19 deleted or hidden parents) instead of asking for them three times.
  - First full load (2026-12-04): 37,884 games (complete 25,834, light 12,050), 13,272 folded versions, 63,874 aliases, 99,976 platform links (95,187 dated), 3,843 collections (18,280 links), 38,884 age ratings. 562 s, 285 IGDB requests, 522 MB peak memory. `loot_drop` 68.7 MB (the guard projected 115 MB); whole database 251 MB of 1 GB. A rerun minutes later wrote 16 rows in 263 s.
  - Library check: N64 409 links, of which **379** have a dated official release within the era; Saturn 958 / 936; PlayStation 3,573 / 3,544. The extra links are IGDB `platforms` entries without any release on that platform (e.g. *Grand Theft Auto* and *Tomb Raider* list N64). Step 6 should count a platform only when the link has a first release date.

### Step 5 — Game config, popularity prior, rarity, GS, boss and share logic

- **Goal:** all scoring rules as pure, unit-tested functions before any UI depends on them.
- **Touches:** `src/config/game.ts`, `src/lib/popularity/prior.ts`, `src/lib/rarity/tiers.ts`, `src/lib/scoring/{gs,boss}.ts`, `src/lib/runs/rules.ts`, `src/lib/items/names.ts`, `src/lib/share/share-text.ts`, `scripts/popularity/compute-prior.ts`, `scripts/rarity/report.ts`, migration for `game_popularity`.
- **Work:**
  - `config/game.ts` holds every tunable number: timers (30 / 15 s), latency grace, attempts per mode, tier thresholds (Normal 50/30/15/4/1, since D38 20/10/10/30/30; Hardcore 40/30/20/8/2), GS per tier, boss requirements (150 / 250), autocomplete minimum lengths, pool-size rules, popularity weights (0.6 / 0.4), Normal floor percentile (70), blend constant (200), reset hour, `LAUNCH_DATE` (the catalogue's `maxSchemaMb` is already there from step 4).
  - Prior (D7), with the formula documented in code. `npm run popularity:prior` fills `game_popularity.prior`.
  - Tiers by popularity share: sort descending, and give each game the tier where the running total **before** it falls, so the first game is always Common. Cutoffs are returned as popularity thresholds (D13). Small sets (1, 2 or 3 games) produce sensible tiers.
  - GS totals, the boss check, attempt and timer rules (first wrong guess in Normal allows one retry; Hardcore none; deadline = start + timer + grace), item names ("Botas Legendarias de Okami" / "Legendary Boots of Okami"), and share text in both languages.
  - `npm run rarity:report -- --platform n64 --mode normal`: prints the tier distribution for a platform as a quick sanity check.
- **Run:**
  ```
  npm test
  npm run popularity:prior
  npm run rarity:report -- --platform n64 --mode normal
  ```
- **You see / test:** the report prints counts per tier for N64, plus example games per tier.
- **Automated tests:** first game always Common; tiny categories; thresholds by share, not count; cutoffs agree with the walk; GS totals (7×Common = 70, max 700); boss win/loss at the boundary; attempt and timer rules including grace; share text for win and loss in both languages; item-name grammar in Spanish (gender and number agreement) and English.
- **Done when:** all rule tests pass and every number lives in `config/game.ts`.
- **Changes made while building it:**
  - Item names and slots live in `src/lib/items/names.ts`. Spanish puts the adjective after the noun with gender and number agreement ("Botas Legendarias", "Yelmo Raro", "Guantes Poco Comunes"). Slots in Spanish: Arma, Escudo, Yelmo, Armadura, Guantes, Botas, Amuleto.
  - Ties in the tier walk take the tier of their average position (D25): about a third of the Saturn library shares one popularity value.
  - `game_popularity.blended` equals `prior` until a game has player data (the blend's weight is 0 with n = 0); step 24 fills `observed_*` and recomputes it. The weekly Action now runs `popularity:prior` after the sync.
  - `rarity:report` counts only platform links with a release date by default (`--all-links` for all), following step 4's library check.
  - Latency grace is 1.5 s; `launchDate` is a placeholder (2026-12-01) until step 27.
  - First prior (2026-12-05): 37,888 games; Normal floor (p70) at prior 0.2705 (11,394 games); top: GTA V, The Witcher 3, Portal 2, Skyrim. N64 Normal: 94 / 98 / 100 / 71 / 17 games per tier. Saturn Normal has no Epic games: about 330 Saturn games share one popularity value, and the block's average falls in Rare. Open question for step 25: add a tie-breaking signal to the prior (e.g. a release outside Japan, from step 4's region mask)?

### Step 6 — Category engine: facets, templates, names in two languages, pool rules

- **Goal:** turn IGDB facets into categories with natural names in es-CL and en, and measure their valid sets.
- **Touches:** `src/lib/categories/{facets,membership,templates,names,catalogue-seed,rules}.ts`, `scripts/categories/preview.ts`, `src/app/dev/categories/page.tsx`.
- **Work:**
  - Facets: platform, platform group (handhelds, SNES + Super Famicom…), platform family, developer and publisher (company groups such as "Nintendo" = EAD, EPD…, adapted from game-grid's seed), franchise, collection, genre, theme, curated keyword, release year / decade / range, engine, game mode, player perspective, age rating, launch titles, region-only releases, platform + year, exclusives, number of platforms, critic score.
  - Which versions count per facet: platforms, genres and similar include folded versions; developer, franchise, engine and release year use the game itself.
  - Templates: Normal uses one facet. Hardcore uses two facets from an allowed list of pairs (e.g. genre × platform, theme × decade, franchise × platform group, developer × decade), or one niche facet (D9).
  - Names come from typed phrase parts per language (noun phrases and qualifiers), e.g. "RPG japoneses lanzados en Sega Saturn" / "JRPGs released on the Sega Saturn".
  - Pool rules: Normal needs 40–400 floor-eligible games, 10+ of them in the top popularity quartile of the Normal pool. Hardcore needs 15–150 games in the full catalogue. Keyword and theme categories are rare in Normal.
  - `npm run categories:preview -- --mode hardcore --sample 30`: names, pool sizes, tier distribution and the top and bottom 3 games.
- **Run:**
  ```
  npm run categories:preview -- --mode normal --sample 30
  npm run categories:preview -- --mode hardcore --sample 30
  npm run dev        # http://localhost:3000/dev/categories (filter by facet, switch language)
  ```
- **You see / test:** lists of generated categories in both languages with their sizes; you can flag names that read badly.
- **Automated tests:** name generation per language (articles, plurals, decades), pool-rule acceptance and rejection, version scope per facet (fixture games), allowed hardcore pairs.
- **Done when:** both modes produce at least 100 valid categories each, names read naturally in both languages, and the spec's example categories that pass the size rules appear.
- **Changes made while building it:**
  - Extra files in `src/lib/categories/`: `bitset.ts` (game sets as bitsets; a category is an intersection), `snapshot.ts` and `load.ts` (the catalogue read into memory, released games only), `sample.ts` (seeded sampling, template first, then a category), `inspect.ts` (shared by the preview and the dev page). Categories are computed in memory, not stored: step 7 freezes the chosen ones into puzzle rooms.
  - Platform facets count only dated links (D26). Genres, themes, modes, perspectives and keywords are the game's own: the catalogue stores them that way (step 3), and editions rarely add any.
  - Normal also allows genre × decade and theme × decade (D27), because the spec's Normal example "Horror games released in the 2000s" has a decade.
  - Launch titles exclude games more than a year older than the platform (otherwise the Wii's launch list held Virtual Console games such as Super Mario World). Age ratings pair with genres, not platforms (D28). The "Text" perspective is left out (applied loosely in IGDB).
  - Facet weights for sampling (`GAME_CONFIG.categories.facetWeights`): keyword and theme categories at 0.25 in Normal, 0.6 in Hardcore.
  - `GAME_CONFIG.modes.hardcore.pool.minFloorEligibleGames` (0 = the spec as written) can require well-known answers in Hardcore; see the open question below.
  - First run (2026-12-05): 37,888 games, 2,276 facet values with 15+ games, **580 Normal and 10,623 Hardcore categories**. Normal floor 0.2705 (11,394 games), top quartile from 0.4771 (2,849 games). Load 4 s, build 8 s.
  - The spec's examples: valid as meant: "Nintendo 64 games", "Horror games released in the 2000s", "Games made with Unreal Engine 3" (Normal), "Games developed by Treasure", "Co-op shooters released 2005–2009", "Castlevania games released on handhelds" (Hardcore). "Games developed by FromSoftware" has 29 floor-eligible games (Normal needs 40), so it's Hardcore only. "JRPGs released on the Sega Saturn" has 5 games: IGDB's `jrpg` keyword is on only 389 games.
  - Open questions: (1) JRPGs: fetch IGDB company countries and count "RPG developed by a Japanese company" too? (2) Hardcore has categories no one could answer (e.g. "Visual novels published by Entergram": 31 games, none floor-eligible); requiring 5 floor-eligible games keeps 8,850 of 10,623. (3) About 10% of dated platform links come 5+ years after the game's release (Virtual Console, re-releases, late ports): Super Mario Bros. 3 is a "Wii U game". They count today.
- **Changed after step 13 (D39):** Normal's categories are curated from your review (`src/config/category-curation.ts`, a deny list applied by `generateCategories`); Game Boy and Game Boy Color are one platform; ranges end with an open "2025 and later"; a `gameType` facet groups remakes and remasters; `pool.uncappedKinds` and `pool.minGamesByKind` let single-facet ranges and remakes skip Normal's maximum and developers need 25 well-known games. `npm run categories:list` writes the review list.
- **Changed after step 13 (D40):** a second review left out 102 more Normal categories; Arcade, Indie, Music, Point-and-click, Puzzle and Simulator are single genres with no maximum (`pool.uncappedKeys`) instead of genre + decade; a Normal-only `titleWord` facet adds 33 "words in the title" categories (`TITLE_WORDS` in `catalogue-seed.ts`).

### Step 7 — Puzzle tables, freezing and the sample-puzzle seed

- **Goal:** a frozen, locked puzzle for today in both modes, so the game can be played without the admin flow (§11).
- **Touches:** migration for `puzzles` and `puzzle_rooms`, `src/lib/puzzles/{freeze,lock,queries,day}.ts`, `scripts/puzzles/seed.ts`, `src/app/dev/puzzle/page.tsx`.
- **Work:**
  - `freeze`: store the category, names in both languages and valid game ids.
  - `lock`: snapshot popularity, compute tier cutoffs, set status `locked` (D13).
  - Day helpers: today in UTC with the configurable reset hour; puzzle number = days since `LAUNCH_DATE` + 1.
  - `npm run seed:sample [-- --date YYYY-MM-DD]` builds 7 fixed rooms per mode from the category engine (e.g. "Juegos de Nintendo 64" … in Normal; two-facet rooms in Hardcore), ordered by difficulty, then freezes and locks them. It refuses to overwrite a date that has runs unless `--force`.
  - `/dev/puzzle?date=`: rooms, valid-set sizes and tier cutoffs (dev only).
- **Run:**
  ```
  npm run db:generate; npm run db:migrate
  npm run seed:sample
  npm run seed:sample -- --date 2000-01-01   # the E2E date (D18)
  npm run dev                                 # http://localhost:3000/dev/puzzle
  ```
- **You see / test:** today's 7 rooms for each mode with sizes growing harder from room 1 to 7, and tier cutoffs per room.
- **Automated tests:** freeze and lock are immutable afterwards; difficulty order; puzzle numbering and the reset hour; the seed refuses to overwrite played dates.
- **Done when:** both modes have a locked puzzle today and on 2000-01-01.
- **Changes made while building it:**
  - Tables `puzzles` (date, mode, status, source, score, timestamps; at most one approved or locked puzzle per day and mode) and `puzzle_rooms` (category key and template, names in both languages, `valid_game_ids int[]`, pool sizes, ease; `popularity real[]` and `cutoffs jsonb` filled at lock). Migration `0005_puzzle_immutability` adds the triggers that keep locked puzzles unchanged (D30).
  - Extra file `src/lib/puzzles/sample.ts` (the sample run: preferred categories, then sampled ones, under the run rules of D31); `day.ts`, `freeze.ts`, `lock.ts`, `queries.ts` as planned.
  - Valid sets are built from the catalogue as of the puzzle's date (D17): 2000-01-01 uses games released by then, with its own popularity floor.
  - Until step 8 creates `runs`, `puzzleHasRuns` reports no runs (it checks whether the table exists); step 8 makes it a plain query.
  - First seed (2026-12-05, puzzle #5): Normal from Capcom (366 games, ease 127.5) to Final Fantasy (132 games, ease 46.7); Hardcore from metroidvanias of the 2010s (115 games) to Treasure (32 games). 2000-01-01 (puzzle #−9830) has locked puzzles in both modes.

### Step 8 — Game API: runs, room timer, answers, search, rate limits

- **Goal:** the server side of a full run, enforcing every rule, with answers never sent to the browser.
- **Touches:** migration for `runs`, `run_rooms`, `guesses`, `rate_limits`; `src/lib/runs/{service,rules}.ts`, `src/lib/search/search.ts`, `src/lib/rate-limit/*`, `src/lib/dev/date-override.ts`, routes:
  - `GET /api/puzzle?mode=` → number, room names and slots, timer; no answers
  - `POST /api/runs` `{ mode, playerId }` → create or resume today's run (one per player, mode and day)
  - `POST /api/runs/:runId/rooms/:room/start` → records the server start time when the input becomes active
  - `POST /api/answer` `{ runId, room, gameId, attempt, elapsedMs }` → `{ valid, tier, gs, itemName }` or `{ valid: false, retryAllowed }`
  - `POST /api/runs/:runId/rooms/:room/timeout` → empty slot (a late answer is also treated as a timeout)
  - `GET /api/search?q=&mode=` → up to 8 `{ id, name, badge?, coverUrl? }`; no year (D10, Q1)
  - dev only: `?date=` override and `POST /api/dev/reset-run`
- **Work:**
  - The server enforces room order, attempts per mode, the deadline with grace, and one run per mode per day. Rooms whose deadline passed while the tab was closed become empty.
  - Search: fuzzy matching over names and aliases (pg_trgm, adapted from game-grid), whole catalogue, same-name versions collapsed, Hardcore minimum 4 characters except exact alias matches from 2. CDN caching per `(q, mode)`, and a best-effort in-memory rate limit.
  - Production rejects any date other than today.
- **Run:**
  ```
  npm run db:generate; npm run db:migrate
  npm run dev
  # Example requests (PowerShell), listed in the step report:
  # Invoke-RestMethod "http://localhost:3000/api/search?q=zelda&mode=normal"
  ```
- **You see / test:** with the requests in the step report you can play a run from the terminal: start a room, answer correctly and wrongly, wait out a timer.
- **Automated tests:** the rules module (order, attempts, deadline and grace, lazy expiry), search option parsing and the alias exception, date override disabled in production, response shapes contain no valid-answer data.
- **Done when:** a full run through the API ends with the right GS and boss outcome, and every invalid action is refused with a clear error.
- **Changes made while building it:**
  - Migration `0006_runs`: `runs` (uuid id, puzzle, player, mode, date; total GS and boss result at the end; unique per puzzle and player; the foreign key to `puzzles` is `restrict`, so a played puzzle can't be deleted, D30), `run_rooms` (server start, wrong guesses, result, the answer's game, tier and GS), `guesses` (every judged guess, with server and client elapsed time) and `rate_limits`.
  - Every run request also carries `playerId` (D32). Extra route `GET /api/runs/:runId?playerId=` to reload a run. The answer response also has `gameName`, `timedOut` and the run's state; refused actions answer 409 with a code and cost nothing (D32). Games may be reused across rooms (the spec's no-reuse rule was dropped after review); late answers are timeouts (D33).
  - Extra files `src/lib/runs/views.ts` (the only shapes sent to the browser, tested to contain no answer data) and `src/lib/api/http.ts`.
  - `src/lib/runs/rules.ts` gained the run-level rules (`currentRoom`, `checkStart`, `checkGuess`, `expiredRooms`); `puzzleHasRuns` is now a plain query and `seed:sample --force` deletes the day's runs first.
  - Rate limits in `GAME_CONFIG.rateLimits` (D34). Search leaves out unreleased games and shows a year only on same-name results (D19).
  - Full API run on 2026-12-05 (Normal): Common, Legendary, wrong, timeout, Rare, Uncommon, Epic → 250 GS, boss beaten (150). Hardcore: a valid answer after 17 s is a timeout; a room left open while away becomes empty on reload. From Chile an answer takes about 2.2 s (≈8 round trips to Neon in us-east-1); on Vercel (iad1) the same trips take a few ms.

### Step 9 — Languages and a plain playable game (no art yet) + end-to-end smoke test

- **Goal:** the whole game playable in the browser with plain components, in Spanish and English, before any visual design.
- **Touches:** `src/i18n/{es-CL,en,index}.ts`, `src/app/page.tsx` (plain home), `src/app/play/[mode]/page.tsx`, `src/components/game/{run-flow,answer-input,inventory-bar,timer,result-plain,stats-modal}.tsx`, `src/lib/plays/storage.ts` (player id, run cache, stats), `src/lib/stats/*`, `playwright.config.ts`, `e2e/smoke.spec.ts`.
- **Work:**
  - Typed dictionaries, locale kept in a cookie (default es-CL), `<html lang>` set accordingly.
  - Home: mode buttons, puzzle number, countdown, and today's result if finished.
  - Run: room banner, timer (starts when the input appears), autocomplete with debounce (used games stay selectable, D33), retry shake in Normal, item text on correct, empty slot on wrong or timeout.
  - Plain result: GS, boss outcome, share text.
  - Stats in localStorage per mode.
  - Dev bar: date override and "reset today's run".
  - Footer credits IGDB.
- **Run:**
  ```
  npm run dev                      # http://localhost:3000
  npx playwright install chromium  # first time only
  npm run test:e2e
  ```
- **You see / test:** play a full Normal and a full Hardcore run on today's sample puzzle; switch language; reload mid-run (it resumes); open stats.
- **Automated tests:** stats calculations (streaks, win %, tier counts), storage helpers. **E2E smoke:** plays one full run on 2000-01-01 and checks the result and share text, then resets the run.
- **Done when:** both modes are playable start to finish in both languages, and the E2E test passes locally.
- **Changes made while building it:**
  - Extra files: `src/i18n/server.ts` (reads the locale cookie), `src/lib/plays/api.ts` (browser calls to the API), `src/lib/dev/page-date.ts` (the page's date and the dev override), and components `countdown`, `locale-switch`, `dev-bar`, `home-modes`, `share-button`, `site-footer`, `tier-style` next to the planned ones. `src/lib/stats/stats.ts` holds the calculations.
  - Dictionaries are plain strings with `{placeholders}` so they can be passed to client components; the language switch writes the cookie and re-renders on the server.
  - A room is entered with a button; its category, timer and input appear together, and the previous room's loot or empty slot stays on screen until then. The answer input searches from 2 characters in both modes (Hardcore gets exact matches only under 4, D10).
  - The run state now includes `serverNow`, so the browser timer follows the server's clock.
  - Streaks are consecutive days won (D35).
  - Playwright (`@playwright/test`) with `playwright.config.ts` (reuses `npm run dev` on port 3000 or starts it; `E2E_PORT` to change). `e2e/smoke.spec.ts` reads the frozen valid sets from the database only to choose its answers, plays rooms 1–6 with each room's most popular game and room 7 wrong twice, checks the tiers, GS, boss outcome and the share text in both languages, reloads, then resets the run. It passes locally in about 1 minute.

### Step 10 — 🎨 Design lab: art style — **STOP**

- **Goal:** compare 4 genuinely different art styles before drawing anything for real.
- **Touches:** `src/app/design-lab/art-style/page.tsx`, `src/components/design-lab/art-style/*`, a dev-only guard shared by every lab.
- **Options shown side by side**, each with the adventurer (idle and walking), a closed and open chest, one item per tier with its glow, a room background, a door and the banner:
  1. Pixel art drawn in code (canvas or CSS grid, crisp scaling)
  2. Flat vector SVG (clean shapes, soft shadows)
  3. CSS-only shapes (gradients and pseudo-elements, no images)
  4. Hand-drawn look (SVG with roughness filters, ink outlines)
- All original, drawn in code; no external assets unless their licence allows commercial use (credited in the lab).
- **Run:** `npm run dev` → http://localhost:3000/design-lab/art-style (toggles: walk, open chest, tier glow).
- **Automated tests:** the lab returns 404 in a production build (E2E against `next build && next start`).
- **Done when:** you pick a style. The choice and reasons go into `DECISIONS.md`.
- **Changes made while building it:**
  - `src/app/design-lab/layout.tsx` is the guard shared by every lab (404 outside `npm run dev`), plus an index at `/design-lab`. The four options live in `src/components/design-lab/art-style/{pixel,vector,css-only,hand-drawn}.tsx` with `shared.tsx` (props, tier colours, glow filter, banner wrapping) and `art.module.css` (motion, with reduced-motion fallbacks).
  - Extra toggles: item tier, banner presets (long Spanish names wrap to two lines), phone width. Each option has short notes on its trade-offs.
  - Lab-only fonts (Press Start 2P, Fredoka, Patrick Hand; SIL OFL) are declared in `fonts.ts`: declared inside the page module, Turbopack's dev server fell into a Fast Refresh reload loop.
  - The production check is a second Playwright config, `playwright.prod.config.ts` (`npm run test:e2e:prod`: `next build && next start` on port 3200), with `e2e/dev-tools.prod.spec.ts`: the labs, every `/dev/*` page and the dev reset answer 404, and the date override is refused. 8 checks pass.
  - **Chosen: option 1, pixel art** (DECISIONS.md L1). The other three options stay in the lab for reference until step 11 replaces it with the real art.

### Step 11 — Build the chosen art style

- **Goal:** the real art kit in the chosen style.
- **Touches:** `src/components/scene/{adventurer,chest,item-icon,room-background,door,banner,boss-placeholder}.tsx`, `CREDITS.md` if any asset is licensed.
- **Work:** an original adventurer with idle, walk and open-chest poses, chests, 7 slot item icons with tier variants, a room kit, all themable by tier colour. Used in the plain game from step 9 where it fits (inventory icons).
- **Run:** `npm run dev` → `/design-lab/art-style?kit=1` (kit gallery) and the game.
- **Automated tests:** component render tests for each tier and slot (no crashes, accessible labels).
- **Done when:** every asset in the kit exists, looks consistent and scales crisply on mobile and desktop.
- **Changes made while building it:**
  - Extra files in `src/components/scene/`: `sprite.tsx` (sprite renderer, standalone pixel SVG, glow filter), `colors.ts` (tier and room palettes), `text.ts` (banner wrapping). Every asset has a standalone component with an accessible label and a `…Sprite` group for composing scenes of 112 × 70 sprite pixels.
  - The adventurer is the lab's hero, 12 × 14, with idle, walk (two frames) and an open-chest pose (kneeling, arms reaching), facing either way. Items are 10 × 10; the tier sets the metal colours, Epic and Legendary get a bright gem and Legendary adds twinkling sparkles. The empty slot is a faint silhouette.
  - Banners: one line in Press Start 2P when the name fits, otherwise two balanced lines in a smaller size, with "…" only past that.
  - Press Start 2P is loaded app-wide from `src/app/fonts.ts` (`--font-pixel`); `CREDITS.md` lists the fonts and states that every sprite is drawn in code.
  - Motion classes live in `globals.css` (not CSS modules) so the components render under `node:test`; `npm test` now also runs `*.test.tsx`. `scene.test.tsx` renders every slot × tier, the empty slots, each pose, chest, door, room, banner and boss (65 checks).
  - The plain game shows the item icons in the inventory bar (empty and pending slots as silhouettes), in the loot panel (with glow) and in the result list.

### Step 12 — 🎨 Design lab: room layout and HUD (mobile and desktop) — **STOP**

- **Goal:** choose where everything sits in a room on a phone with the keyboard open, and on desktop.
- **Touches:** `src/app/design-lab/room-layout/page.tsx`, `src/components/design-lab/room-layout/*`.
- **Options:** 3–4 layouts (e.g. scene on top with input docked above the keyboard; full-bleed scene with an overlay HUD; split panel on desktop; compact "card" room), each showing the banner, chest, door, timer, input and inventory bar. A phone frame simulates the on-screen keyboard (uses the `visualViewport` approach the final build will use).
- **Run:** `npm run dev` → `/design-lab/room-layout` (toggle device: phone, phone + keyboard, desktop).
- **Done when:** you pick a layout. Recorded in `DECISIONS.md`.
- **Changes made while building it:**
  - First, per your request after step 11: room names left `GET /api/puzzle`; each room's name now arrives in the run view once the room starts (D36).
  - Four layouts: A stacked (scene on top, input docked low), B full-bleed scene with an overlay HUD, C split panel on desktop / panel below on phone, D compact card. Each has the banner, chest, door, timer, input (with sample suggestions) and inventory.
  - The keyboard is handled the way the game will handle it: `src/lib/viewport/use-viewport-box.tsx` reads `window.visualViewport` (the area above the keyboard) and the layout fills that box. The lab's phone frames provide a simulated box through the same hook, so lab and game run the same layout code. Pure geometry (keyboard size, whole-number pixel scale) is in `src/lib/viewport/geometry.ts` with tests.
  - Layouts switch to their desktop arrangement on the box's width (768 px), not media queries, so frames and real devices agree.
  - The room is always drawn at a whole-number scale (badge in each corner); any space around it continues the brick wall and floor. The category banner is HTML over the scene, so it stays legible; the lab compares the pixel font with a plain font.
  - `?live=<layout>` shows one layout full screen on the real device, to try the real keyboard on a phone (run the dev server with `-H <your LAN IP>`).
  - Phone presets: 390 × 740, 360 × 640 and iPhone SE 375 × 553 (browser viewports), with typical keyboard heights. With the keyboard open the lab shows 3 suggestions instead of 5.

### Step 13 — Build the room scene, HUD and room transitions

- **Goal:** the real room screen with walk-in, walk-to-chest, walk-out and the next-room transition.
- **Touches:** `src/components/scene/{room-scene,hud,transition}.tsx`, `src/components/game/run-flow.tsx`.
- **Work:** the chosen layout; the input stays visible above the keyboard; transitions total ≤ 2.5 s; the timer starts only when the input is active; `prefers-reduced-motion` uses simple fades.
- **Run:** `npm run dev`; test on a phone through your LAN IP, and in desktop browser device mode.
- **Automated tests:** E2E smoke still passes; a timing test that the room-to-room sequence stays under the configured limit.
- **Done when:** a run feels fast on mobile, the input never hides behind the keyboard, and reduced motion works.
- **Changes made while building it:**
  - `src/components/scene/room-scene.tsx` draws a room from a scene state (adventurer position and pose, chest closed/open/rattling, the loot rising, door, fade); moves are CSS transitions. The step 12 lab now uses it too.
  - `src/components/scene/transition.ts` plans each sequence as timed phases from `GAME_CONFIG.transitions` (correct: walk to chest 350, open 250, hold the loot 900, walk out 450, fade 150, walk in 400 = 2500 ms; miss: rattle 700 and the same way out). Unit tests check every plan, with and without reduced motion, stays within `maxRoomToRoomMs`.
  - `src/components/scene/hud.tsx`: the countdown hook, timer ring (phone) and bar (desktop), category banner, room counter and inventory (row or named column).
  - `src/components/game/room-screen.tsx` runs a room: walk in, start the room on the server (its timer starts here), answer, outcome, the way into the next room (D37). Layout A below 768 px of visible width, C above (`GAME_CONFIG.ui`). After room 7 the input becomes "Face the boss".
  - `run-flow.tsx` is now a short lobby (start, or continue after a reload between rooms), the room screen, then the result. A reload inside an open room goes straight back into it.
  - The answer input stays mounted and goes read-only between rooms (the keyboard stays open), suggestions open upwards on phones (3 with the keyboard open, 5 otherwise) and the arrow keys follow the screen.
  - Category names up to 14 characters use the pixel font on the banner, longer ones the plain font (L2). Press Start 2P has no capital accented letters (and its lowercase already looks like capitals), so pixel labels aren't uppercased.
  - Revised after your review: on desktop the play moved into the scene (category banner above the chest, input in a dialogue box at the bottom centre), the side panel became inventory and progress (room count, score with the boss's requirement, seven readable slots), and the screen is capped at 1440 px and centred (`GAME_CONFIG.ui.maxScreenWidthPx`). `RoomScene` can keep a band at the bottom free of the room (`reserveBottom`) and hands its geometry to the overlay, so HTML can sit at scene positions. In both layouts: "Nombra un juego de:" above the category, the running score, a clock on the timer that turns amber (≤ 10 s) and red (≤ 5 s), brighter empty slots, small labels in the sans font, the typed text in bold in the suggestions (`src/lib/search/highlight.ts`, accent- and case-insensitive, with tests) and the input focused on entering each room.
  - Tests: `e2e/smoke.spec.ts` plays through the room screen on desktop and checks each room-to-room sequence's own time (measured by the screen, network excluded) stays within the limit; the new `e2e/room-screen.spec.ts` plays two Hardcore rooms on a 390 × 740 phone with reduced motion (fades only, the input inside the visible area, resuming an open room after a reload). Shared helpers in `e2e/helpers.ts`.

### Step 14 — 🎨 Design lab: chest opening and item reveal per tier — **STOP**

- **Goal:** choose how a chest opens and how items appear for each tier, and how failure looks.
- **Touches:** `src/app/design-lab/chest/page.tsx`, `src/components/design-lab/chest/*`.
- **Options:** 3–4 animation sets, each with Common → Legendary (Legendary biggest), the item flying to its slot, and both failure variants (rattles and stays locked / opens to dust). Buttons replay each tier and failure.
- **Run:** `npm run dev` → `/design-lab/chest`.
- **Done when:** you pick a set. Recorded in `DECISIONS.md`.

### Step 15 — Build the chest and item animations

- **Goal:** the chosen animations in the real game.
- **Touches:** `src/components/scene/{chest-sequence,item-reveal,fly-to-slot}.tsx`.
- **Work:** tier-driven effects (DECISIONS L3), reduced-motion fallbacks, kept inside the 2.5 s budget plus the tier's extra hold (Epic +250 ms, Legendary +500 ms).
- **Run:** `npm run dev`; the dev bar gains "force tier" to preview each tier in a real room.
- **Automated tests:** animation-sequence state machine (correct, retry, wrong, timeout) unit-tested.
- **Done when:** every tier and failure plays correctly in the game, on mobile too.
- **Changes made while building it:**
  - `src/components/scene/sequence.ts` is the room's state machine (open → retry → open, or open → playing → next room / finished) with the reveal's timeline, both derived from the phases in `transition.ts`, so the effects and the walking agree. The room screen's resolve loop is driven by it. `transition.ts` now plans by tier: Epic and Legendary hold longer and `roomToRoomLimitMs(tier)` is the limit; failures walk to the chest too (D41).
  - `src/components/scene/reveal.tsx` draws set E inside the room SVG (rays, spin, sparks, flash, Common's puff, the padlock, dust and moths), moved from the lab with its numbers in `GAME_CONFIG.reveal`; its CSS is the `reveal-*` classes in `globals.css` (the scene kit's convention, so the layers can be render-tested). The tier light, the flash and the timeout's darkness reach the edges of the room's box, and Legendary's rays fill it.
  - `src/components/scene/fly-to-slot.tsx`: the inventory is HTML outside the room, so the item flies as HTML from its place above the chest to its slot's icon (row on phones, side panel on desktop), and the slot flashes in the tier's colour. Reduced motion: the loot fades in and its slot fades in after the hold.
  - The outcome label appears with the item; the HUD keeps the room's result and score back until the item lands (D41). On phones the label moved above the item (D42).
  - Dev "force tier" (`npm run dev` only): in the dev bar, and on the room screen (the dev bar is under it while playing): every resolved room plays the chosen tier, a wrong answer or a timeout, whatever the answer; the label is marked "dev", the server's result and the score stay real. A retry stays a retry. Kept for the tab's session.
  - The chest lab now draws sets D and E with the game's reveal and keeps its own effects for A–C; its timeline is the game's.
  - Retired: the step 13 scene's `chest`/`item`/`itemUp` fields and the `scene-rattle` class.
  - Tests: `sequence.test.ts` (correct per tier, retry, wrong, timeout, last room, guards, timeline, reduced motion, force), `transition.test.ts` (per-tier limits), render checks of every tier and failure in `scene.test.tsx`. Browser: `e2e/reveal.spec.ts` plays Common → Legendary (forced) and both failures on desktop (Normal, forced) and on a 390 × 740 phone (Hardcore, a real wrong answer and a real timeout), checking the chest, the flight, the slot flash and each room-to-room time against its tier's limit (`E2E_SHOTS_DIR` saves a screenshot of each). The smoke test checks each transition against the previous room's tier and that Normal's retry leaves the chest alone; the phone test checks the reduced-motion reveal.

### Step 16 — 🎨 Design lab: boss encounter — **STOP**

- **Goal:** choose a 2–4 s boss fight whose outcome follows from GS.
- **Touches:** `src/app/design-lab/boss/page.tsx`, `src/components/design-lab/boss/*`.
- **Options:** 3–4 encounters (e.g. a gear-vs-boss power bar clash; a turn-based strike exchange; a single dramatic charge; a silhouette duel), each with win and loss versions and a GS slider.
- **Run:** `npm run dev` → `/design-lab/boss`.
- **Done when:** you pick one. Recorded in `DECISIONS.md`.
- **Chosen (2026-12-08): B, strike exchange (DECISIONS L4).** The lab stays for later changes: step 17 imports the game's pieces back into it, as the chest lab does.
- **Built (2026-12-07):**
  - `/design-lab/boss` plays four encounters side by side: **A** power clash (beams meet and the clash point is pushed to the weaker side, a tug-of-war bar on top), **B** strike exchange (one strike per item in room order, each taking its GS off the boss's health = the requirement; the boss hits back once if it survives), **C** single charge (a gauge fills to your GS against a mark at the requirement, then a charge, a freeze frame and the result), **D** silhouette duel (dark room, red moon, one slash, a pause, one falls).
  - Each plays a win and a loss, and shows the margin: a rout against a near thing (A sways back towards the winner before it breaks, B stops early or leaves a sliver of health, C shakes harder, D's winner drops to one knee). Every one lasts 2.0–3.2 s; reduced motion is a fade from the standoff to the outcome (2.2 s).
  - The GS slider (and quick picks: crushing loss, narrow loss, narrow win, crushing win, for Normal 150 and Hardcore 250) builds a mixed loadout that adds up to that GS, and the adventurer **wears it**: helm, armour, gloves, boots and amulet recolour in their tier, the sword and shield are drawn in theirs (empty slots show the plain tunic, bare hands). The outcome is `bossOutcome`, the server's check.
  - Encounters are drawn as pure functions of time (a clock or a "stop time" scrubber to look at any frame), unlike the chest's CSS animations; step 17 can keep either. The boss is still the step 11 stand-in.
  - Tests: `src/components/design-lab/boss/plans.test.ts` (every encounter lasts 2–4 s for every reachable GS in both modes, with and without reduced motion; the outcome matches `bossOutcome`; loadouts add up; strike exchange stops at the killing strike). The production check covers `/design-lab/boss` as a 404.

### Step 17 — Build the boss encounter

- **Goal:** the boss room after room 7.
- **Touches:** `src/components/scene/{boss-room,boss}.tsx`, `run-flow.tsx`.
- **Work:** the adventurer wears the 7 items found, the GS against the requirement, the outcome animation, then the result screen.
- **Run:** `npm run dev`; use the dev bar to force a win and a loss.
- **Automated tests:** E2E smoke covers the boss step; unit test that the animation outcome always matches the server outcome.
- **Done when:** win and loss both play in 2–4 s and lead to the result screen.
- **Changes made while building it (2026-12-08):**
  - Your calls after step 16: the boss is redrawn (D44: seven designs plus the stand-in, your sprites replacing my drafts; the game draws a different one each day from six, L5: `DAILY_BOSSES` and `bossOfPuzzle` in `src/components/scene/bosses.ts`, tested in `bosses.test.ts`, and the e2e fight checks the E2E date's boss). After review: a 1 s standoff before the first strike (`standoffMs`); and the dialogue box's stakes line no longer stays under the outcome. `.reveal-show` and `.reveal-hide` stepped at the end of their 1 ms, and Chrome's rounding could leave progress just under 1, so they now step at its start and the fight starts on its own after room 7 (D43).
  - Files differ from the plan: the fight is `src/components/scene/boss-fight.ts` (the pure plan: strikes, health, the deciding hit, the label, the length, always ending as given) and `boss-fight-frame.tsx` (drawn as a pure function of time, played by `requestAnimationFrame`), with `boss.tsx` (any boss design, its looks, crumble and split, the boss room and dais), `fighter.tsx` (the adventurer wearing the loot, the fighting poses) and `bosses.ts` (the designs). `boss-placeholder.tsx` is gone. The room screen plays the walk into the boss room and the fight (`RoomScene` draws the boss room when `scene.boss` is set); `run-flow.tsx` didn't need to change.
  - The boss lab now uses the game's pieces: B is the game's own fight, the other encounters draw any boss, and a "Boss look" gallery puts a design into every encounter.
  - Dev bar: "Forzar jefe" (win or loss) next to "Forzar tier", also on the room screen.
  - Tests: `boss-fight.test.ts` checks every one of the 6^7 loadouts in both modes (the boss falls exactly when `bossOutcome` says the run is won, each strike deals its item's GS, 2–4 s, the counter only on a loss), the forced outcomes, the health drain, reduced motion and the walk in; `scene.test.tsx` checks every boss design. Browser: the smoke test plays through the boss (the server's outcome) to the result; the new `e2e/boss.spec.ts` plays a real loss on desktop, a forced win on a phone (marked dev, the result still the real loss) and the reduced-motion fade, each fight within 2–4 s with the button when it ends; `e2e/reveal.spec.ts` waits for the fight after room 7.

### Step 18 — 🎨 Design lab: result screen and character sheet — **STOP**

- **Goal:** choose how the result, character sheet and reveal look.
- **Touches:** `src/app/design-lab/result/page.tsx`, `src/components/design-lab/result/*`.
- **Options:** 3–4 layouts (e.g. RPG character sheet with paper-doll slots; an inventory grid; a loot-receipt scroll; a stacked card per room), each with a win and a loss sample, the reveal per room and the share button.
- **Run:** `npm run dev` → `/design-lab/result`.
- **Done when:** you pick one. Recorded in `DECISIONS.md`.
- **Chosen (2026-12-09): A, character sheet, on phones and on desktop (DECISIONS L6).** Step 19 builds it as the real result screen: its entrance timings go into `GAME_CONFIG`, the lab's strings in `copy.ts` move into `src/i18n`, and the shared pieces it needs (paper doll, GS meter, reveal lists, share block) move out of the lab into `src/components/game/`.
- **Built (2026-12-09):**
  - `/design-lab/result` shows four layouts side by side, each scrolling inside a phone frame (390 × 740, 360 × 640, 375 × 553: the room-layout lab's frames) or a desktop frame. Like the room screen, each switches to its desktop arrangement on the box's width (768 px), so frames and real devices agree. **A** character sheet: the adventurer as a paper doll, the helm, armour, gloves and boots down one side, weapon, off-hand and trinket down the other, then room-by-room rows that open to the reveal. **B** inventory grid: portrait and score, eight cells (seven items and the boss); a cell opens its details, and the boss's cell lists each strike. **C** loot receipt: the run printed on parchment, a line per room, the total against the boss's price and a stamp with the outcome. **D** card per room: the boss room as the fight ended, then seven always-open cards, with the share button docked at the bottom on phones.
  - Every layout shows the adventurer wearing the loot (`Fighter`: victory on a win, kneeling on a loss), each item named in its tier colour, the empty slots, GS against the requirement (and the margin), "Jefe derrotado" / "Derrotado por el jefe", each room's category, the answer (wrong guesses struck through, timeouts said), the 3 most common and 3 rarest answers in their tier colours (the player's own marked), the share text and button (Web Share on phones, the clipboard elsewhere), the countdown and the other mode. Wrong answers show where step 19's "Creo que era correcta" goes.
  - Switches: win or loss, Normal or Hardcore, Spanish or English, phones or desktop, the phone size, reduced motion (every entrance becomes one fade), replay. `?live=<layout>&sample=<normal-win|normal-loss|hardcore-win|hardcore-loss>&lang=en&reduced=1` shows one layout as a whole page on the real device.
  - Sample data in `src/components/design-lab/result/samples.ts`, shaped like what step 19 will build (the room view plus the guesses and the reveal); GS and outcome come from the game's scoring. The wins show all five tiers and both failures; Hardcore's win is exactly the requirement (250). Entrance timings are lab-only (as in the chest and boss labs); the chosen layout's go into `GAME_CONFIG` in step 19.
  - Tests: `samples.test.ts` (outcomes match `bossOutcome`, GS adds up, statuses, 3 + 3 reveals, share text). The production check covers `/design-lab/result` as a 404.

### Step 19 — Build the result screen, reveal, share and answer reports

- **Goal:** the full result screen from §8.
- **Touches:** `src/components/game/{result-screen,character-sheet,room-reveal,share-button,report-answer}.tsx`, `GET /api/runs/:runId/result`, `POST /api/reports`, migration for `answer_reports`.
- **Work:**
  - Character sheet with tier colours and item names; GS, requirement and outcome.
  - Share: Web Share API on mobile, clipboard as the fallback.
  - Reveal per room: the player's answer and tier, the 3 most common and 3 of the rarest valid answers (from the frozen popularity order until enough real answers exist; the threshold is in config).
  - "Creo que era correcta" / "I think this was correct" after a wrong answer, rate-limited.
  - Countdown to the next puzzle and a link to the other mode.
- **Run:** `npm run dev`; finish a run; try share on a phone and on desktop; report a wrong answer.
- **Automated tests:** reveal selection (common vs rarest, with and without real data), the result endpoint refuses unfinished runs, report validation. E2E checks the result screen and copies the share text.
- **Done when:** everything in §8 works in both languages, and reports reach the database.
- **Built (2026-12-10):**
  - **Server:** `GET /api/runs/:runId/result?playerId=` returns the finished run's `RunResult` (`src/lib/runs/result.ts`): each room's category, answer, wrong guesses (and whether this run reported them), tier, GS, item name and reveal. An unfinished run answers 409 `run_not_finished`, another player's 404. The reveal comes from the frozen popularity order until `GAME_CONFIG.result.realAnswersMin` players have answered the room correctly, then from their answers (D45). `POST /api/reports { runId, playerId, room, gameId }` files a report for a guess the finished run had judged wrong; it's idempotent and rate-limited (`rateLimits.reports`, D46). Migration `0007_answer_reports`.
  - **Screen (L6):** `result-screen.tsx` (banner, GS meter, sheet, rows, share block; one column on phones, two from 768 px), `character-sheet.tsx` (the paper doll and the seven slots), `room-reveal.tsx` (rows, answer line, reveal lists), `report-answer.tsx`, `result-parts.tsx` (pieces shared with the lab), `result-model.ts` (the day's boss, the loadout and the boss check from the result), `share-button.tsx` (now styleable; Web Share on phones, the clipboard elsewhere), `result.module.css`. Entrance timings, reveal counts, the real-answers threshold and the meter's scale are in `GAME_CONFIG.result`. The new words are in `src/i18n` (`result.*`). `result-plain.tsx` is gone.
  - **Flow:** `run-flow.tsx` fetches the result as the run ends and shows the screen after the fight (or straight away after a reload). The play page is wider so the desktop arrangement fits (D47).
  - **Lab:** layout A in `/design-lab/result` is now the game's `ResultScreen`; the samples have the endpoint's shape (`RunResult`), and Normal's win now has a correct answer after a retry. Layouts B–D use the game's pieces.
  - **Tests:** `src/lib/runs/result.test.ts` covers the reveal (common vs rarest, ties, small rooms, real answers and their top-up, the threshold), building the result (misses, late answers, reported flags, GS, boss), the report rules and the report body's validation. Samples are re-checked in `samples.test.ts`. Browser: the smoke test checks the sheet's slots, room 1's reveal (our answer marked among the most common), both wrong guesses in room 7 with a report that reaches the database (and is remembered after a reload), and copying the share text. The new `e2e/result.spec.ts` checks the refusals: an unfinished run's result and reports, another player's result, malformed reports.

### Step 20 — 🎨 Design lab: home screen and mode select — **STOP**

- **Goal:** choose the home screen and the mode picker.
- **Touches:** `src/app/design-lab/home/page.tsx`, `src/components/design-lab/home/*`.
- **Options:** 3–4 homes (e.g. dungeon entrance with two doors; a quest board; a title screen with a menu; a map with two paths), each showing the puzzle number, countdown, the finished-today state, the stats button and the language switch.
- **Run:** `npm run dev` → `/design-lab/home`.
- **Done when:** you pick one. Recorded in `DECISIONS.md`.
- **Chosen (2026-12-10): H, camp by the castle, reworked (DECISIONS L7).** Step 21 builds it as the real home: Jersey 10 moves into `src/app/fonts.ts`, the lab's words in `copy.ts` move into `src/i18n`, its timings (the castle's red fade, the entrance) go into `GAME_CONFIG`, and the pieces it needs (the camp scene, logo, signpost, look arrows, mode picker) move out of the lab into `src/components/`. The site's shared header (Loot Drop + ES/EN) should not show on `/`, since the home draws its own. The look names exist only in Spanish until step 28.
- **Built (2026-12-10):**
  - `/design-lab/home` shows eight homes side by side, each in a phone frame (390 × 740, 360 × 640, 375 × 553) or a desktop frame, switching to its desktop arrangement at 768 px as the other labs do. **A** dungeon entrance with two doors (a finished mode's door shut with a seal or a cross). **B** quest board with today's boss on a Wanted poster. **C** title screen with a menu and a blinking cursor (↑/↓). **D** overworld map with two paths and the day's progress as stones. **E** gatehouse with today's boss as a shadow in the doorway. **F** and **G** follow your sketch (camp by the castle; F with mode tabs, G with the interface in the world and an RPG dialogue box). **H** combines G's scene with F's tabs, reworked after your review (L7).
  - Every home shows the game's name, the puzzle number, the countdown, both modes with their one-line rules and today's state (not started, in progress with the room, or finished with GS and outcome), the stats button (a placeholder until step 21), the language switch and the IGDB footer. A and D–H have a place for step 28's picker; the lab's "Cambiar", arrows and adventurer cycle the ten looks.
  - Switches: sample (fresh day, Normal won, both done with a win and a loss, Normal in progress), Spanish or English, phones or desktop, the phone size, the character, reduced motion (entrances become one fade, the red light switches at once), replay. `?live=<home>&sample=<fresh|one-done|both-done|playing>&lang=en&reduced=1&look=<id>` shows one home as a whole page on the real device. The lab's buttons don't leave the lab: a mode's button shows where it would go.
  - H's pieces: `camp-mix.tsx` (header, signpost, look arrows, mode picker), `camp-scene.tsx` (the scene; H's road shape, moon, stars and sky are options, so F and G are unchanged), `logo.tsx` (the logo traced from Jersey 10's glyphs), `display-font.ts` (Jersey 10 through `next/font`, lab only for now, and the helpers that keep it on whole pixels). H centres its column on a whole pixel (`mx-auto` put it half a pixel off on odd widths, which blurred the pixel font), sizes the sign for the widest countdown, and marks whether the sign stands clear of the road. On a 1× Windows screen the sign's words at Jersey 10's native size are a touch soft (system text smoothing); at twice the size, and on 2× and 3× phones, they are sharp.
  - Sample data in `src/components/design-lab/home/samples.ts`; GS and outcomes come from the game's scoring. Animation timings are lab-only, as in the other labs; the chosen home's go into `GAME_CONFIG` in step 21.
  - Tests: `samples.test.ts` (states, puzzle number, the day's boss, GS and outcomes match the scoring). Layout checked with screenshots at 390 × 740, 375 × 553, 360 × 640 and desktop, in every sample and both languages: nothing scrolls sideways, and on phones both modes, the countdown and a play button are visible without scrolling. The production check covers `/design-lab/home` (and `/design-lab/adventurers`, which was missing) as a 404.

### Step 21 — Build the home screen, stats modal, language switch and footer

- **Goal:** the final home screen and the stats modal (§9).
- **Touches:** `src/app/page.tsx`, `src/components/game/{home,mode-select,stats-modal,language-switch,site-footer}.tsx`, metadata and Open Graph image.
- **Run:** `npm run dev`.
- **Automated tests:** E2E: start from home, pick each mode, see the finished state after a run, open stats, switch language.
- **Done when:** home and stats match the chosen design on mobile and desktop.
- **Built (2026-12-10):**
  - **Home (L7, H):** `/` renders `src/components/home/home.tsx`, which reads today's state of each mode from the run cache (`src/lib/plays/mode-day.ts`: not started, in progress with the room, finished with GS and outcome) and draws `home-screen.tsx`: the header (Estadísticas, icon only on phones, and ES/EN, which writes the locale cookie), the camp scene with the logo and the signpost (real puzzle number and countdown, three centred lines), the mode picker (tagline, two tabs, the chosen mode's rules, "Botín de hoy n/7", slots and one button: "Entrar", "Continuar" or "Ver resultado" to `/play/<mode>`) and the IGDB footer. The first unfinished mode is selected at the start; Hardcore lights the castle red; the flag shows the chosen mode's result. The ◀ ▶ arrows by the adventurer, and tapping it, cycle the ten looks (`look-controls.tsx`; your call after review): the choice isn't saved or taken into runs until step 28, and the art loads on demand (`use-look.ts`). The dev bar's "Personaje" still sets the look. The site's shared header and footer are hidden on `/` (`site-chrome.tsx`). D48–D50.
  - **Stats modal (§9):** `stats-modal.tsx` rebuilt in H's style (stepped corners, Jersey 10 tabs per mode): played, wins, win rate, current and best streak, best GS, a bar per tier plus empty slots, and a note that stats stay in this browser. Native dialog with a focus trap, Escape, a close button and focus returned to the opener; it snaps to whole pixels. Numbers from `loadStats` in `storage.ts`. The play page uses the same modal.
  - **Moved out of the lab:** Jersey 10 and its whole-pixel helpers into `src/app/fonts.ts`; the words into `src/i18n` (`home.*`, `stats.*`, `meta.imageAlt`); the castle fade, entrance, slot pulse, scene sizing and 44 px tap size into `GAME_CONFIG.home`; the scene and logo into `src/components/scene/`, the signpost, picker and slot row into `src/components/home/`. Lab H renders the game's `HomeScreen` with sample data (its look arrows are a lab-only overlay for step 28); A–G use the game's slot row and words; the lab's stats button opens the real modal.
  - **Metadata:** the home's title, description, canonical, Open Graph and Twitter tags; `metadataBase` from `siteUrl()` (optional `NEXT_PUBLIC_SITE_URL`, else Vercel's production address). `src/app/opengraph-image.tsx` draws the camp scene and logo (serialised by `svg-markup.ts`) with the Spanish tagline, built once (D50).
  - **Desktop room height (after review):** layout C stops at 1440 × 900 (`GAME_CONFIG.ui.maxScreenHeightPx`), centred on whole pixels, so a big monitor no longer stretches the room to its full height.
  - **Tests:** `mode-day.test.ts` (each mode's state from the cache, first open mode, loot count, flag, slots), `storage.test.ts` (`loadStats`: numbers, tiers, streaks, pre-launch days left out), `svg-markup.test.tsx`, `site.test.ts` (`siteUrl`). Browser: the new `e2e/home.spec.ts` (fresh day, each mode's button, finished state after a run, stats and its keyboard, English kept after a reload); the production check looks for the new home and the Open Graph image. Layout checked at 390 × 740, 375 × 553, 360 × 640, 768 × 1024, 1024 × 700 and 1440 × 900 in all four states and both languages: nothing scrolls sideways; on phones both modes, the countdown and the button fit on the first screen (with the dev bar hidden).

### Step 22 — Puzzle generator: candidates for upcoming days

- **Goal:** generate candidate puzzles for both modes for the next 7 days (§6.4).
- **Touches:** `src/lib/puzzles/generator.ts`, `scripts/puzzles/generate.ts`.
- **Work:**
  - Several candidates per day and mode, seeded by date for reproducibility, ranked by a quality score.
  - Pool rules, a variety of facet types, no repeated facet within a run, and a cooldown so categories don't repeat across recent days.
  - No difficulty arc: rooms don't get harder from room 1 to 7 (D51), so nothing sorts a puzzle's rooms by ease.
  - Never touches approved or locked puzzles.
- **Run:**
  ```
  npm run puzzles:generate -- --days 7 --dry-run
  npm run puzzles:generate -- --days 7
  npm run dev     # /dev/puzzle?date=… shows candidates
  ```
- **Automated tests:** reproducibility for a fixed seed, cooldown, variety, rooms kept in the generator's order, approved puzzles left alone.
- **Done when:** 7 days × 2 modes of candidates exist and read well in `/dev/puzzle`.
- **Built (2026-12-11):**
  - **Generator** (`src/lib/puzzles/generator.ts`, pure): seeded draws, variety limits per facet group and kind, the cooldown and the quality score (D52–D55). `upcoming.ts` plans the days in date order (each day's cooldown sees the earlier days' top candidates) and decides which stored candidates a rerun replaces (D57); `generate-upcoming.ts` loads the catalogue once, cuts it to each date (`snapshotAsOf`, D17), builds the categories, freezes the rooms (D56) and writes them (`replaceCandidates` in `queries.ts`). Every number is in `GAME_CONFIG.generator`.
  - **No difficulty arc (D51):** `freezeRooms` keeps the order it's given and still stores each room's ease; schema and README comments updated.
  - **Run rules:** `fitsRun` (`sample.ts`) compares values by subject, so a franchise and its collection, or the Mario values, never meet in a run (D55).
  - **Script:** `npm run puzzles:generate -- --days 7 [--dry-run] [--from YYYY-MM-DD] [--mode normal|hardcore]` prints, per day and mode, the categories free of the cooldown, the chosen puzzle, and each candidate's score parts and rooms (both names, key, pool sizes, ease, top 3 games).
  - **`/dev/puzzle?date=…`:** per mode, the chosen puzzle next to the candidates, best first, with the score's parts, pool sizes, ease and top games.
  - **Names** fixed after reading the dry runs (D58).
  - **Data:** 5 candidates per day and mode for 2026-12-11 to 12-17 (70 puzzles). A rerun gives the same candidates; locked puzzles untouched.
  - **Tests:** `generator.test.ts` (same seed, ranking, run rules and variety, room order through `freezeRooms`, cooldown by category, value, overlap, kind and subject, score parts), `upcoming.test.ts` (approved, locked, played and other-source puzzles never replaced; nothing replaced when nothing is found; date order; neighbours), `snapshot.test.ts` (`snapshotAsOf`), `freeze.test.ts` and `sample.test.ts` updated.
  - **Checks:** lint, typecheck, 464 unit tests, build and `test:e2e:prod` (15 of 15) pass. `test:e2e` was stopped for low memory after 5 of 9 passed (boss and home); the other 4 still need a full run.
  - **Open for steps 23–24 and curation:** regenerate later unchosen days when a non-top candidate is approved; Hardcore data oddities (regional distributors as publishers, duplicate Ren'Py engines, odd theme pairs, "Juegos tácticos" includes tactical shooters); maybe require at least 5 floor-eligible games per Hardcore room.

### Step 23 — Admin page: approve, reroll, rename, reports

- **Goal:** the password-protected review flow.
- **Touches:** `src/app/admin/*`, `src/app/api/admin/*`, `src/lib/admin/{auth,actions}.ts`.
- **Work:**
  - Login with `ADMIN_PASSWORD`; signed, httpOnly session cookie (`ADMIN_SESSION_SECRET`).
  - Upcoming 7 days per mode: approve a candidate, reroll one room, edit a room name in either language.
  - Pending answer reports: approve (adds the game to that day's valid set with a tier from the stored cutoffs) or reject.
  - A small panel with win rate and GS distribution per mode and day, for tuning.
- **Run:** `npm run dev` → http://localhost:3000/admin
- **Automated tests:** auth (wrong password, tampered cookie, expiry), reroll keeps the pool rules and the run rules (D31), report approval tiering, rename validation.
- **Done when:** you can approve a week of puzzles and handle a report locally.
- **Built (2026-12-11):**
  - **Login** (`src/lib/admin/auth.ts`, pure; `session.ts`): `ADMIN_PASSWORD` gives a signed (HMAC-SHA256), httpOnly, `sameSite: strict` cookie for `/admin` only, valid 12 h; changing either variable logs every session out. 5 attempts per 15 min per IP and 30 per hour in all (D59). Without both variables `/admin` says it's disabled. Works in production (not a dev page).
  - **Puzzles** (`/admin`): today and the next 7 days per mode. Day chips say what can be done ("can discard", "played", "live", "✓ approved", "n cand."). Each day shows the chosen puzzle and the candidates, best first, with score parts, rooms, pool sizes, top games and cooldown clashes. Approve, back to candidates, discard an unplayed sample (D60–D61), reroll a room from 3 options (D63), rename a room in both languages (D64). Nothing before today, never 2000-01-01.
  - **Later days:** a change to a day's effective puzzle regenerates the later days in the background, one regeneration at a time per mode, with a banner that refreshes the page until it's done (D62). `replaceCandidates` now locks the day and replaces all of its unplayed generator candidates, after two overlapping regenerations left 10 candidates on a day.
  - **Reports** (`/admin/reports`): pending reports grouped per room and game, with the tier approval would give. Approving adds the game to `loot_drop.accepted_answers` (migration `0008`, guarded by a trigger), which answer checking and the reveal read; finished runs keep their result (D65).
  - **Tuning** (`/admin/tuning`): per mode and day, runs started and finished, win rate, median GS, a GS histogram against the boss requirement, and each room's answer rate (D66).
  - **Code:** `src/lib/admin/` (`auth`, `session`, `rules`, `reroll`, `tuning`, `regeneration-queue`, `service`), `src/app/admin/` (pages and `actions.ts`), `src/components/admin/`. Answer checking (`runs/service.ts`) and the reveal (`withAccepted` in `runs/result.ts`) read accepted answers. `GAME_CONFIG.admin` and two new rate limits.
  - **Tests:** `auth.test.ts` (wrong password, tampered and expired cookies, rate limits, missing or short variables), `rules.test.ts` (what each status allows, approval plans, rename validation, report decisions and tiers, the effective puzzle), `reroll.test.ts` (options keep pool, run, variety and cooldown rules; rechecked on apply; score), `tuning.test.ts`, `regeneration-queue.test.ts`, `withAccepted` in `result.test.ts`; `e2e/admin.prod.spec.ts` (login, tampered cookie, logout, approve and send back). The database protections were checked in a rolled-back transaction.
  - **Checks:** lint, typecheck, 511 unit tests, build and `test:e2e:prod` (19 of 19) pass. `test:e2e`: 7 of 9 pass (step 22's leftovers included); the phone reveal missed its timing limit once under load and passed alone; `smoke.spec.ts` fails apart from this step: after the final reload the result's GS counter stays at 0 although `data-gs` is right. To be fixed separately.
  - **Data:** Hardcore 12-12 has an approved puzzle (its sample discarded); Hardcore 12-13 to 12-18 regenerated against it.
  - **Open:** `smoke.spec.ts`; Vercel needs `ADMIN_PASSWORD` and `ADMIN_SESSION_SECRET`; the background regeneration's state lives in one server instance (another instance's page doesn't show the banner).

### Step 24 — Player data: answer log, blended popularity, day lock, cron

- **Goal:** §5.5 and the nightly job.
- **Touches:** `src/lib/popularity/blend.ts`, `src/lib/puzzles/lock.ts`, `src/app/api/cron/daily/route.ts`, `vercel.json`.
- **Work:**
  - Valid answers are logged (game, category, mode, date; only dates ≥ `LAUNCH_DATE`).
  - Blending: per-game count `n` and observed share; `effective = w · observed + (1 − w) · prior` with `w = n / (n + 200)`, both normalised to the same scale (formula documented in code).
  - The cron (22:00 UTC, protected by `CRON_SECRET`):
    1. recompute blended popularity
    2. auto-approve tomorrow's top candidate if none is approved
    3. lock tomorrow (snapshot and cutoffs)
    4. top up candidates to 7 days ahead
    5. clean up old rate-limit rows
  - On-request fallback: if today isn't locked, lock it under an advisory lock.
- **Run:**
  ```
  npm run dev
  # with CRON_SECRET set in .env:
  # Invoke-RestMethod http://localhost:3000/api/cron/daily -Headers @{ Authorization = "Bearer $env:CRON_SECRET" }
  ```
- **Automated tests:** blend formula (n = 0 gives the prior; large n approaches observed), lock is idempotent and immutable, auto-approve picks the top candidate, the cron refuses requests without the secret.
- **Done when:** the cron run locally locks tomorrow and reports what it did.
- **Built (2026-12-11):**
  - **Answer log** (`src/lib/popularity/answer-log.ts`): a query over `guesses` (valid), `runs` and `puzzle_rooms`, no new table (D67). Counts only dates from `launchDate` to today and runs created on their own puzzle day (D68).
  - **Blend** (`src/lib/popularity/blend.ts`, pure; `store.ts` writes): `observed = log(1 + n) / log(1 + max n)`, `w = n / (n + 200)`, exactly the prior at n = 0; recomputed from scratch, only changed rows written (D69). `npm run popularity:prior` re-blends with the same formula.
  - **Day settlement:** `dayLockPlan` (`lock.ts`, pure) and `settleDay` (`queries.ts`): approve the effective puzzle (source `auto`, D72) and lock, under an advisory lock per day and mode. `effectivePuzzle` moved to `upcoming.ts` (the admin rules re-export it). `lockPuzzle` split so settlement locks inside its own transaction.
  - **Cron** (`src/app/api/cron/daily/route.ts`, `src/lib/cron/{auth,steps,daily}.ts`, `vercel.json`, `CRON_SECRET` in `.env.example`): blend, approve, lock, top-up of empty days (`generateUpcoming` gained `only`), rate-limit clean-up (`deleteOldRateLimits`); every result in the summary, 500 on any failure (D70). `maxDuration = 300`. Dev-only `?today=`.
  - **Fallback** (`runs/service.ts`): today's unlocked puzzle is settled on the first request (D71).
  - **Tests:** `blend.test.ts`, `lock.test.ts` (plan, idempotence, agreement with the admin rules, no regeneration, fallback scope), `cron/{auth,steps,daily}.test.ts`. Concurrency checked on the real database (four simultaneous settlements of a copied candidate on 2099-12-31: one approval and lock, snapshot unchanged on repeat, triggers refuse changes; rows deleted).
  - **Review run** (as the 12-15 night): Hardcore 12-16's top candidate (puzzle 345) approved and locked; 5 candidates per mode for 12-19 to 12-22; 12 pre-launch answers blended (≈ +0.5 % each); 328 rate-limit rows deleted; 60 s. A second run changed nothing.
  - **`smoke.spec.ts`:** the "GS 0" failure was the test's 5 s wait: after the reload the result needs two requests (≈ 2–3 s each from Chile), then the counter starts at 0 for 300 ms. That check now waits 60 s, like `home.spec.ts`.
  - **Checks:** lint, typecheck, 547 unit tests and build pass. `test:e2e:prod` 17 of 19 (both admin login tests timed out on Neon connections, `ETIMEDOUT` on 5432); `test:e2e` 3 of 9, every failure a 5 s wait after an answer that took 3–5 s over a slow link (play code untouched). Both to rerun on a calmer connection.
  - **Open:** `CRON_SECRET` in Vercel; until step 27 moves `launchDate`, your pre-launch runs count (tiny); Normal and Hardcore 12-19 are auto-approved on the 12-18 night unless approved in `/admin`.

### Step 25 — Tuning: simulated runs and boss requirements

- **Goal:** boss requirements that give roughly a 30–40% win rate (§4).
- **Touches:** `scripts/tuning/simulate.ts`, `src/config/game.ts`.
- **Work:** simulate thousands of runs over generated puzzles with simple player models (players who name popular games, players with mixed knowledge, players who time out), report the GS distribution and win rate per mode, and propose new requirement and threshold values. **You approve any change to the numbers.**
- **Run:** `npm run tuning:simulate -- --days 14 --runs 2000`
- **Automated tests:** simulator determinism for a fixed seed.
- **Done when:** you approve the tuned values in `config/game.ts`.
- **Built (2026-12-14):**
  - **Simulator** (`src/lib/tuning/{models,simulate,report}.ts`, `scripts/tuning/simulate.ts`, `npm run tuning:simulate`): plays the real rules over the generator's dry run (14 days × every candidate by default, frozen like the lock) or `--puzzles locked`; four player models and a 30/40/15/15 mix (D75); reports per mode and model the GS in 50-point bins, median, win rate, the requirement for 30/35/40 %, tier drops, and the spread per puzzle. Flags for other requirements, tier shares, GS, mix and seeds (several seeds give a side-by-side table); `--cache` reuses today's puzzles. Writes nothing to the database.
  - **Results** (seed 1; seed 2 within 1–2 points): at 150/250 "the players" won 48 % (Normal) and 0.5 % (Hardcore). The requirement for 35 % is about 200 and 45–50, and stays there with the top candidate only and with the locked days. Normal depends mostly on the mix (140–255); Hardcore stays at 35–55 under every variant, because players answer only about 2 rooms in 7.
  - **Approved:** Normal 200, Hardcore 50, from 2026-12-15 (D74); tier shares and GS unchanged.
  - **Dated requirements** (D73): `GAME_CONFIG.bossRequirements` replaces `modes.*.bossRequirement`; `bossOutcome(gs, mode, date)` everywhere, so finished runs keep their outcome. The share text takes the puzzle's date.
  - **Tests:** `simulate.test.ts` (determinism, lockRoom equivalence, oracles on a tiny puzzle, retry and timeouts, the models' order), `report.test.ts` (percentiles match the tuning panel, requirement for a target, bins, mix weighting), `scoring.test.ts` (dated schedule, the configured entries), share text by date, the boss fight for every loadout under every dated requirement.
  - **Checks:** lint, typecheck, 569 unit tests, build, `test:e2e` (9 of 9, step 24's timing failures gone) and `test:e2e:prod` (19 of 19) pass.
  - **Open:** making Hardcore rooms easier (a design question, D74); recheck the numbers on `/admin/tuning` after the first week or two of real players; the prior's tie-breaking question from step 4 was not taken up.

### Step 26 — Hardening: security, accessibility, performance, error states

- **Goal:** ready for real players.
- **Work:**
  - Security: check that no response before the result contains valid answers; rate limits on every write endpoint; input validation; security headers.
  - Accessibility: keyboard play, screen-reader labels, colour contrast with tier symbols, not only colours.
  - Performance: Lighthouse on mobile, image sizes for covers from the IGDB CDN.
  - Error and offline states; a "puzzle not available" page; i18n review of every string.
- **Run:** `npm run build; npm start`, plus Lighthouse in Chrome DevTools.
- **Automated tests:** E2E for keyboard-only play and an API-leak check; unit tests for validators.
- **Done when:** Lighthouse mobile performance and accessibility ≥ 90, and the leak check passes.
- **Built (2026-12-14):**
  - **Security:** validators for every API input (`src/lib/api/validate.ts`): UUIDs, mode, room 1–7 (digits only), game id, attempt and elapsed time bounded by their columns (they were 500s). `src/lib/api/http.ts`: JSON bodies only (415), at most 2 KB (413), malformed JSON 400, one `{ error: { code, message } }` shape, and a bare 500 (`internal`) with the details only in the server log. Answer replies are built from a whitelist (`answerView`). Rate limits on every endpoint (D77). Admin ids bounded and unexpected admin errors no longer show their message (a database error's carries its SQL).
  - **Headers** (D76): `src/proxy.ts` gives each page a nonce CSP; `next.config.ts` adds `nosniff`, `Referrer-Policy`, `X-Frame-Options: DENY`, `Permissions-Policy`, COOP, HSTS and a `default-src 'none'` policy for `/api/*`; no `X-Powered-By`.
  - **Leak check:** `security.prod.spec.ts` plays today's real puzzle (Normal in the browser, Hardcore through the API), collects every response, the page's HTML and its RSC payload, and finds none of the 25 most popular valid games of any room (as whole names), no secret key, and no category before its room starts; another player's run and result are 404. Its runs are deleted afterwards.
  - **Accessibility:** tier pips (L8) on every tier surface; one screen-reader announcer on the room screen (room and category, 10 s and 5 s left, the tier found, the boss result, connection problems); the autocomplete follows the combobox pattern (no button inside an option); "Ver resultado" takes the focus; "Copiado" and sent reports are announced; the home's adventurer tap is a pointer-only shortcut (the arrows name the look); fainter text brightened.
  - **Errors** (D79): `not-found`, `error`, `global-error` and `admin/error` in the game's look and both languages; "Puzzle no disponible" for a bad mode, a date that can't be played (`?date=` in production now says so), no puzzle that day, or a day that ends mid-run; load failures offer a retry. Offline mid-room (D78): a banner and retries until the request gets through, then the room carries on from the server's state.
  - **Performance:** the dev bar and the dev controls no longer reach production bundles; client code imports `format` and the locale helpers on their own (`src/i18n/format.ts`, `locale.ts`, `error-page.ts`), so the dictionaries aren't on every page; a tab icon (`src/app/icon.svg`, the closed chest; the missing favicon cost best practices). Covers stay `t_cover_small`. Home 205 KB of JS gzip, play page 225 KB (about 110 KB React and Next).
  - **Lighthouse** (mobile, median of 3, cold cache, local production build; before → after): home 84/96/96/100 → 96/100/100/100 (performance, accessibility, best practices, SEO); play page before "Comenzar" 93/100/96/100 → 100/100/100/100; finished result 97/100/96/100 → 100/100/100/100.
  - **Tests:** `validate.test.ts`, `http.test.ts`, `headers.test.ts`, `retry.test.ts`, `i18n.test.ts` (both dictionaries: same keys and placeholders), `answerView` in `views.test.ts`; E2E `keyboard.spec.ts` (a Normal run and the home with the keyboard only), `errors.spec.ts` (404, puzzle not available, error and global error pages in both languages, offline mid-room), `security.prod.spec.ts` (headers, CSP, error format, leak check), `dev-tools.prod.spec.ts` (`/design-lab/tiers`, `/dev/throw`, the layout-failure cookie).
  - **Checks:** lint, typecheck, 609 unit tests, build, `test:e2e` (19 of 19) and `test:e2e:prod` (29 of 29) pass.
  - **Open:** per-player limits rely on the anonymous id, which a script can change (no accounts); the in-memory limits are per server instance.

### Step 27 — Production launch: environment, cron, secrets, launch checklist

- **Goal:** Loot Drop live on Vercel with automation running.
- **Work and checklist:**
  - [x] Vercel production variables: `DATABASE_URL`, `CRON_SECRET`, `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET`, `NEXT_PUBLIC_SITE_URL` (all marked Sensitive except the public one)
  - [ ] `LAUNCH_DATE` set in `config/game.ts` (puzzle #1)
  - [ ] GitHub Action secrets added and one manual catalogue-sync run succeeds
  - [ ] `vercel.json` cron visible under Vercel → Settings → Cron Jobs; one manual run succeeds and locks tomorrow
  - [ ] 7 days of puzzles approved in `/admin` for both modes
  - [x] Design labs and `/dev/*` return 404 on the production URL; the date override is ignored
  - [ ] Full Normal and Hardcore runs played on a phone and a desktop, in both languages
  - [ ] Share text checked in WhatsApp and on X
  - [x] `npm run db:size`: whole database comfortably under 1 GB
  - [x] IGDB credit in the footer; asset credits present; no ads or payments
  - [x] README: setup, scripts, environment, operations (approving puzzles, handling reports, rerunning the sync)
- **Run:** `npm run build` locally, then push; checks run against the production URL.
- **Done when:** every checklist item is ticked and puzzle #1 is live.
- **Built (2026-12-14):**
  - **Launch date** (D80): Monday 2026-12-21, your call. Kept in a local commit and pushed on 12-20 before 21:00 UTC, so the site shows the old numbering until then and "#0" for the last hours of 12-20. Pre-launch runs and answers stay in the database and stop counting (nothing deleted). It moves the puzzle numbers (home sign, play page, share text, `/admin`) and the daily boss rotation; stats and streaks, the answer log and blend (rebuilt by the next nightly run), answer reports and `/admin/tuning` start at 12-21. D74's boss requirements (Normal 200, Hardcore 50, from 12-15) cover launch. `src/config/launch.test.ts` pins it.
  - **Environment** (D81): `src/lib/env/production.ts`; `next.config.ts` refuses a Vercel production build with a missing or short required variable (names and lengths only, the previous deployment stays live); `src/instrumentation.ts` logs the same at server start. `npm run env:secret -- NAME` writes a new secret to `.env` and the clipboard and prints only its length. Variables table in README → Environment.
  - **Nightly check** (D82): `/api/health` reports which modes are locked today and tomorrow (read-only); `.github/workflows/nightly-check.yml` (23:20 UTC, `scripts/ops/check-nightly.mjs`) fails when tomorrow isn't locked in both modes, so GitHub emails the owner. No secrets.
  - **Operations:** `npm run ops:status` (read-only: days to approve, runs, reports, catalogue, last syncs), `npm run cron:run` (the nightly job by hand, `CRON_SECRET` from `.env`).
  - **Live checks** (D83): `npm run test:e2e:live` (`e2e/site.live.spec.ts`, `playwright.live.config.ts`), read-only against the production URL: health and today's locks, headers and nonce CSP, home number and footer, labs and `/dev/*` 404, cron 401, admin login enabled, date override refused, OG image and tab icon, 404 and "puzzle not available" in both languages. It blocks any non-GET request and never runs the play page's script (which creates a run).
  - **Fixes:** `security.prod.spec.ts`'s page-load check created runs on today's real puzzle and never deleted them (most of 12-14's 30 leftover runs); it deletes them now. Tests with pre-launch dates moved after launch; the home lab keeps its own launch date (`SAMPLE_LAUNCH`).
  - **Credits and README:** `CREDITS.md` (non-commercial note, IGDB terms, art drawn in code, Jersey 10 under SIL OFL and the other fonts); README gained Setup, Environment, Testing, Deployment, Operations (approving, reports, sync, the job by hand, tuning, a day with no puzzle, the nightly-check email, storage) and Credits.
  - **Production state (2026-12-14):** the cron runs (Hardcore 12-12 locked at 22:26 UTC; 401 without the secret); the admin login was disabled until `ADMIN_PASSWORD` was set; catalogue 37,911 games (25,855 complete), last syncs 12-05 and 12-07 succeeded. `db:size`: whole database 270 MB of 1,024 (26 %), `loot_drop` 85 MB; puzzles add about 0.2 MB a day (unchosen candidates are kept), runs about 2 KB each.
  - **Checks:** lint, typecheck, 622 unit tests (with the launch date), build and `test:e2e:prod` (29 of 29) pass; `test:e2e` 16 of 19 on the full run: the home stats test used pre-launch dates (fixed), `reveal` and `smoke` missed their room-change limits (3,409 ms of 3,300, 2,967 of 2,800) with the play code untouched and passed alone. `test:e2e:live` against the old deployment: 20 of 24, the four failures needing this step's deploy and the admin variables.
  - **Open:** one manual nightly run (`npm run cron:run`) and the cron listed in Vercel; one manual catalogue sync from the owner account; approving 12-21 to 12-27 in both modes; the phone and desktop play-test in both languages; the share text in WhatsApp and on X; pushing the launch commit on 12-20.

### Step 28 — Character picker: choose your adventurer

- **Goal:** players choose who goes into the dungeon: the regular adventurer or one of the 9 new looks in `docs/adventurers/` (Pícara, Enano, Aventurera, Autómata, Monje, Escudera, Explorador, Corsaria, Juglar).
- **Already in place (2026-12-10):**
  - The art: every look has the regular adventurer's frame sizes, offsets, hand pixels and slot letters, so gear, anchors and layout are shared (`docs/ADVENTURER_LOOKS_BRIEF.md`, `docs/adventurers/README.md`, checked by `scripts/adventurer-art/validate.ts`).
  - The lab: `/design-lab/adventurers` shows every look in any loadout.
  - The plumbing: `src/components/scene/looks.ts` (`Look`, `REGULAR_LOOK`, `EXTRA_LOOKS`, `lookPalette`) and `look-data.ts` (the art, loaded on demand). `AdventurerSprite` and `Fighter` take a `look` prop.
  - A dev option: "Character" in the dev bar and on the room screen (`src/lib/dev/dev-look.ts`, `npm run dev` only, kept for the tab's session). The room scene, the boss fight and the result screen's doll draw it. Players still always get the regular adventurer.
- **Touches:** a picker (on the home screen or before a run, as step 20's design allows), `src/lib/character/*` (the saved choice), `src/i18n` (names and descriptions), `looks.ts` / `look-data.ts`, the call sites that read `useDevLook` today.
- **Work:**
  - The home already has the arrows and tap-to-change (step 21); this step keeps the choice and takes it into the runs.
  - Decide where the picker lives and how it looks. If the home design doesn't settle it, make a short lab first (a row of portraits, a carousel, or a "change" button on the paper doll) and **STOP** for a choice.
  - Save the choice on the device (localStorage, next to the anonymous player id). There are no accounts, so no server change, unless the choice should appear in the share text or the stats.
  - Replace `useDevLook` with a `useCharacter` hook that reads the saved choice. Keep the dev option as an override.
  - Names and one-line descriptions in both languages. The picker is keyboard- and screen-reader-friendly, and each portrait has an accessible name.
  - Decide whether the art stays in `docs/adventurers/*.json` (imported, as now) or moves to `src/`. Either way `look-data.ts` stays an on-demand chunk, or the picker preloads only the chosen look.
  - Optional: the chosen look in the Open Graph image (step 21).
- **Run:** `npm run dev`; choose each look, play a run, check the rooms, the boss fight and the result screen; reload and check the choice is kept.
- **Automated tests:** `looks.test.ts` (already there: frames, hands, slot letters, colours for every look); the saved choice survives a reload and falls back to the regular adventurer when the value is unknown; E2E: pick a look, start a run, and the room draws it (a `data-look` attribute on the scene).
- **Done when:** a player can choose any of the 10 adventurers on a phone and on a desktop, in both languages, and the choice sticks between visits.
- **Built (2026-12-15):**
  - **Picker** (L9, B from `/design-lab/picker`): the home keeps L7's ◀ ▶ arrows and the tap on the adventurer, and a name plate shows over its head for 2.5 s after each change. A header button (the chosen look's head; "Personaje" beside it on desktop; 40 px drawn, a 44 px target) opens a sheet with all ten: portrait, name and line, 2 columns on phones and 5 on desktop, the chosen one framed in gold. The sheet is a modal `<dialog>` with a radio group (the arrow keys move and choose, Home and End, Tab between the choice and "Listo"); each portrait's accessible name is its name and line; the choice is announced. A first visit is the regular adventurer and nothing opens by itself. `src/components/home/character-picker.tsx`; `HomeScreen` takes `lookId`, `look` and `onLook`.
  - **Names** (your call: English names in English): Aventurero/Adventurer, Pícara/Rogue, Enano/Dwarf, Aventurera/Heroine, Autómata/Automaton, Monje/Monk, Escudera/Squire, Explorador/Ranger, Corsaria/Corsair, Juglar/Bard, each with a one-line description (`character` in both dictionaries).
  - **The saved choice** (D85): `loot-drop:look` in localStorage, read through `src/lib/character/` (`looks.ts` holds the ids, `saved.ts`, `useCharacter`); an unknown or broken value is the regular adventurer.
  - **The run's character** (D84): `runs.look` (migration `0009_run_look`, `varchar(32)`, default `adventurer`, no constraint; the 68 existing runs read `adventurer`). The play page sends the saved choice when it creates the run; until room 1 starts a new choice replaces it ("Comenzar" sends it again if another tab changed it), then it's fixed. The run view, the result, the run cache and the stats history carry it; the rooms, the boss fight and the result's doll draw it through `RunCharacter` (`data-look` on each). An unknown id is a 400; a missing one is the regular adventurer, so pages loaded before the deploy keep working. Not in the share text or the Open Graph image (your call).
  - **Dev option:** "Personaje" in the dev bar covers all ten and changes only the drawing (`npm run dev` only); choosing on the home clears it. `useDevLook` is gone.
  - **Loading** (D86): the art stays in `docs/adventurers/*.json` (`validate.ts` and the labs read it there), one on-demand chunk per look (about 1.4 KB gzip, `look-loaders.ts`); the sheet loads all of them when it opens. A run shows nothing until its character's art is in; the home's adventurer fades in (150 ms, none with reduced motion) once its art is there, so the regular one never flashes. JS gzip (root and page entry files, same method before and after): home 165.7 → 167.9 KB, play page 185.7 → 186.6 KB.
  - **Adding a character later:** its JSON in `docs/adventurers/`, its id in `LOOK_IDS`, a loader, the art's name and a name and line in both dictionaries; the types make each missing entry a compile error, and no migration is needed.
  - **Tests:** `saved.test.ts`, `look-loaders.test.ts`, look cases in `validate.test.ts`, `views.test.ts`, `result.test.ts` and `storage.test.ts`; E2E `character.spec.ts` (first visit, keyboard-only roster, kept across a reload, malformed values, the dev override, both languages on a phone; a Normal run: an unstarted run takes a new choice, room 1 fixes it, a change in another tab doesn't reach the run, and every room, the boss fight, the result, the API, the run cache and the history keep it) and `character.prod.spec.ts` (the picker on a production build, the dev override ignored, no play page opened).
  - **Checks:** lint, typecheck, 633 unit tests and build pass; `validate.ts` 10 of 10. `test:e2e`: the first full run 22 of 23 (the new run test ran out a 15 s Hardcore room on the busy server; moved to Normal and a second tab, then it passed alone), the second full run passed its first 20 before the system stopped it for low memory (`reveal` on a phone and `smoke` not reached). `test:e2e:prod` not run (low memory).
  - **After review (2026-12-15):** the name plate is a parchment scroll (L10, from `/design-lab/name-plate`: plank, ribbon, scroll and the first flat box): drawn on the scene's grid with the name at the sign's size, it unrolls from the middle a scene pixel at a time (340 ms), stays 2.5 s, then fades while it rises two pixels; a change while it shows swaps the name and restarts the 2.5 s without unrolling again; reduced motion fades. `src/components/home/name-plate.tsx`. The mode cards gained a short line under the name (D87): "30 s · un reintento", "15 s · sin reintentos" (the seconds from the game's settings); at 375 × 553 the button still ends at 495 px. Checks: lint, typecheck, 633 unit tests, the home and picker E2E (5 of 5).
  - **Fix after the deploy (2026-12-15):** the live check found the roster sheet didn't scroll on phones (911 px of content in a 529 px box at 375 × 553), so the last row (Corsaria, Juglar) couldn't be tapped; keyboard choosing worked, which is why the tests missed it. The sheet now scrolls inside the screen, its title and "Listo" stay pinned on top, and the phone test taps the last character. `test:e2e:live` 24 of 24 after the deploy, and the picker checked live on a phone (no play page opened).
  - **Open:** `test:e2e:prod` and a full `test:e2e` once memory allows.

### Step 29 — 🎨 A confirmation between rooms (lab, then build)

- **Goal:** after a room resolves the game waits until the player says "next", and only then starts the next room and its timer, so the loot can be looked at and a breath taken (D37 had rooms flow on their own, the next timer starting about 2.5 s after the answer).
- **Your answers (2026-12-15):** after rooms 1–6 in both modes, the boss fight still flows on its own (D43); the game waits as long as the player likes; the adventurer waits by the open chest; Enter confirms and a phone keyboard stays open.
- **Lab** (`/design-lab/room-advance`, L11): three designs on the game's own room screen, which plays against a pretend server in the browser (no database): A, the way on in the input's place; B, the door glows open under a parchment scroll and can be tapped; C, a summary card. Your choice: A with B's glowing door, tappable, no sign. The lab now shows the chosen design on three phones and a desktop, with `?live=1&lang=en&reduced=1`.
- **Built:**
  - **The flow** (D88): `outcomePlan` (walk to the chest, the lid, the hold or the miss: D41's timings unchanged) then the wait; `onConfirm` plays `advancePlan` (out through the door, the fade, in), then `api.startRoom`, the timer and the active input. The sequence gained `waiting` and `advancing` (`sequence.ts`); `resolvePlan` and `maxRoomToRoomMs` are gone.
  - **The wait:** the adventurer stands up by the open chest, the label stays, the item flies to its slot as before; the door opens and glows (`DoorGlow` in `room-scene.tsx`) and is a tap target; "Entrar a la sala N →" lies over the read-only input (which keeps the focus; the button and the door don't take it), the timer shows the next room's full time dimmed. Enter goes on from anywhere on the screen (a held key doesn't). The button can't be pressed twice; going on offline plays the walk, then shows D78's banner and retries the start; a day that ends while waiting shows "Este puzzle ya terminó".
  - **Reload while waiting:** the play page goes straight back to the wait (`waitingAfter` in `src/lib/runs/between-rooms.ts`): the room just played, its chest as the reveal left it, the label, the focus on the button. The lobby is only "Comenzar" now.
  - **Accessibility:** the button's name is "Entrar a la sala 3" / "Enter room 3"; the outcome and "Pulsa Enter para entrar a la sala 3." are one announcement; targets at least 44 px; reduced motion fades (0.3 s after the tap).
  - **Timings:** reply → the way on: `maxOutcomeMs` 1.6 s + the tier's extra hold (`outcomeLimitMs`; the plan 1.5 s, a miss 1.3 s); tap → next room asked for: `maxAdvanceMs` 1.1 s (`advanceLimitMs`; the plan 1.0 s). Measured on the room screen as `data-wait-ms` and `data-transition-ms`.
  - **Also:** the item's flight to its slot is drawn inside the room screen (relative to it), so the lab's frames show it; the chest lab keeps D37's 2.5 s as its own budget.
  - **A bug found on the way:** after a reload inside an open room, answering it made the room screen start the next room by itself (the screen decided on every render whether it had come back into an open room, and once that room was answered it took itself for a fresh entrance), while still showing the room just played. It is in the live game too (from reading the code, not run): there the entrance most likely cuts that room's chest sequence short and starts the next room about a second early, asking the server twice. With the wait it started the next room's timer with nobody there. The screen now decides once, when it mounts; `room-screen.spec.ts` answers after a reload and checks nothing starts before the tap (it fails on the old line).
- **Tests:** `transition.test.ts`, `sequence.test.ts` (the wait, going on, a second tap, room 7), `between-rooms.test.ts`; E2E helper `nextRoom(page, from, { via, tier })` (click, tap, Enter, the door) used by `smoke`, `reveal`, `keyboard`, `room-screen`, `boss`, `character` and `security.prod`; new `room-advance.spec.ts`: a Hardcore wait longer than the room's timer (the next room still gets its whole 15 s, started on the tap), Enter, a tap on the button and a tap on the door on a 375 × 553 phone with the focus kept in the input, English on desktop with a reload while waiting and going on offline, and a day that ends while waiting.
- **Checks:** lint, typecheck and 640 unit tests pass. `test:e2e`: 26 of 27 on the full run; the one failure (`character`) was the reload bug above, and after the fix `character` and `room-screen` pass (5 of 5). `room-advance` passed 4 of 4 in the full run. `test:e2e:prod`: the build passed, then the system stopped the run for low memory after 3 of 33. JS gzip (root and page entry files, same method before and after): home 162.0 → 162.2 KB, play page 178.0 → 180.1 KB.
- **Open:** `test:e2e:prod` and a full `test:e2e` after the fix, once memory allows; the banner under the outcome label while waiting with the keyboard open (it was there for 1.5 s before, it now stays), and whether the next room's banner should unroll.

### Step 30 — Gear Score becomes Aura

- **Goal:** the loot adds up to Aura instead of Gear Score (GS); only the name changes (D89).
- **Your answers (2026-12-16):** my recommendations: what players read and hear, the admin and the simulator, and the docs; not the code's names, the API, the database or the browser's saved data; "Aura" capitalised, in GS's position, "N de Aura" inside Spanish sentences; the HUD heading stays "Puntaje"; the labs keep "GS". After the build: the phone's boss-room counter drops the unit ("Jefe · pide 150"), option A of three.
- **Built:**
  - **The dictionaries:** every string with GS (home tab, HUD, boss room, result meter and margins, stats, screen-reader announcements), and new keys for the labels that were written into components: `run.aura`, `run.auraAmount`, `run.itemAura`, `run.bossScore`, `a11y.meter`. `room-screen.tsx` (reveal label, boss label, HUD totals), `character-sheet.tsx` (each slot) and `result-parts.tsx` (the meter's aria-label) read them.
  - **The share text:** "Aura 205 · Jefe derrotado ⚔️" (`share-text.ts`), still 4 lines.
  - **Admin and simulator:** the tuning page ("boss needs 200 Aura today", "Median Aura", the histogram) and `tuning:simulate`'s report.
  - **Docs:** the spec says Aura throughout, with a line in §4 that it was Gear Score until this step; the README describes the game with Aura and keeps the config and file names (`gearScore`, `gs.ts`).
  - **Untouched:** every number, `GAME_CONFIG`, the scoring code, the API, the schema (no migration), the run cache and the stats history, the labs' captions, `DECISIONS.md`'s and this plan's earlier "GS".
- **Fit** (375 × 553, both languages, keyboard open and closed): the HUD total ("145 Aura"), the reveal and boss labels, the result meter on one line with "El jefe pide 150 de Aura", the margins, the sheet's slots, the stats modal, the desktop panel and dialogue box fit; the home's mode cards wrap at the same place as before. The boss-room counter didn't ("Jefe · pide 150 de Aura" is 179 px in 145 px), hence D89's shorter counter. Room counters with long slot names ("Room 2/7 · Off-hand") already wrapped on the smallest phones before this step; left as they are. The Open Graph image shows no score.
- **Tests:** `i18n.test.ts` (no "GS" or "Gear Score" in either dictionary, every amount names Aura, the agreed phrasings), `share-text.test.ts` (Aura in both languages, wins and losses, 4 lines), `report.test.ts`, the result lab's sample test, `home.spec.ts` and `keyboard.spec.ts` (the home tab, the announcement, the copied share text).
- **Checks:** lint, typecheck, 644 unit tests and build pass; `test:e2e` 27 of 27; `test:e2e:prod` 33 of 33 (the first complete run since step 27). The boss-room counter's change came after the e2e runs: lint, typecheck and unit tests rerun and pass; no browser test reads that line. Screenshots before and after, both languages: `docs/screenshots/step30/` (not committed).
