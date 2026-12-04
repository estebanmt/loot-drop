/** The only Postgres schema Loot Drop owns in the shared Neon database (D2). */
export const DB_SCHEMA = "loot_drop";

/** Drizzle's migration journal, kept inside `loot_drop` so game-grid's `drizzle` schema is never touched. */
export const MIGRATIONS_TABLE = "__drizzle_migrations";
