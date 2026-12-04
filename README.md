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
| `npm run lint` / `typecheck` / `test` | Checks (`test` runs `node:test` via tsx) |
| `npm run db:generate` / `db:migrate` / `db:studio` | Drizzle migrations for the `loot_drop` schema |
| `npm run db:check` | Read-only check: `loot_drop` schema and journal exist, game-grid's journal untouched, `pg_trgm` usable |
| `npm run catalogue:sync` | Build or refresh Loot Drop's IGDB catalogue (see below) |

## Database

Loot Drop shares game-grid's Neon database but only uses the **`loot_drop`** schema, with its own migration journal (`loot_drop.__drizzle_migrations`). `drizzle.config.ts` limits drizzle-kit to that schema, so game-grid's `public` tables are never read, changed or migrated. `GET /api/health` reports whether the database is reachable and how many Loot Drop migrations are applied.

## Catalogue

Loot Drop keeps its own copy of IGDB in `loot_drop` (decisions D3–D6, D21):

- **Complete tier:** every official release on consoles and handhelds up to the Wii / PS3 / Xbox 360 generation, within each platform's commercial years (`src/lib/catalogue/platform-eras.ts`).
- **Light tier:** any other game with 3+ IGDB ratings (`GAME_CONFIG.catalogue.minRatingCount`).
- Ports and expanded editions fold into their original (names become aliases, platforms are marked "via version", ratings and "Played" popularity are added up). Remakes and remasters stay separate games.

```bash
npm run catalogue:sync -- --limit 500 --dry-run          # sample, report only
npm run catalogue:sync -- --limit 500 --include 427,880  # sample plus specific IGDB ids
npm run catalogue:sync                                   # full sync (writes only what changed)
```

Every run scans IGDB in full and writes only changed rows, so reruns are cheap. Under `npm run dev`, `/dev/catalogue` shows totals, games per platform and a game's facets, aliases and folded versions.

## Deployment

Every push to `main` deploys to production on Vercel. Environment variables are documented in `.env.example`.

Game data comes from [IGDB](https://www.igdb.com).
