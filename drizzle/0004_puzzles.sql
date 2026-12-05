CREATE TYPE "loot_drop"."puzzle_mode" AS ENUM('normal', 'hardcore');--> statement-breakpoint
CREATE TYPE "loot_drop"."puzzle_status" AS ENUM('candidate', 'approved', 'locked');--> statement-breakpoint
CREATE TABLE "loot_drop"."puzzle_rooms" (
	"puzzle_id" integer NOT NULL,
	"room" smallint NOT NULL,
	"category_key" text NOT NULL,
	"template_id" text NOT NULL,
	"name_es_cl" text NOT NULL,
	"name_en" text NOT NULL,
	"valid_game_ids" integer[] NOT NULL,
	"total_games" integer NOT NULL,
	"eligible_games" integer NOT NULL,
	"top_quartile_games" integer NOT NULL,
	"ease" real NOT NULL,
	"popularity" real[],
	"cutoffs" jsonb,
	CONSTRAINT "puzzle_rooms_puzzle_id_room_pk" PRIMARY KEY("puzzle_id","room")
);
--> statement-breakpoint
CREATE TABLE "loot_drop"."puzzles" (
	"id" serial PRIMARY KEY NOT NULL,
	"date" date NOT NULL,
	"mode" "loot_drop"."puzzle_mode" NOT NULL,
	"status" "loot_drop"."puzzle_status" DEFAULT 'candidate' NOT NULL,
	"source" text NOT NULL,
	"score" real,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"approved_at" timestamp with time zone,
	"locked_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "loot_drop"."puzzle_rooms" ADD CONSTRAINT "puzzle_rooms_puzzle_id_puzzles_id_fk" FOREIGN KEY ("puzzle_id") REFERENCES "loot_drop"."puzzles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "puzzles_one_chosen_per_day" ON "loot_drop"."puzzles" USING btree ("date","mode") WHERE "loot_drop"."puzzles"."status" in ('approved', 'locked');--> statement-breakpoint
CREATE INDEX "puzzles_date_mode_index" ON "loot_drop"."puzzles" USING btree ("date","mode");