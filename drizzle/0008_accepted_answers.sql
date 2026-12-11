CREATE TABLE "loot_drop"."accepted_answers" (
	"puzzle_id" integer NOT NULL,
	"room" smallint NOT NULL,
	"game_id" integer NOT NULL,
	"popularity" real NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "accepted_answers_puzzle_id_room_game_id_pk" PRIMARY KEY("puzzle_id","room","game_id")
);
--> statement-breakpoint
ALTER TABLE "loot_drop"."accepted_answers" ADD CONSTRAINT "accepted_answers_puzzle_id_room_puzzle_rooms_puzzle_id_room_fk" FOREIGN KEY ("puzzle_id","room") REFERENCES "loot_drop"."puzzle_rooms"("puzzle_id","room") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
-- Accepted answers (step 23) exist only for locked puzzles, never repeat a frozen valid game, and never change once
-- added: a run may already have been scored with one. Deleting goes with the puzzle (cascade), as for its rooms.
CREATE OR REPLACE FUNCTION "loot_drop"."guard_accepted_answer"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    RAISE EXCEPTION 'accepted answers cannot change (puzzle %, room %, game %)', OLD.puzzle_id, OLD.room, OLD.game_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM "loot_drop"."puzzles" WHERE id = NEW.puzzle_id AND status = 'locked') THEN
    RAISE EXCEPTION 'puzzle % is not locked: answers are only accepted for locked puzzles', NEW.puzzle_id;
  END IF;
  IF EXISTS (SELECT 1 FROM "loot_drop"."puzzle_rooms"
             WHERE puzzle_id = NEW.puzzle_id AND room = NEW.room AND NEW.game_id = ANY(valid_game_ids)) THEN
    RAISE EXCEPTION 'game % is already valid in puzzle % room %', NEW.game_id, NEW.puzzle_id, NEW.room;
  END IF;
  RETURN NEW;
END
$$;
--> statement-breakpoint
CREATE TRIGGER "accepted_answers_guard"
  BEFORE INSERT OR UPDATE ON "loot_drop"."accepted_answers"
  FOR EACH ROW EXECUTE FUNCTION "loot_drop"."guard_accepted_answer"();
