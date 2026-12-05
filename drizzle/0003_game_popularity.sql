CREATE TABLE "loot_drop"."game_popularity" (
	"game_id" integer PRIMARY KEY NOT NULL,
	"prior" real NOT NULL,
	"observed_count" integer DEFAULT 0 NOT NULL,
	"observed_share" real DEFAULT 0 NOT NULL,
	"blended" real NOT NULL
);
--> statement-breakpoint
ALTER TABLE "loot_drop"."game_popularity" ADD CONSTRAINT "game_popularity_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "loot_drop"."games"("id") ON DELETE cascade ON UPDATE no action;