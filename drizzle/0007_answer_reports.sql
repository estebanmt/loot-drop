CREATE TYPE "loot_drop"."report_status" AS ENUM('pending', 'approved', 'rejected');--> statement-breakpoint
CREATE TABLE "loot_drop"."answer_reports" (
	"id" serial PRIMARY KEY NOT NULL,
	"run_id" uuid NOT NULL,
	"puzzle_id" integer NOT NULL,
	"room" smallint NOT NULL,
	"game_id" integer NOT NULL,
	"status" "loot_drop"."report_status" DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"resolved_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "loot_drop"."answer_reports" ADD CONSTRAINT "answer_reports_run_id_runs_id_fk" FOREIGN KEY ("run_id") REFERENCES "loot_drop"."runs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "loot_drop"."answer_reports" ADD CONSTRAINT "answer_reports_puzzle_id_puzzles_id_fk" FOREIGN KEY ("puzzle_id") REFERENCES "loot_drop"."puzzles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "answer_reports_run_id_room_game_id_index" ON "loot_drop"."answer_reports" USING btree ("run_id","room","game_id");--> statement-breakpoint
CREATE INDEX "answer_reports_status_puzzle_id_index" ON "loot_drop"."answer_reports" USING btree ("status","puzzle_id");