# Loot Drop

Daily video game trivia: an adventurer walks through 7 dungeon rooms, names a game that fits each room's category, and the rarer the answer, the rarer the loot. Reach the boss's Gear Score requirement to win.

- Design: [`docs/LOOT_DROP_SPEC.md`](docs/LOOT_DROP_SPEC.md)
- Implementation plan and progress: [`PLAN.md`](PLAN.md)
- Decisions: [`DECISIONS.md`](DECISIONS.md)

## Setup

Requires Node.js 24 and npm.

```bash
npm install
cp .env.example .env   # fill in the values (see the file)
npm run dev            # http://localhost:3000
```

## Scripts

| Script | |
| --- | --- |
| `npm run dev` / `build` / `start` | Next.js |
| `npm run lint` / `typecheck` / `test` | Checks (`test` runs `node:test` via tsx, `*.test.ts` and `*.test.tsx`) |
| `npm run test:e2e:prod` | Builds, runs `next start` on port 3200 and checks that the design labs, `/dev/*` pages, the dev reset and the date override don't exist in production |
| `npm run test:e2e` | Playwright on 2000-01-01: one full Normal run on desktop with the room-to-room timing check (`smoke.spec.ts`), and two Hardcore rooms on a phone with reduced motion (`room-screen.spec.ts`) (reuses `npm run dev` on port 3000 or starts it; `E2E_PORT` to change; first time `npx playwright install chromium`) |
| `npm run db:generate` / `db:migrate` / `db:studio` | Drizzle migrations for the `loot_drop` schema |
| `npm run db:check` | Read-only check: `loot_drop` schema and journal exist, game-grid's journal untouched, `pg_trgm` usable |
| `npm run db:size` | Read-only storage report: each `loot_drop` table, the schema total against the size guard, the whole database against Neon's 1 GB |
| `npm run catalogue:sync` | Build or refresh Loot Drop's IGDB catalogue (see below) |
| `npm run popularity:prior` | Compute every game's popularity prior into `game_popularity` (`--dry-run` to preview) |
| `npm run rarity:report -- --platform n64 --mode normal` | Tier distribution of one platform's games, with examples per tier |
| `npm run seed:sample [-- --date YYYY-MM-DD] [--mode normal] [--force] [--sampled] [--rooms key,key]` | A locked sample puzzle for a day (today by default) in both modes; refuses to replace a played day without `--force` (which also deletes that day's runs). It tries the spec's example categories first; `--sampled` skips them, so each date gets its own categories; `--rooms` puts chosen category keys first (the rest sampled) |
| `npm run categories:list [-- --mode hardcore] [--out FILE] [--force]` | Every valid category of a mode as an editable checklist (default `docs/categories/normal.md`; refuses to overwrite without `--force`), and how many the curation (`src/config/category-curation.ts`, D39) leaves out |
| `npm run categories:preview -- --mode hardcore --sample 30` | Valid categories per mode and template, the spec's examples, and a sample with names, pool sizes, tiers and top/bottom games (`--kind franchise`, `--seed 7`, `--summary`) |

## Database

Loot Drop shares game-grid's Neon database but only uses the **`loot_drop`** schema, with its own migration journal (`loot_drop.__drizzle_migrations`). `drizzle.config.ts` limits drizzle-kit to that schema, so game-grid's `public` tables are never read, changed or migrated. `GET /api/health` reports whether the database is reachable and how many Loot Drop migrations are applied.

## Catalogue

Loot Drop keeps its own copy of IGDB in `loot_drop` (decisions D3–D6, D21):

- **Complete tier:** every official release on consoles and handhelds up to the Wii / PS3 / Xbox 360 generation, within each platform's commercial years (`src/lib/catalogue/platform-eras.ts`).
- **Light tier:** any other game with 3+ IGDB ratings (`GAME_CONFIG.catalogue.minRatingCount`).
- Ports and expanded editions fold into their original (names become aliases, platforms are marked "via version", ratings and "Played" popularity are added up). Remakes and remasters stay separate games.
- Each game–platform link carries the first official release date on that platform and a region bitmask (Japan, North America, Europe, Worldwide…), from the game and its folded versions together (D22).
- Collections (IGDB series) with at least two catalogue games, and ESRB / PEGI / CERO age ratings, one per board (D23, D24).

```bash
npm run catalogue:sync -- --limit 500 --dry-run          # sample, report only
npm run catalogue:sync -- --limit 500 --include 427,880  # sample plus specific IGDB ids
npm run catalogue:sync                                   # full sync (writes only what changed)
```

Every run scans IGDB in full and writes only changed rows, so reruns write almost nothing. Before writing, a **size guard** projects the `loot_drop` schema's size and aborts the run if it would pass `GAME_CONFIG.catalogue.maxSchemaMb` (250 MB; Neon's free plan has 1 GB for the whole database, game-grid included). `npm run db:size` shows the current numbers. Under `npm run dev`, `/dev/catalogue` shows totals, a library check (N64, Saturn, PlayStation), storage use, games per platform and a game's facets, release dates per platform and region, collections, age ratings, aliases and folded versions.

## Game rules

Every tunable number is in [`src/config/game.ts`](src/config/game.ts): timers, attempts, tier shares, Gear Score, boss requirements, autocomplete minimums, pool sizes, popularity weights. The rules are pure, unit-tested functions:

- `src/lib/popularity/prior.ts`: the popularity prior (D7), `0.6 · norm(log(1 + Played · 1e6)) + 0.4 · norm(log(1 + ratings))`, min–max normalised over the catalogue.
- `src/lib/rarity/tiers.ts`: tiers by share of a category's popularity (spec §5.3, D25), with cutoffs stored as popularity thresholds (D13).
- `src/lib/scoring/`: Gear Score and the boss check; `src/lib/runs/rules.ts`: attempts and the room deadline (start + timer + grace).
- `src/lib/items/names.ts`: item names in both languages ("Botas Legendarias de Okami" / "Legendary Boots of Okami"); `src/lib/share/share-text.ts`: the share text.

## Categories

`src/lib/categories/` turns the catalogue into categories (PLAN.md step 6), in memory: `loadSnapshot` reads the catalogue (about 4 s), and `buildCategories` builds every facet value with 15+ games as a set of games, combines them by template and keeps those that pass the pool rules (about 8 s).

- `catalogue-seed.ts`: curated data: platform names and merges (NES + Famicom), platform groups (handhelds, 16-bit…), company groups (Nintendo = Nintendo + EAD, EPD…), keyword and engine groups, platform launch dates, and the phrases of genres, themes, modes, perspectives and keywords in both languages. Single companies, franchises, collections, engines and other platforms come from the catalogue under their IGDB names.
- `membership.ts`: which data counts per facet (`VERSION_SCOPE`): platforms count folded versions and only dated links (D26); the developer is the game's own; the release year is the game's own first release.
- `names.ts`: names from phrase parts (head, modifiers, qualifiers), with Spanish gender agreement: "RPG japoneses lanzados en Sega Saturn" / "JRPGs released on the Sega Saturn".
- `templates.ts` and `rules.ts`: the templates per mode (D27) and the pool rules (Normal 40–400 floor-eligible games with 10+ in the top quartile; Hardcore 15–150 games). A combination must be cut by every part, and categories with exactly the same games are kept once.
- Dev page: `/dev/categories` (filter by mode, facet and name, switch language, open a category to see its games and tiers).

## Puzzles

`src/lib/puzzles/` (PLAN.md step 7). A puzzle is one day and mode: `candidate` (generated, step 22), `approved` (chosen; its rooms are **frozen**: category, names in both languages, every valid game id) and `locked` (each room's popularity snapshot and tier cutoffs stored, D13). A day has at most one approved or locked puzzle per mode. A database trigger refuses any change to a locked puzzle except room names.

- `day.ts`: the puzzle day at an instant (reset at `GAME_CONFIG.day.resetHourUtc`) and the puzzle number (launch day is #1).
- `freeze.ts` / `lock.ts`: rooms keep the order they're given (D51: no difficulty arc); each stores its ease (the sum of its valid games' popularity); cutoffs from `assignTiers`.
- `sample.ts`: the sample puzzle's rooms: the spec's examples when valid on the date, then sampled categories. A run never repeats a template, a facet value or a name, and two rooms share at most half of the smaller one's games.
- Valid sets hold the games released by the puzzle's date (D17), so 2000-01-01 (the E2E date) is built from the 1999 catalogue.
- `generator.ts`, `upcoming.ts`, `generate-upcoming.ts` (PLAN.md step 22): candidate puzzles for upcoming days, 5 per day and mode, seeded by date (a rerun gives the same candidates and replaces the old ones), ranked by a quality score. Each run keeps the run rules above (a franchise and a collection of one series, or the listed Mario values, count as one subject), the variety limits per facet group and kind, and a cooldown against the neighbouring days' puzzles (the chosen one, else an earlier day's top candidate): the same category within 10 days in Normal (60 in Hardcore), the same facet value or a heavily overlapping category within 3, no title-word room (Normal) or critic-score room (Hardcore) two days running. Approved and locked puzzles and anything with runs are never touched. Every number is in `GAME_CONFIG.generator`.
  ```
  npm run puzzles:generate -- --days 7 --dry-run   # print the candidates, write nothing
  npm run puzzles:generate -- --days 7             # from tomorrow
  npm run puzzles:generate -- --from 2026-12-20 --days 3 --mode hardcore
  ```
- Dev page: `/dev/puzzle?date=YYYY-MM-DD` (the chosen puzzle next to the candidates, best first).

## Admin

`/admin` (PLAN.md step 23), in development and in production. Log in with `ADMIN_PASSWORD`; the session is a signed, httpOnly cookie for `/admin` only, valid 12 hours (`ADMIN_SESSION_SECRET`). Login attempts are limited per IP and overall (`GAME_CONFIG.rateLimits.adminLogin*`). Without both variables (or with values that are too short) the page stays disabled. Code in `src/lib/admin/` (`auth.ts`, `session.ts`, `rules.ts`, `reroll.ts`, `tuning.ts`, `service.ts`), pages in `src/app/admin/`, server actions in `src/app/admin/actions.ts`.

- **Puzzles:** today and the next 7 days, per mode: the chosen puzzle and the candidates, best first (score parts, rooms, pool sizes, best-known games, cooldown clashes with nearby chosen puzzles).
  - **Approve** a candidate. Approval is a status change; the nightly cron locks it (step 24). It replaces the day's approved puzzle, if there is one, and a day with a locked puzzle can't take another one.
  - **Back to candidates** for an approved puzzle that isn't locked yet.
  - **Discard sample:** deletes a locked sample puzzle nobody played, for a day after today, so a candidate can take its place.
  - Whenever a day's effective puzzle changes (the chosen one, else its top candidate), the candidates of the later days, up to 7 days ahead, are regenerated. Those days were drawn against it (the cooldown).
  - **Reroll** one room of a candidate or an approved puzzle: 3 options at a time that keep the pool rules, the run rules, the variety limits and the cooldown, each with the score the puzzle would get. A rerolled generator puzzle becomes source `admin`, so reruns of the generator keep it.
  - **Rename** a room in both languages (3–80 characters, no repeated name within the puzzle), locked puzzles too.
  - Nothing before today is changed, and 2000-01-01 (the E2E date) never is.
- **Reports:** pending answer reports, one entry per game and room. Approving adds the game to `accepted_answers`; from the next answer on (runs in progress included) it is valid, at the tier the room's stored cutoffs give its popularity. Finished runs keep their result. Unreleased games (D17) and reports from before launch can't be approved.
- **Tuning:** per mode and day, runs started and finished, win rate, median GS, the GS distribution against the boss requirement, and each room's answer rate.

### Weekly sync (GitHub Actions)

`.github/workflows/catalogue-sync.yml` runs every Monday at 08:00 UTC (two hours after game-grid's sync) and on demand: it applies pending migrations (`npm run db:migrate`), runs `npm run catalogue:sync` and `npm run popularity:prior`, then prints `npm run db:size`. It needs three repository secrets, the same values as in your local `.env`:

1. On GitHub, open the repository → **Settings** → **Secrets and variables** → **Actions**.
2. Under **Repository secrets**, click **New repository secret** and add, one at a time (name exactly as written, value without quotes):
   - `DATABASE_URL_UNPOOLED`: the direct Neon connection string (host without `-pooler`)
   - `IGDB_CLIENT_ID`
   - `IGDB_CLIENT_SECRET`
3. To test: **Actions** → **Catalogue sync** → **Run workflow** (branch `main`). A run with no IGDB changes writes almost nothing.

The workflow sets `DATABASE_URL` from `DATABASE_URL_UNPOOLED`, as game-grid's does.

## Playing (plain game)

PLAN.md step 9: the whole game with plain components, before any art. `/` shows the puzzle number, the countdown, both modes (with today's result or "continue") and the stats; `/play/normal` and `/play/hardcore` run the day's puzzle. A room's category and timer appear when you enter it; the timer runs on the server's clock (D14). After room 7, the result: GS, the boss outcome, each item and the share text.

- Languages (D11): `src/i18n/{es-CL,en}.ts` (plain strings with `{placeholders}`, typed to the same keys), kept in the `loot-drop-locale` cookie; es-CL by default, `<html lang>` follows it. Category and item names come from the server in both languages.
- Browser storage (`src/lib/plays/storage.ts`): the anonymous player id, each day's run (so the home page shows it instantly) and each mode's history; the server stays the source of truth and a reload resumes the run, timer included.
- Stats (`src/lib/stats/stats.ts`, spec §9): played, wins, win %, current and best streak (consecutive days won, D35), best GS, items per tier and empty slots. Dates before launch don't count.
- Dev bar (only under `npm run dev`): play another day (`?date=`) and reset that day's run.

## Game API

The server side of a run (PLAN.md step 8): `src/lib/runs/` (`rules.ts` pure rules, `service.ts` database, `views.ts` the only shapes sent to the browser), `src/lib/search/`, `src/lib/rate-limit/`, `src/app/api/`. A room's valid games, popularity snapshot and cutoffs never leave the server. Only **locked** puzzles can be played. Errors answer `{ error: { code, message } }`.

| Route | |
| --- | --- |
| `GET /api/puzzle?mode=` | Puzzle number, timer, attempts and each room's slot; no category names (D36): each room's name comes with the run view once that room starts |
| `POST /api/runs` `{ mode, playerId }` | Creates or resumes the player's run of today's puzzle (one per player, mode and day) |
| `GET /api/runs/:runId?playerId=` | The run's state; rooms whose deadline passed while the tab was closed become empty |
| `POST /api/runs/:runId/rooms/:room/start` `{ playerId }` | Records the server start of the room's input (D14); again on an open room keeps the first start |
| `POST /api/answer` `{ runId, playerId, room, gameId, attempt, elapsedMs? }` | `{ valid: true, tier, gs, itemName, gameName, run }` or `{ valid: false, retryAllowed, timedOut, run }` |
| `POST /api/runs/:runId/rooms/:room/timeout` `{ playerId }` | Empty slot (timer ran out) |
| `GET /api/search?q=&mode=` | Up to 8 `{ id, name, badge?, year?, coverUrl? }` (D10, D19), CDN-cached per `(q, mode)` |
| `POST /api/dev/reset-run` `{ playerId, mode, date? }` | Dev only: deletes the player's run so the day can be played again |

The server enforces room order, attempts per mode, the deadline (start + timer + `latencyGraceMs`), and one run per player, mode and day (D32, D33). A game may open more than one room of a run (D33). Under `npm run dev`, `?date=YYYY-MM-DD` (or `date` in the body) plays any day's puzzle; deployed builds only serve today's. Rate limits (`GAME_CONFIG.rateLimits`, D34): search in memory per server instance, the write endpoints in `loot_drop.rate_limits`.

Playing from PowerShell (needs a locked puzzle for today: `npm run seed:sample`):

```powershell
$base = "http://localhost:3000"; $me = [guid]::NewGuid().ToString()
Invoke-RestMethod "$base/api/puzzle?mode=normal" | ConvertTo-Json -Depth 5
$hit = (Invoke-RestMethod "$base/api/search?q=resident%20evil%204&mode=normal").results[0]; $hit
$run = Invoke-RestMethod "$base/api/runs" -Method Post -ContentType application/json -Body (@{ mode = "normal"; playerId = $me } | ConvertTo-Json)
Invoke-RestMethod "$base/api/runs/$($run.runId)/rooms/1/start" -Method Post -ContentType application/json -Body (@{ playerId = $me } | ConvertTo-Json)
Invoke-RestMethod "$base/api/answer" -Method Post -ContentType application/json -Body (@{ runId = $run.runId; playerId = $me; room = 1; gameId = $hit.id; attempt = 1 } | ConvertTo-Json) | ConvertTo-Json -Depth 6
```

## Pixel-art kit

`src/components/scene/` (PLAN.md step 11, DECISIONS L1): every sprite is a grid of palette letters drawn as crisp SVG rects (`sprite.tsx`), so nothing is an image file and everything scales by whole pixels. Each asset has a standalone component (with an accessible label) and a `…Sprite` group for composing a scene of 112 × 70 sprite pixels (`SCENE`, floor at `FLOOR_Y`):

- `adventurer.tsx` (idle, two-frame walk, open-chest pose; faces either way), `chest.tsx` (closed, open with the tier's light), `item-icon.tsx` (the 7 slots × 5 tiers, plus the empty slot; Epic and Legendary get a bright gem, Legendary twinkles), `room-background.tsx` (bricks, floor, torches, an optional tier-coloured light), `door.tsx` (closed, open), `banner.tsx` (category in Press Start 2P, one line or two balanced lines), `boss-placeholder.tsx`.
- Motion classes (`scene-bob`, `scene-frame-a/b`, `scene-flicker`, `scene-twinkle`, `scene-float`, `scene-spin`) live in `globals.css` and stop under reduced motion.
- Gallery: `/design-lab/art-style?kit=1`. The plain game uses the item icons in the inventory, the loot panel and the result. Credits in `CREDITS.md`.

## Room screen

`src/components/game/room-screen.tsx` (PLAN.md step 13, DECISIONS L2 and D37): layout A on phones, C on desktop, fixed to the visible area above the keyboard (`src/lib/viewport/use-viewport-box.tsx`). Rooms flow into each other: walk to the chest, open it or watch it rattle, walk out, walk into the next room; the server starts a room's timer when its input becomes active. Timings are in `GAME_CONFIG.transitions` (at most 2.5 s between rooms, not counting the server's replies); with reduced motion, rooms change with fades.

## Design labs

Every visual step starts with a dev-only lab (spec §10.2) under `/design-lab` (`src/app/design-lab/layout.tsx` returns 404 outside `npm run dev`). Components live in `src/components/design-lab/<lab>/`.

- `/design-lab/art-style` (step 10): four original styles on the same room (pixel art drawn in code, flat vector SVG, CSS-only shapes, a hand-drawn ink look), with toggles for walking, the chest, the tier glow, the item tier, long banners and phone width. Lab fonts are Google Fonts under the SIL Open Font License, credited on the page.
- `/design-lab/room-layout` (step 12): four room layouts on phone (with and without a simulated keyboard, three sizes) and desktop. `?live=<stacked|overlay|split|card>` opens one full screen on the real device; to try it on your phone, start the dev server on your LAN address (`npx next dev -H 192.168.x.y`, from `ipconfig`) and open `http://192.168.x.y:3000/design-lab/room-layout?live=stacked`.

## Deployment

Every push to `main` deploys to production on Vercel. Environment variables are documented in `.env.example`.

Game data comes from [IGDB](https://www.igdb.com).
