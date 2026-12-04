import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

import { DB_SCHEMA, MIGRATIONS_TABLE } from "./src/db/constants";

config({ path: [".env.local", ".env"], quiet: true });

// Migrations need a direct (non-pooled) connection; fall back to DATABASE_URL.
const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url) {
  throw new Error("DATABASE_URL (or DATABASE_URL_UNPOOLED) is not set");
}

/**
 * Loot Drop shares game-grid's Neon database but only ever touches the `loot_drop` schema (D2):
 * - `schemaFilter` keeps drizzle-kit from looking at (or proposing changes to) game-grid's `public` tables;
 * - the migration journal lives in `loot_drop.__drizzle_migrations`, never in game-grid's `drizzle` schema.
 */
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  casing: "snake_case",
  schemaFilter: [DB_SCHEMA],
  migrations: { schema: DB_SCHEMA, table: MIGRATIONS_TABLE },
  dbCredentials: { url },
  strict: true,
  verbose: true,
});
