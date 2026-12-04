import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import * as schema from "./schema";

/** A standalone connection for scripts; the app uses the shared client in `./index`. */
export function createDb(url: string, options: postgres.Options<Record<string, never>> = {}) {
  // `prepare: false` is required behind transaction-mode poolers (Neon pooled URLs).
  const client = postgres(url, { prepare: false, ...options });
  return { db: drizzle(client, { schema, casing: "snake_case" }), client };
}

export type Db = ReturnType<typeof createDb>["db"];
