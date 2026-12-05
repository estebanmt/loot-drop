import { and, asc, eq, inArray, sql } from "drizzle-orm";

import type { GameMode } from "@/config/game";
import { getDb } from "@/db";
import type { Db } from "@/db/client";
import { gamePopularity, puzzleRooms, puzzles } from "@/db/schema";

import type { FrozenRoom } from "./freeze";
import { lockDecision, lockRoom } from "./lock";

export type PuzzleRow = typeof puzzles.$inferSelect;
export type PuzzleRoomRow = typeof puzzleRooms.$inferSelect;
export interface PuzzleWithRooms extends PuzzleRow {
  rooms: PuzzleRoomRow[];
}

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

async function withRooms(db: Db | Tx, rows: PuzzleRow[]): Promise<PuzzleWithRooms[]> {
  if (!rows.length) return [];
  const rooms = await db
    .select()
    .from(puzzleRooms)
    .where(
      inArray(
        puzzleRooms.puzzleId,
        rows.map((p) => p.id),
      ),
    )
    .orderBy(asc(puzzleRooms.puzzleId), asc(puzzleRooms.room));
  return rows.map((p) => ({ ...p, rooms: rooms.filter((r) => r.puzzleId === p.id) }));
}

/** The approved or locked puzzle of a day and mode, with its rooms (room 1 first). */
export async function getChosenPuzzle(date: string, mode: GameMode): Promise<PuzzleWithRooms | undefined> {
  const db = getDb();
  const rows = await db
    .select()
    .from(puzzles)
    .where(and(eq(puzzles.date, date), eq(puzzles.mode, mode), inArray(puzzles.status, ["approved", "locked"])));
  return (await withRooms(db, rows))[0];
}

/** Every puzzle of a day (chosen and candidates), with rooms. */
export async function listPuzzles(date: string): Promise<PuzzleWithRooms[]> {
  const db = getDb();
  const rows = await db.select().from(puzzles).where(eq(puzzles.date, date)).orderBy(asc(puzzles.mode), asc(puzzles.id));
  return withRooms(db, rows);
}

/**
 * Whether anyone has played a puzzle. Runs arrive in step 8; until their table exists nothing has been played.
 */
export async function puzzleHasRuns(puzzleId: number): Promise<boolean> {
  const db = getDb();
  const [{ exists }] = (await db.execute(sql`select to_regclass('loot_drop.runs') is not null as exists`)) as unknown as {
    exists: boolean;
  }[];
  if (!exists) return false;
  const [{ played }] = (await db.execute(
    sql`select exists (select 1 from loot_drop.runs where puzzle_id = ${puzzleId}) as played`,
  )) as unknown as { played: boolean }[];
  return played;
}

export async function deletePuzzle(puzzleId: number): Promise<void> {
  await getDb().delete(puzzles).where(eq(puzzles.id, puzzleId));
}

/** Stores an approved puzzle with its frozen rooms; returns its id. */
export async function insertApprovedPuzzle(input: {
  date: string;
  mode: GameMode;
  source: string;
  rooms: readonly FrozenRoom[];
}): Promise<number> {
  return getDb().transaction(async (tx) => {
    const [{ id }] = await tx
      .insert(puzzles)
      .values({ date: input.date, mode: input.mode, source: input.source, status: "approved", approvedAt: new Date() })
      .returning({ id: puzzles.id });
    await tx.insert(puzzleRooms).values(input.rooms.map((room) => ({ ...room, puzzleId: id })));
    return id;
  });
}

/**
 * Locks an approved puzzle (D13): snapshots each room's popularity from `game_popularity.blended`, stores
 * the tier cutoffs, then sets the status. Locking a locked puzzle does nothing.
 */
export async function lockPuzzle(puzzleId: number): Promise<"locked" | "already-locked"> {
  return getDb().transaction(async (tx) => {
    const [puzzle] = await tx.select().from(puzzles).where(eq(puzzles.id, puzzleId)).for("update");
    if (!puzzle) throw new Error(`No puzzle ${puzzleId}`);
    const decision = lockDecision(puzzle.status);
    if (decision === "already-locked") return decision;
    if (decision === "not-approved") throw new Error(`Puzzle ${puzzleId} is a ${puzzle.status}, not approved`);

    const rooms = await tx.select().from(puzzleRooms).where(eq(puzzleRooms.puzzleId, puzzleId));
    const ids = [...new Set(rooms.flatMap((r) => r.validGameIds))];
    const popularity = new Map<number, number>();
    for (let i = 0; i < ids.length; i += 5000) {
      const rows = await tx
        .select({ gameId: gamePopularity.gameId, blended: gamePopularity.blended })
        .from(gamePopularity)
        .where(inArray(gamePopularity.gameId, ids.slice(i, i + 5000)));
      for (const r of rows) popularity.set(r.gameId, r.blended);
    }
    // Rooms first: once the puzzle is locked the trigger refuses room changes.
    for (const room of rooms) {
      const locked = lockRoom(room.validGameIds, popularity, puzzle.mode);
      await tx
        .update(puzzleRooms)
        .set({ popularity: locked.popularity, cutoffs: locked.cutoffs })
        .where(and(eq(puzzleRooms.puzzleId, puzzleId), eq(puzzleRooms.room, room.room)));
    }
    await tx.update(puzzles).set({ status: "locked", lockedAt: new Date() }).where(eq(puzzles.id, puzzleId));
    return "locked";
  });
}

/** Names of games by id, for dev tools. */
export async function gameNames(ids: readonly number[]): Promise<Map<number, { name: string; releaseYear: number }>> {
  if (!ids.length) return new Map();
  const rows = (await getDb().execute(
    sql`select id, name, release_year from loot_drop.games where id = any(${`{${ids.join(",")}}`}::int[])`,
  )) as unknown as { id: number; name: string; release_year: number }[];
  return new Map(rows.map((r) => [r.id, { name: r.name, releaseYear: r.release_year }]));
}
