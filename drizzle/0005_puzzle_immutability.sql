-- Locked puzzles never change (D13): their status, dates and rooms are fixed once played data may depend on
-- them. Room names stay editable (an admin may fix a typo); everything that decides answers and tiers does
-- not. Deleting a puzzle stays possible (the sample seed's --force), and is refused later by runs' foreign key.
CREATE OR REPLACE FUNCTION "loot_drop"."refuse_locked_puzzle_change"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.status = 'locked' THEN
    RAISE EXCEPTION 'puzzle % is locked and cannot change', OLD.id;
  END IF;
  RETURN NEW;
END
$$;
--> statement-breakpoint
CREATE TRIGGER "puzzles_locked_immutable"
  BEFORE UPDATE ON "loot_drop"."puzzles"
  FOR EACH ROW EXECUTE FUNCTION "loot_drop"."refuse_locked_puzzle_change"();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION "loot_drop"."refuse_locked_room_change"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM "loot_drop"."puzzles" WHERE id = NEW.puzzle_id AND status = 'locked') THEN
    IF TG_OP = 'INSERT' THEN
      RAISE EXCEPTION 'puzzle % is locked: rooms cannot be added', NEW.puzzle_id;
    END IF;
    IF (NEW.puzzle_id, NEW.room, NEW.category_key, NEW.template_id, NEW.valid_game_ids, NEW.total_games,
        NEW.eligible_games, NEW.top_quartile_games, NEW.ease, NEW.popularity, NEW.cutoffs)
       IS DISTINCT FROM
       (OLD.puzzle_id, OLD.room, OLD.category_key, OLD.template_id, OLD.valid_game_ids, OLD.total_games,
        OLD.eligible_games, OLD.top_quartile_games, OLD.ease, OLD.popularity, OLD.cutoffs) THEN
      RAISE EXCEPTION 'puzzle % is locked: only room names can change', NEW.puzzle_id;
    END IF;
  END IF;
  RETURN NEW;
END
$$;
--> statement-breakpoint
CREATE TRIGGER "puzzle_rooms_locked_immutable"
  BEFORE INSERT OR UPDATE ON "loot_drop"."puzzle_rooms"
  FOR EACH ROW EXECUTE FUNCTION "loot_drop"."refuse_locked_room_change"();
