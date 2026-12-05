CREATE TYPE "loot_drop"."age_rating_organization" AS ENUM('ESRB', 'PEGI', 'CERO');--> statement-breakpoint
CREATE TABLE "loot_drop"."collections" (
	"id" integer PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "loot_drop"."game_age_ratings" (
	"game_id" integer NOT NULL,
	"organization" "loot_drop"."age_rating_organization" NOT NULL,
	"rating" text NOT NULL,
	CONSTRAINT "game_age_ratings_game_id_organization_pk" PRIMARY KEY("game_id","organization")
);
--> statement-breakpoint
CREATE TABLE "loot_drop"."game_collections" (
	"game_id" integer NOT NULL,
	"collection_id" integer NOT NULL,
	CONSTRAINT "game_collections_game_id_collection_id_pk" PRIMARY KEY("game_id","collection_id")
);
--> statement-breakpoint
ALTER TABLE "loot_drop"."game_platforms" ADD COLUMN "first_release_date" date;--> statement-breakpoint
ALTER TABLE "loot_drop"."game_platforms" ADD COLUMN "regions" smallint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "loot_drop"."game_age_ratings" ADD CONSTRAINT "game_age_ratings_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "loot_drop"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "loot_drop"."game_collections" ADD CONSTRAINT "game_collections_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "loot_drop"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "loot_drop"."game_collections" ADD CONSTRAINT "game_collections_collection_id_collections_id_fk" FOREIGN KEY ("collection_id") REFERENCES "loot_drop"."collections"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "game_age_ratings_organization_rating_index" ON "loot_drop"."game_age_ratings" USING btree ("organization","rating");--> statement-breakpoint
CREATE INDEX "game_collections_collection_id_index" ON "loot_drop"."game_collections" USING btree ("collection_id");