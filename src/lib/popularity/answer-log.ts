import { sql, type SQL } from "drizzle-orm";

import { GAME_CONFIG } from "@/config/game";
import { qualified } from "@/db/schema";

/**
 * The answer log of spec §5.5 (PLAN.md step 24): every valid answer, with its game, category, mode and date. It isn't
 * a table of its own: `guesses` already stores each judged guess (`valid` is true exactly when the answer counted,
 * accepted answers of D65 included), its run gives the mode and date, and the run's puzzle room gives the category.
 * A copy would only drift from what the runs say (a dev run reset, the browser tests' clean-up).
 *
 * **Which runs count** toward observed popularity:
 * - dates from `GAME_CONFIG.day.launchDate` (D18): the browser tests' 2000-01-01 and every pre-launch play stay out;
 *   moving the launch date (step 27) drops them on the next nightly recompute, which starts from scratch each time;
 * - up to `today` (the job's puzzle day): no future days;
 * - runs created on their own puzzle day. A deployed build only ever creates today's run (`resolvePuzzleDate`), so
 *   real players always pass; dev runs of other days made through the `?date=` override never do.
 * Unfinished runs count (each valid answer is a player naming that game), and both modes count the same.
 */

export interface AnswerLogWindow {
  /** The job's puzzle day: answers of later days don't count. */
  today: string;
  launchDate?: string;
  resetHourUtc?: number;
}

/** The answer log's rows (game_id, category_key, mode, date, answered_at) under the counting rules, as a subquery. */
export function answerLogSql({
  today,
  launchDate = GAME_CONFIG.day.launchDate,
  resetHourUtc = GAME_CONFIG.day.resetHourUtc,
}: AnswerLogWindow): SQL {
  return sql`
    select g.game_id, pr.category_key, r.mode, r.date, g.created_at as answered_at
    from ${qualified("guesses")} g
    join ${qualified("runs")} r on r.id = g.run_id
    join ${qualified("puzzle_rooms")} pr on pr.puzzle_id = r.puzzle_id and pr.room = g.room
    where g.valid
      and r.date >= ${launchDate}::date
      and r.date <= ${today}::date
      and ((r.created_at at time zone 'UTC') - make_interval(hours => ${resetHourUtc}::int))::date = r.date`;
}

/** Valid answers per game under the counting rules: game id → n. */
export function answerCountsSql(window: AnswerLogWindow): SQL {
  return sql`select log.game_id, count(*)::int as n from (${answerLogSql(window)}) log group by log.game_id`;
}
