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

## Database

Loot Drop shares game-grid's Neon database but only uses the **`loot_drop`** schema, with its own migration journal (`loot_drop.__drizzle_migrations`). `drizzle.config.ts` limits drizzle-kit to that schema, so game-grid's `public` tables are never read, changed or migrated. `GET /api/health` reports whether the database is reachable and how many Loot Drop migrations are applied.

## Deployment

Every push to `main` deploys to production on Vercel. Environment variables are documented in `.env.example`.

Game data comes from [IGDB](https://www.igdb.com).
