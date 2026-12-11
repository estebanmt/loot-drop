import { sql } from "drizzle-orm";

import { getDb } from "@/db";
import type { Db } from "@/db/client";
import { qualified } from "@/db/schema";

import { answerCountsSql, type AnswerLogWindow } from "./answer-log";
import { blendRows, type PopularityRow } from "./blend";

/**
 * Recomputes `game_popularity`'s observed and blended columns from the answer log (spec §5.5), from scratch each
 * time, so running it twice changes nothing and a moved launch date takes effect the next night. Only rows whose
 * values change are written. Locked puzzles never see it (D13): they keep their snapshot.
 */

export interface BlendSummary {
  /** Valid answers counted. */
  answers: number;
  /** Games with at least one counted answer. */
  answeredGames: number;
  /** The most-answered game's count: observed popularity 1. */
  maxCount: number;
  /** Rows written (changed values). */
  updated: number;
  /** The games whose blended value moved most from their prior, for the log. */
  biggestMoves: { gameId: number; name: string; n: number; prior: number; blended: number }[];
}

const BATCH = 1000;

export async function recomputeBlendedPopularity(window: AnswerLogWindow, db: Db = getDb()): Promise<BlendSummary> {
  const countRows = (await db.execute(answerCountsSql(window))) as unknown as { game_id: number; n: number }[];
  const counts = new Map(countRows.map((r) => [r.game_id, r.n]));
  const ids = `{${[...counts.keys()].join(",")}}`;

  // Every game with answers now, and every game that had some before (they go back to their prior).
  const rows = (await db.execute(sql`
    select game_id as "gameId", prior, observed_count as "observedCount", observed_share as "observedShare", blended
    from ${qualified("game_popularity")}
    where observed_count > 0 or blended <> prior or observed_share <> 0 or game_id = any(${ids}::int[])
  `)) as unknown as PopularityRow[];
  const { max, next, changed } = blendRows(rows, counts);

  if (changed.length) {
    await db.transaction(async (tx) => {
      for (let i = 0; i < changed.length; i += BATCH) {
        const values = sql.join(
          changed
            .slice(i, i + BATCH)
            .map((r) => sql`(${r.gameId}::int, ${r.observedCount}::int, ${r.observedShare}::real, ${r.blended}::real)`),
          sql`, `,
        );
        await tx.execute(sql`
          update ${qualified("game_popularity")} gp
          set observed_count = v.n, observed_share = v.observed, blended = v.blended
          from (values ${values}) as v(game_id, n, observed, blended)
          where gp.game_id = v.game_id`);
      }
    });
  }

  const moved = next
    .filter((r) => r.observedCount > 0)
    .sort((a, b) => Math.abs(b.blended - b.prior) - Math.abs(a.blended - a.prior))
    .slice(0, 5);
  const names = moved.length
    ? new Map(
        (
          (await db.execute(
            sql`select id, name from ${qualified("games")} where id = any(${`{${moved.map((r) => r.gameId).join(",")}}`}::int[])`,
          )) as unknown as { id: number; name: string }[]
        ).map((g) => [g.id, g.name]),
      )
    : new Map<number, string>();

  return {
    answers: countRows.reduce((sum, r) => sum + r.n, 0),
    answeredGames: counts.size,
    maxCount: max,
    updated: changed.length,
    biggestMoves: moved.map((r) => ({
      gameId: r.gameId,
      name: names.get(r.gameId) ?? `#${r.gameId}`,
      n: r.observedCount,
      prior: round(r.prior),
      blended: round(r.blended),
    })),
  };
}

const round = (v: number) => Math.round(v * 10_000) / 10_000;
