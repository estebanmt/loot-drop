CREATE TYPE "loot_drop"."alias_source" AS ENUM('alternative_name', 'localization', 'version');--> statement-breakpoint
CREATE TYPE "loot_drop"."catalogue_tier" AS ENUM('complete', 'light');--> statement-breakpoint
CREATE TYPE "loot_drop"."game_type" AS ENUM('main_game', 'expansion', 'standalone_expansion', 'remake', 'remaster');--> statement-breakpoint
CREATE TYPE "loot_drop"."sync_status" AS ENUM('running', 'success', 'failed');--> statement-breakpoint
CREATE TABLE "loot_drop"."catalogue_sync_runs" (
	"id" serial PRIMARY KEY NOT NULL,
	"status" "loot_drop"."sync_status" DEFAULT 'running' NOT NULL,
	"kind" text NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	"stats" jsonb,
	"error" text
);
--> statement-breakpoint
CREATE TABLE "loot_drop"."companies" (
	"id" integer PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "loot_drop"."franchises" (
	"id" integer PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "loot_drop"."game_aliases" (
	"game_id" integer NOT NULL,
	"name" text NOT NULL,
	"source" "loot_drop"."alias_source" NOT NULL,
	CONSTRAINT "game_aliases_game_id_name_pk" PRIMARY KEY("game_id","name")
);
--> statement-breakpoint
CREATE TABLE "loot_drop"."game_companies" (
	"game_id" integer NOT NULL,
	"company_id" integer NOT NULL,
	"developer" boolean DEFAULT false NOT NULL,
	"publisher" boolean DEFAULT false NOT NULL,
	"porting" boolean DEFAULT false NOT NULL,
	"via_version" boolean DEFAULT false NOT NULL,
	CONSTRAINT "game_companies_game_id_company_id_pk" PRIMARY KEY("game_id","company_id")
);
--> statement-breakpoint
CREATE TABLE "loot_drop"."game_engines" (
	"id" integer PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "loot_drop"."game_franchises" (
	"game_id" integer NOT NULL,
	"franchise_id" integer NOT NULL,
	CONSTRAINT "game_franchises_game_id_franchise_id_pk" PRIMARY KEY("game_id","franchise_id")
);
--> statement-breakpoint
CREATE TABLE "loot_drop"."game_game_engines" (
	"game_id" integer NOT NULL,
	"game_engine_id" integer NOT NULL,
	CONSTRAINT "game_game_engines_game_id_game_engine_id_pk" PRIMARY KEY("game_id","game_engine_id")
);
--> statement-breakpoint
CREATE TABLE "loot_drop"."game_game_modes" (
	"game_id" integer NOT NULL,
	"game_mode_id" integer NOT NULL,
	CONSTRAINT "game_game_modes_game_id_game_mode_id_pk" PRIMARY KEY("game_id","game_mode_id")
);
--> statement-breakpoint
CREATE TABLE "loot_drop"."game_genres" (
	"game_id" integer NOT NULL,
	"genre_id" integer NOT NULL,
	CONSTRAINT "game_genres_game_id_genre_id_pk" PRIMARY KEY("game_id","genre_id")
);
--> statement-breakpoint
CREATE TABLE "loot_drop"."game_keywords" (
	"game_id" integer NOT NULL,
	"keyword_id" integer NOT NULL,
	CONSTRAINT "game_keywords_game_id_keyword_id_pk" PRIMARY KEY("game_id","keyword_id")
);
--> statement-breakpoint
CREATE TABLE "loot_drop"."game_modes" (
	"id" integer PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "loot_drop"."game_platforms" (
	"game_id" integer NOT NULL,
	"platform_id" integer NOT NULL,
	"via_version" boolean DEFAULT false NOT NULL,
	CONSTRAINT "game_platforms_game_id_platform_id_pk" PRIMARY KEY("game_id","platform_id")
);
--> statement-breakpoint
CREATE TABLE "loot_drop"."game_player_perspectives" (
	"game_id" integer NOT NULL,
	"player_perspective_id" integer NOT NULL,
	CONSTRAINT "game_player_perspectives_game_id_player_perspective_id_pk" PRIMARY KEY("game_id","player_perspective_id")
);
--> statement-breakpoint
CREATE TABLE "loot_drop"."game_themes" (
	"game_id" integer NOT NULL,
	"theme_id" integer NOT NULL,
	CONSTRAINT "game_themes_game_id_theme_id_pk" PRIMARY KEY("game_id","theme_id")
);
--> statement-breakpoint
CREATE TABLE "loot_drop"."games" (
	"id" integer PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"game_type" "loot_drop"."game_type" NOT NULL,
	"parent_game_id" integer,
	"cover_image_id" text NOT NULL,
	"first_release_date" date NOT NULL,
	"release_year" smallint NOT NULL,
	"total_rating" real,
	"total_rating_count" integer DEFAULT 0 NOT NULL,
	"played" real,
	"tier" "loot_drop"."catalogue_tier" NOT NULL,
	"igdb_updated_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "loot_drop"."genres" (
	"id" integer PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "loot_drop"."keywords" (
	"id" integer PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "loot_drop"."platform_families" (
	"id" integer PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "loot_drop"."platforms" (
	"id" integer PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"abbreviation" text,
	"generation" smallint,
	"platform_type" smallint,
	"platform_family_id" integer
);
--> statement-breakpoint
CREATE TABLE "loot_drop"."player_perspectives" (
	"id" integer PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "loot_drop"."themes" (
	"id" integer PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "loot_drop"."game_aliases" ADD CONSTRAINT "game_aliases_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "loot_drop"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "loot_drop"."game_companies" ADD CONSTRAINT "game_companies_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "loot_drop"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "loot_drop"."game_companies" ADD CONSTRAINT "game_companies_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "loot_drop"."companies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "loot_drop"."game_franchises" ADD CONSTRAINT "game_franchises_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "loot_drop"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "loot_drop"."game_franchises" ADD CONSTRAINT "game_franchises_franchise_id_franchises_id_fk" FOREIGN KEY ("franchise_id") REFERENCES "loot_drop"."franchises"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "loot_drop"."game_game_engines" ADD CONSTRAINT "game_game_engines_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "loot_drop"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "loot_drop"."game_game_engines" ADD CONSTRAINT "game_game_engines_game_engine_id_game_engines_id_fk" FOREIGN KEY ("game_engine_id") REFERENCES "loot_drop"."game_engines"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "loot_drop"."game_game_modes" ADD CONSTRAINT "game_game_modes_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "loot_drop"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "loot_drop"."game_game_modes" ADD CONSTRAINT "game_game_modes_game_mode_id_game_modes_id_fk" FOREIGN KEY ("game_mode_id") REFERENCES "loot_drop"."game_modes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "loot_drop"."game_genres" ADD CONSTRAINT "game_genres_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "loot_drop"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "loot_drop"."game_genres" ADD CONSTRAINT "game_genres_genre_id_genres_id_fk" FOREIGN KEY ("genre_id") REFERENCES "loot_drop"."genres"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "loot_drop"."game_keywords" ADD CONSTRAINT "game_keywords_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "loot_drop"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "loot_drop"."game_keywords" ADD CONSTRAINT "game_keywords_keyword_id_keywords_id_fk" FOREIGN KEY ("keyword_id") REFERENCES "loot_drop"."keywords"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "loot_drop"."game_platforms" ADD CONSTRAINT "game_platforms_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "loot_drop"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "loot_drop"."game_platforms" ADD CONSTRAINT "game_platforms_platform_id_platforms_id_fk" FOREIGN KEY ("platform_id") REFERENCES "loot_drop"."platforms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "loot_drop"."game_player_perspectives" ADD CONSTRAINT "game_player_perspectives_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "loot_drop"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "loot_drop"."game_player_perspectives" ADD CONSTRAINT "game_player_perspectives_player_perspective_id_player_perspectives_id_fk" FOREIGN KEY ("player_perspective_id") REFERENCES "loot_drop"."player_perspectives"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "loot_drop"."game_themes" ADD CONSTRAINT "game_themes_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "loot_drop"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "loot_drop"."game_themes" ADD CONSTRAINT "game_themes_theme_id_themes_id_fk" FOREIGN KEY ("theme_id") REFERENCES "loot_drop"."themes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "loot_drop"."platforms" ADD CONSTRAINT "platforms_platform_family_id_platform_families_id_fk" FOREIGN KEY ("platform_family_id") REFERENCES "loot_drop"."platform_families"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "game_aliases_name_trgm_idx" ON "loot_drop"."game_aliases" USING gin ("name" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "game_companies_company_id_index" ON "loot_drop"."game_companies" USING btree ("company_id");--> statement-breakpoint
CREATE INDEX "game_franchises_franchise_id_index" ON "loot_drop"."game_franchises" USING btree ("franchise_id");--> statement-breakpoint
CREATE INDEX "game_game_engines_game_engine_id_index" ON "loot_drop"."game_game_engines" USING btree ("game_engine_id");--> statement-breakpoint
CREATE INDEX "game_game_modes_game_mode_id_index" ON "loot_drop"."game_game_modes" USING btree ("game_mode_id");--> statement-breakpoint
CREATE INDEX "game_genres_genre_id_index" ON "loot_drop"."game_genres" USING btree ("genre_id");--> statement-breakpoint
CREATE INDEX "game_keywords_keyword_id_index" ON "loot_drop"."game_keywords" USING btree ("keyword_id");--> statement-breakpoint
CREATE INDEX "game_platforms_platform_id_index" ON "loot_drop"."game_platforms" USING btree ("platform_id");--> statement-breakpoint
CREATE INDEX "game_player_perspectives_player_perspective_id_index" ON "loot_drop"."game_player_perspectives" USING btree ("player_perspective_id");--> statement-breakpoint
CREATE INDEX "game_themes_theme_id_index" ON "loot_drop"."game_themes" USING btree ("theme_id");--> statement-breakpoint
CREATE INDEX "games_name_trgm_idx" ON "loot_drop"."games" USING gin ("name" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "games_release_year_idx" ON "loot_drop"."games" USING btree ("release_year");