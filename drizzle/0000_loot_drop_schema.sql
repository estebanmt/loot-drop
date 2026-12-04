-- The migrator already creates this schema for its journal (loot_drop.__drizzle_migrations), so it must be idempotent.
CREATE SCHEMA IF NOT EXISTS "loot_drop";
--> statement-breakpoint
CREATE TABLE "loot_drop"."app_meta" (
	"key" text PRIMARY KEY NOT NULL,
	"value" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
