import { createDb, type Db } from "./client";

// Reuse the connection pool across hot reloads in development.
const globalForDb = globalThis as unknown as { lootDropDb?: ReturnType<typeof createDb> };

/**
 * The app's shared database client, created on first use. Lazy so that importing a route during
 * `next build` doesn't require DATABASE_URL; a missing variable surfaces as a request-time error.
 */
export function getDb(): Db {
  if (globalForDb.lootDropDb) return globalForDb.lootDropDb.db;

  const url = process.env.DATABASE_URL;
  if (!url) throw new DatabaseNotConfiguredError();

  globalForDb.lootDropDb = createDb(url);
  return globalForDb.lootDropDb.db;
}

export class DatabaseNotConfiguredError extends Error {
  constructor() {
    super("DATABASE_URL is not set");
    this.name = "DatabaseNotConfiguredError";
  }
}
