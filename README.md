# Loot Drop

Daily video game trivia: an adventurer walks through 7 dungeon rooms, names a game that fits each room's category, and the rarer the answer, the rarer the loot. Reach the boss's Aura requirement to win (Aura was called Gear Score, GS, until step 30; the code still says `gs`).

- Design: [`docs/LOOT_DROP_SPEC.md`](docs/LOOT_DROP_SPEC.md)
- Implementation plan and progress: [`PLAN.md`](PLAN.md)
- Decisions: [`DECISIONS.md`](DECISIONS.md)

## Setup

Requires Node.js 24 and npm.

```bash
npm install
cp .env.example .env              # fill in the values (see the file and "Environment" below)
npm run env:secret -- CRON_SECRET # optional: generate a secret into .env without printing it
npm run db:check                  # read-only: the loot_drop schema and its journal exist
npm run dev                       # http://localhost:3000
npx playwright install chromium   # once, for the browser tests
```

## Scripts

| Script | |
| --- | --- |
| `npm run dev` / `build` / `start` | Next.js |
| `npm run lint` / `typecheck` / `test` | Checks (`test` runs `node:test` via tsx, `*.test.ts` and `*.test.tsx`) |
| `npm run test:e2e` / `test:e2e:prod` / `test:e2e:live` | Browser tests (see "Testing") |
| `npm run ops:status` | Read-only: the puzzles of the next 7 days (from launch until then) and which still need approving, the last week's runs, pending reports, the catalogue and its last syncs |
| `npm run cron:run [-- URL]` | Runs the nightly job by hand on production (or `http://localhost:3000`) with `CRON_SECRET` from `.env`; prints its summary, never the secret |
| `npm run env:secret -- NAME [--copy]` | Generates `CRON_SECRET`, `ADMIN_PASSWORD` or `ADMIN_SESSION_SECRET` into `.env` and copies it to the clipboard, printing only its length; `--copy` copies any `.env` value (e.g. `DATABASE_URL`) |
| `npm run db:generate` / `db:migrate` / `db:studio` | Drizzle migrations for the `loot_drop` schema |
| `npm run db:check` | Read-only check: `loot_drop` schema and journal exist, game-grid's journal untouched, `pg_trgm` usable |
| `npm run db:size` | Read-only storage report: each `loot_drop` table, the schema total against the size guard, the whole database against Neon's 1 GB |
| `npm run catalogue:sync` | Build or refresh Loot Drop's IGDB catalogue (see below) |
| `npm run popularity:prior` | Compute every game's popularity prior into `game_popularity` (`--dry-run` to preview) |
| `npm run rarity:report -- --platform n64 --mode normal` | Tier distribution of one platform's games, with examples per tier |
| `npm run seed:sample [-- --date YYYY-MM-DD] [--mode normal] [--force] [--sampled] [--rooms key,key]` | A locked sample puzzle for a day (today by default) in both modes; refuses to replace a played day without `--force` (which also deletes that day's runs). It tries the spec's example categories first; `--sampled` skips them, so each date gets its own categories; `--rooms` puts chosen category keys first (the rest sampled) |
| `npm run categories:list [-- --mode hardcore] [--out FILE] [--force]` | Every valid category of a mode as an editable checklist (default `docs/categories/normal.md`; refuses to overwrite without `--force`), and how many the curation (`src/config/category-curation.ts`, D39) leaves out |
| `npm run categories:preview -- --mode hardcore --sample 30` | Valid categories per mode and template, the spec's examples, and a sample with names, pool sizes, tiers and top/bottom games (`--kind franchise`, `--seed 7`, `--summary`) |
| `npm run puzzles:generate -- --days 7 [--dry-run] [--from YYYY-MM-DD] [--mode normal]` | Candidate puzzles for upcoming days (see "Puzzles") |
| `npm run tuning:simulate -- --days 14 --runs 2000` | Simulated runs over the generator's puzzles: Aura distribution and win rate per mode (D75); writes nothing |

## Database

Loot Drop shares game-grid's Neon database but only uses the **`loot_drop`** schema, with its own migration journal (`loot_drop.__drizzle_migrations`). `drizzle.config.ts` limits drizzle-kit to that schema, so game-grid's `public` tables are never read, changed or migrated. `GET /api/health` reports whether the database is reachable, how many Loot Drop migrations are applied, and which modes have a locked puzzle today and tomorrow (read-only; the nightly check uses it).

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

Every tunable number is in [`src/config/game.ts`](src/config/game.ts): timers, attempts, tier shares, Aura per tier (`gearScore`), boss requirements, autocomplete minimums, pool sizes, popularity weights. The rules are pure, unit-tested functions:

- `src/lib/popularity/prior.ts`: the popularity prior (D7), `0.6 · norm(log(1 + Played · 1e6)) + 0.4 · norm(log(1 + ratings))`, min–max normalised over the catalogue.
- `src/lib/rarity/tiers.ts`: tiers by share of a category's popularity (spec §5.3, D25), with cutoffs stored as popularity thresholds (D13).
- `src/lib/scoring/`: Aura (`gs.ts`) and the boss check; `src/lib/runs/rules.ts`: attempts and the room deadline (start + timer + grace).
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
- **Tuning:** per mode and day, runs started and finished, win rate, median Aura, the Aura distribution against the boss requirement, and each room's answer rate.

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

PLAN.md step 9: the whole game with plain components, before any art. `/` shows the puzzle number, the countdown, both modes (with today's result or "continue") and the stats; `/play/normal` and `/play/hardcore` run the day's puzzle. A room's category and timer appear when you enter it; the timer runs on the server's clock (D14). After room 7, the result: Aura, the boss outcome, each item and the share text.

- Languages (D11): `src/i18n/{es-CL,en}.ts` (plain strings with `{placeholders}`, typed to the same keys), kept in the `loot-drop-locale` cookie; es-CL by default, `<html lang>` follows it. Category and item names come from the server in both languages.
- Browser storage (`src/lib/plays/storage.ts`): the anonymous player id, each day's run (so the home page shows it instantly) and each mode's history; the server stays the source of truth and a reload resumes the run, timer included.
- Stats (`src/lib/stats/stats.ts`, spec §9): played, wins, win %, current and best streak (consecutive days won, D35), best Aura, items per tier and empty slots. Dates before launch don't count.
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

`src/components/game/room-screen.tsx` (PLAN.md steps 13 and 29, DECISIONS L2, D37 and D88): layout A on phones, C on desktop, fixed to the visible area above the keyboard (`src/lib/viewport/use-viewport-box.tsx`). After an answer: walk to the chest, open it or watch it rattle; then the game waits until the player goes on ("Entrar a la sala N" in the input's place, the glowing door, or Enter; a reload comes back to the wait), walks out and into the next room; the server starts a room's timer when its input becomes active. Timings are in `GAME_CONFIG.transitions` (at most 1.6 s from the answer to the way on, plus the tier's extra hold, and 1.1 s from the go-ahead to the next room, not counting the server's replies); with reduced motion, rooms change with fades.

## Design labs

Every visual step starts with a dev-only lab (spec §10.2) under `/design-lab` (`src/app/design-lab/layout.tsx` returns 404 outside `npm run dev`). Components live in `src/components/design-lab/<lab>/`.

- `/design-lab/art-style` (step 10): four original styles on the same room (pixel art drawn in code, flat vector SVG, CSS-only shapes, a hand-drawn ink look), with toggles for walking, the chest, the tier glow, the item tier, long banners and phone width. Lab fonts are Google Fonts under the SIL Open Font License, credited on the page.
- `/design-lab/room-layout` (step 12): four room layouts on phone (with and without a simulated keyboard, three sizes) and desktop. `?live=<stacked|overlay|split|card>` opens one full screen on the real device; to try it on your phone, start the dev server on your LAN address (`npx next dev -H 192.168.x.y`, from `ipconfig`) and open `http://192.168.x.y:3000/design-lab/room-layout?live=stacked`.

## Environment

Every variable is documented in [`.env.example`](.env.example). Never paste a secret into a chat, an issue or a log: generate it with `npm run env:secret`, which writes it into `.env` (git-ignored) and copies it to the clipboard without printing it, then paste it straight into Vercel or GitHub.

| Variable | Local `.env` | Vercel (Production) | GitHub Actions secret | Rule |
| --- | --- | --- | --- | --- |
| `DATABASE_URL` | ✓ | ✓ **Sensitive** | | Pooled Neon URL (host with `-pooler`), `postgres://` or `postgresql://` |
| `DATABASE_URL_UNPOOLED` | ✓ | | ✓ | Direct Neon URL; migrations, scripts and the weekly sync |
| `IGDB_CLIENT_ID`, `IGDB_CLIENT_SECRET` | ✓ | | ✓ | Twitch app credentials; the catalogue sync only |
| `CRON_SECRET` | ✓ (for `cron:run`) | ✓ **Sensitive** | | 16+ characters; the same value in both places |
| `ADMIN_PASSWORD` | ✓ | ✓ **Sensitive** | | 12+ characters |
| `ADMIN_SESSION_SECRET` | ✓ | ✓ **Sensitive** | | 32+ characters |
| `NEXT_PUBLIC_SITE_URL` | optional | optional, not sensitive | | An `https://` origin with no path. Unset, Vercel's production address is used (`VERCEL_PROJECT_PRODUCTION_URL`); only the Open Graph image's absolute URL depends on it (the CSP is `'self'`, the share text uses the page's own host). It's built into the pages, so changing it needs a redeploy |

Set by the platform or the tests, never by hand: `VERCEL_ENV`, `VERCEL_PROJECT_PRODUCTION_URL`, `NODE_ENV`, `PORT`; `E2E_PORT`, `E2E_PROD_PORT`, `LIVE_URL`. The nightly check reads an optional repository variable `SITE_URL` (for a custom domain later).

**Missing or short variables** (`src/lib/env/production.ts`): a Vercel production build fails with a list such as `CRON_SECRET is shorter than 16 characters` (names and lengths, never values), so the live deployment stays as it was; a server that starts without them logs the same list. At request time each feature refuses on its own: no `DATABASE_URL` is a 500 (`DATABASE_URL is not set` in the log, `/api/health` says `not_configured`), the admin page says it's disabled, the nightly job answers 503.

## Testing

```bash
npm run lint; npm run typecheck; npm test   # unit tests (node:test via tsx)
npm run test:e2e        # Playwright against `npm run dev` on port 3000 (reused if running; E2E_PORT to change), about 10 minutes
npm run test:e2e:prod   # builds, serves `next start` on port 3200, runs e2e/*.prod.spec.ts
npm run test:e2e:live   # read-only checks of the live site (LIVE_URL to change), after every deploy
```

- **`test:e2e`** plays on the reserved date 2000-01-01 (D18) through the dev date override and cleans up its runs: a full Normal run with the timing checks between rooms (`smoke`), the wait between rooms (`room-advance`), the reveal per tier (`reveal`), the boss (`boss`), the phone room screen with reduced motion (`room-screen`), the home (`home`), keyboard-only play (`keyboard`), the result and reports API (`result`), error and offline states (`errors`). A timing check can miss under a slow connection or a busy machine; rerun it alone before suspecting the code.
- **`test:e2e:prod`**: dev tools are 404 and the date override is refused (`dev-tools`), the admin login and approval (`admin`, needs the admin variables in `.env`), headers, CSP, API errors and the leak check (`security`). The leak check plays **today's real puzzle** on the shared database and deletes its runs afterwards.
- **`test:e2e:live`** (`e2e/site.live.spec.ts`) writes nothing: the database is up and today is locked in both modes; headers and the nonce CSP; the home (today's puzzle number, the IGDB credit, no CSP error); the play page's HTML (never its script, which would create a run); design labs and `/dev/*` are 404; the dev reset is 404 and the nightly job answers 401 without its secret (503 would mean `CRON_SECRET` is missing); the admin login is enabled; the date override is refused; the Open Graph image and tab icon; the 404 and "puzzle not available" pages in both languages. The browser refuses every non-GET request.

## Deployment

Every push to `main` deploys to production on Vercel (`loot-drop-wheat.vercel.app`, the Hobby plan). Before pushing anything that touches headers, the CSP or `next.config.ts`, run `npm run test:e2e:prod`: a mistake there can blank the live site. After the deploy, run `npm run test:e2e:live`.

- **Variables:** Vercel → the project → **Settings** → **Environment Variables** → **Add Environment Variable**: the name, the value (paste from the clipboard), environment **Production** only, **Sensitive** on for the secrets in the table above. A Sensitive value can't be read back, only replaced: to change one, delete it and add it again. Variables apply to the next deployment: **Deployments** → the latest → ⋯ → **Redeploy**.
- **Nightly job:** `vercel.json` schedules `GET /api/cron/daily` at 22:00 UTC (Hobby fires within the hour). Vercel sends `Authorization: Bearer $CRON_SECRET`. It's listed under **Settings** → **Cron Jobs**, which shows its runs and has a **Run** button. Its summary is in **Logs** (search `[cron] daily`).
- **Weekly sync:** a GitHub Action (see "Weekly sync" above), outside Vercel.
- **Nightly check:** `.github/workflows/nightly-check.yml` reads `/api/health` at 23:20 UTC and fails when tomorrow isn't locked in both modes, so GitHub emails the repository owner. GitHub may start scheduled runs late; after midnight UTC the check looks at today instead.

## Operations

`npm run ops:status` (read-only) is the place to start: which days are approved, locked or still open, the week's runs, pending reports, the catalogue and its last syncs.

- **Approving puzzles:** `/admin` → log in → each day from today to 7 days ahead, per mode. Approve a candidate (or reroll a room, or rename one) before **22:00 UTC the night before** (19:00 in Chile in summer); the nightly job then locks it. A day nobody approved gets its top candidate, marked `auto`. A day further than 7 days ahead appears in `/admin` as the days pass; the nightly job generates its candidates.
- **Answer reports:** `/admin/reports` lists "Creo que era correcta" reports from launch on, one entry per game and room, with the tier approval would give. Approve adds the game to that day's valid answers from the next guess on (finished runs keep their result); reject closes it. Both settle every pending report of that game in that room.
- **Rerunning the catalogue sync:** GitHub → **Actions** → **Catalogue sync** → **Run workflow** (`main`), or from a shell with write access to the repository: `gh workflow run catalogue-sync.yml -R estebanmt/loot-drop`, then `gh run watch -R estebanmt/loot-drop`. Locally: `npm run catalogue:sync` then `npm run popularity:prior`. It writes only changed rows; `npm run ops:status` shows the newest games and the sync's result afterwards.
- **Running the nightly job by hand:** `npm run cron:run` (needs the same `CRON_SECRET` in `.env` as in Vercel), or Vercel → **Settings** → **Cron Jobs** → **Run**. Every step is idempotent: a second run changes nothing. It also settles today if today was missed.
- **Rechecking the tuning:** `/admin/tuning` (win rate, median Aura, Aura histogram against the boss requirement, answer rate per room) after the first week or two; the target is a 30–40 % win rate (spec §4). `npm run tuning:simulate -- --puzzles locked` replays the locked days. To change a requirement, add an entry to `GAME_CONFIG.bossRequirements` dated on a day nobody has played yet; never edit an entry whose days were played (D73).
- **A day has no puzzle** (players see "Puzzle no disponible: no puzzle yet", or the nightly check fails):
  1. `npm run ops:status`. If the day has candidates, the first visit locks the top one (D71); if it still shows nothing, run `npm run cron:run`, which approves and locks today and tomorrow.
  2. If the day has no candidates: `npm run puzzles:generate -- --from YYYY-MM-DD --days 1`, then `npm run cron:run`.
  3. If the job fails, its summary says which step; Vercel → **Logs** has the details (`[cron] daily FAILED`).
- **The nightly check emailed you:** open the failed run in GitHub → **Actions** → **Nightly check** (it prints `/api/health`), then run the job by hand as above.
- **After each deploy:** `npm run test:e2e:live`.
- **Storage:** `npm run db:size`. The catalogue is about 85 MB; each day adds about 0.2 MB of puzzles (the unchosen candidates stay) and about 2 KB per run; the whole database (game-grid included) must stay under Neon's 1 GB.

## Credits

Game data comes from [IGDB](https://www.igdb.com), credited in every page's footer. Fonts (Jersey 10, Press Start 2P, Geist; SIL Open Font License) and art: [`CREDITS.md`](CREDITS.md). Loot Drop is free and non-commercial: no ads, no payments.
