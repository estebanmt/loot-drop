import { pgSchema, text, timestamp } from "drizzle-orm/pg-core";

import { DB_SCHEMA } from "./constants";

// Column names are declared in camelCase and mapped to snake_case via `casing: "snake_case"`.
// Every table lives in the `loot_drop` schema; game-grid's `public` tables are never declared here.
export const lootDrop = pgSchema(DB_SCHEMA);

/** Small key/value table for app-level facts (e.g. when the schema was created). */
export const appMeta = lootDrop.table("app_meta", {
  key: text().primaryKey(),
  value: text().notNull(),
  updatedAt: timestamp({ withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});
