CREATE TYPE "loot_drop"."room_result" AS ENUM('correct', 'wrong', 'timeout');--> statement-breakpoint
CREATE TYPE "loot_drop"."tier" AS ENUM('common', 'uncommon', 'rare', 'epic', 'legendary');--> statement-breakpoint
CREATE TABLE "loot_drop"."guesses" (
	"id" serial PRIMARY KEY NOT NULL,
	"run_id" uuid NOT NULL,
	"room" smallint NOT NULL,
	"game_id" integer NOT NULL,
	"attempt" smallint NOT NULL,
	"valid" boolean NOT NULL,
	"outcome" text NOT NULL,
	"client_elapsed_ms" integer,
	"server_elapsed_ms" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "loot_drop"."rate_limits" (
	"key" text NOT NULL,
	"window_start" timestamp with time zone NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "rate_limits_key_window_start_pk" PRIMARY KEY("key","window_start")
);
--> statement-breakpoint
CREATE TABLE "loot_drop"."run_rooms" (
	"run_id" uuid NOT NULL,
	"room" smallint NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"wrong_guesses" smallint DEFAULT 0 NOT NULL,
	"result" "loot_drop"."room_result",
	"resolved_at" timestamp with time zone,
	"game_id" integer,
	"tier" "loot_drop"."tier",
	"gs" smallint DEFAULT 0 NOT NULL,
	CONSTRAINT "run_rooms_run_id_room_pk" PRIMARY KEY("run_id","room")
);
--> statement-breakpoint
CREATE TABLE "loot_drop"."runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"puzzle_id" integer NOT NULL,
	"player_id" uuid NOT NULL,
	"mode" "loot_drop"."puzzle_mode" NOT NULL,
	"date" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	"total_gs" integer,
	"boss_won" boolean
);
--> statement-breakpoint
ALTER TABLE "loot_drop"."guesses" ADD CONSTRAINT "guesses_run_id_runs_id_fk" FOREIGN KEY ("run_id") REFERENCES "loot_drop"."runs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "loot_drop"."run_rooms" ADD CONSTRAINT "run_rooms_run_id_runs_id_fk" FOREIGN KEY ("run_id") REFERENCES "loot_drop"."runs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "loot_drop"."runs" ADD CONSTRAINT "runs_puzzle_id_puzzles_id_fk" FOREIGN KEY ("puzzle_id") REFERENCES "loot_drop"."puzzles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "guesses_run_id_index" ON "loot_drop"."guesses" USING btree ("run_id");--> statement-breakpoint
CREATE INDEX "guesses_game_id_index" ON "loot_drop"."guesses" USING btree ("game_id") WHERE "loot_drop"."guesses"."valid";--> statement-breakpoint
CREATE INDEX "rate_limits_window_start_index" ON "loot_drop"."rate_limits" USING btree ("window_start");--> statement-breakpoint
CREATE UNIQUE INDEX "runs_puzzle_id_player_id_index" ON "loot_drop"."runs" USING btree ("puzzle_id","player_id");--> statement-breakpoint
CREATE INDEX "runs_player_id_index" ON "loot_drop"."runs" USING btree ("player_id");