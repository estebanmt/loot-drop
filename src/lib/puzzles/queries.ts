import { and, asc, between, eq, inArray, sql } from "drizzle-orm";

import type { GameMode } from "@/config/game";
import { getDb } from "@/db";
import type { Db } from "@/db/client";
import { gamePopularity, puzzleRooms, puzzles, qualified, runs } from "@/db/schema";

import type { FrozenRoom } from "./freeze";
import { dayLockPlan, lockDecision, lockRoom, type DayLockPlan } from "./lock";
import type { ExistingPuzzle } from "./upcoming";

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

// Written out in full: Drizzle leaves column names unqualified in a subquery, where "id" would mean runs.id.
const hasRunsSql = sql<boolean>`exists (select 1 from ${qualified("runs")} r where r.puzzle_id = ${qualified("puzzles")}.id)`;

/** Every puzzle from `from` to `to` (inclusive), both modes, with its rooms' category keys and whether it has runs. */
export async function listPuzzleSummaries(from: string, to: string): Promise<ExistingPuzzle[]> {
  const db = getDb();
  const rows = await db
    .select({
      id: puzzles.id,
      date: puzzles.date,
      mode: puzzles.mode,
      status: puzzles.status,
      source: puzzles.source,
      score: puzzles.score,
      hasRuns: hasRunsSql,
    })
    .from(puzzles)
    .where(between(puzzles.date, from, to))
    .orderBy(asc(puzzles.date), asc(puzzles.mode), asc(puzzles.id));
  if (!rows.length) return [];
  const rooms = await db
    .select({ puzzleId: puzzleRooms.puzzleId, categoryKey: puzzleRooms.categoryKey })
    .from(puzzleRooms)
    .where(
      inArray(
        puzzleRooms.puzzleId,
        rows.map((p) => p.id),
      ),
    )
    .orderBy(asc(puzzleRooms.puzzleId), asc(puzzleRooms.room));
  const keys = new Map<number, string[]>();
  for (const r of rooms) keys.set(r.puzzleId, [...(keys.get(r.puzzleId) ?? []), r.categoryKey]);
  return rows.map((p) => ({ ...p, hasRuns: Boolean(p.hasRuns), categoryKeys: keys.get(p.id) ?? [] }));
}

/**
 * Replaces a day's generator candidates (PLAN.md step 22) in one transaction: deletes the day's unplayed generator
 * candidates (approved, locked, admin-edited and played puzzles are never deleted) and stores the new ones, best
 * first. Returns the new ids. A transaction lock per day and mode makes two generations of the same day (the CLI,
 * the cron, an admin action's background regeneration) take turns, so the later one replaces the earlier one's
 * candidates instead of adding to them (step 23 found 10 candidates on a day after two overlapping regenerations).
 */
export async function replaceCandidates(input: {
  date: string;
  mode: GameMode;
  candidates: readonly { score: number; rooms: readonly FrozenRoom[] }[];
}): Promise<number[]> {
  return getDb().transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`loot_drop.candidates:${input.date}:${input.mode}`}))`);
    await tx
      .delete(puzzles)
      .where(
        and(
          eq(puzzles.date, input.date),
          eq(puzzles.mode, input.mode),
          eq(puzzles.status, "candidate"),
          eq(puzzles.source, "generator"),
          sql`not ${hasRunsSql}`,
        ),
      );
    const ids: number[] = [];
    for (const candidate of input.candidates) {
      const [{ id }] = await tx
        .insert(puzzles)
        .values({ date: input.date, mode: input.mode, status: "candidate", source: "generator", score: candidate.score })
        .returning({ id: puzzles.id });
      await tx.insert(puzzleRooms).values(candidate.rooms.map((room) => ({ ...room, puzzleId: id })));
      ids.push(id);
    }
    return ids;
  });
}

/** Whether anyone has played a puzzle. */
export async function puzzleHasRuns(puzzleId: number): Promise<boolean> {
  const [run] = await getDb().select({ id: runs.id }).from(runs).where(eq(runs.puzzleId, puzzleId)).limit(1);
  return Boolean(run);
}

/** Deletes a puzzle; `withRuns` first deletes its runs (the runs' foreign key refuses otherwise, D30). */
export async function deletePuzzle(puzzleId: number, { withRuns = false } = {}): Promise<void> {
  await getDb().transaction(async (tx) => {
    if (withRuns) await tx.delete(runs).where(eq(runs.puzzleId, puzzleId));
    await tx.delete(puzzles).where(eq(puzzles.id, puzzleId));
  });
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
  return getDb().transaction((tx) => lockPuzzleIn(tx, puzzleId));
}

/** `lockPuzzle` inside a transaction the caller holds (the day's settlement, step 24). */
async function lockPuzzleIn(tx: Tx, puzzleId: number): Promise<"locked" | "already-locked"> {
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
}

export interface DaySettlement {
  date: string;
  mode: GameMode;
  /** What the day needed (`dayLockPlan`), decided under the day's lock. */
  plan: DayLockPlan["action"];
  /** The day's effective puzzle, if it has one. */
  puzzleId: number | null;
  /** Set when this call approved the top candidate (source "auto"). */
  approved: number | null;
  /** Set when this call locked it. */
  locked: number | null;
  /** Whether the day is playable now. */
  playable: boolean;
}

/**
 * Brings a day to its playable state (spec §6.4, D15): approves its top candidate when nothing is chosen (as source
 * "auto") and, with `lock`, locks the chosen puzzle. One transaction under an advisory lock per day and mode, with the
 * day's rows held, so the nightly job, a duplicate cron delivery, two players' first requests and an admin approval
 * take turns: whoever comes second sees the first one's result and does nothing. Never for the browser tests' date
 * or a past day (`dayLockPlan` refuses).
 */
export async function settleDay(input: { date: string; mode: GameMode; today: string; lock: boolean }): Promise<DaySettlement> {
  const { date, mode, today, lock } = input;
  return getDb().transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`loot_drop.settle-day:${date}:${mode}`}))`);
    const day = await tx
      .select({ id: puzzles.id, date: puzzles.date, status: puzzles.status, score: puzzles.score })
      .from(puzzles)
      .where(and(eq(puzzles.date, date), eq(puzzles.mode, mode)))
      .orderBy(asc(puzzles.id))
      .for("update");
    const plan = dayLockPlan(day, date, today);
    const outcome: DaySettlement = { date, mode, plan: plan.action, puzzleId: null, approved: null, locked: null, playable: false };
    if (plan.action === "empty") return outcome;
    outcome.puzzleId = plan.puzzleId;
    if (plan.action === "none") return { ...outcome, playable: true };
    if (plan.action === "approve") {
      await tx
        .update(puzzles)
        .set({ status: "approved", approvedAt: new Date(), source: "auto" })
        .where(and(eq(puzzles.id, plan.puzzleId), eq(puzzles.status, "candidate")));
      outcome.approved = plan.puzzleId;
    }
    if (lock) {
      if ((await lockPuzzleIn(tx, plan.puzzleId)) === "locked") outcome.locked = plan.puzzleId;
      outcome.playable = true;
    }
    return outcome;
  });
}

/**
 * The best-known valid games of each room of some puzzles (current `game_popularity`, not a snapshot), for dev
 * tools: candidates have no popularity snapshot yet. Keyed `${puzzleId}:${room}`.
 */
export async function topGamesOfRooms(puzzleIds: readonly number[], count = 3): Promise<Map<string, string[]>> {
  if (!puzzleIds.length) return new Map();
  const rows = (await getDb().execute(sql`
    select pr.puzzle_id, pr.room, top.name
    from loot_drop.puzzle_rooms pr
    cross join lateral (
      select g.name, row_number() over (order by p.blended desc, g.id) as rank
      from loot_drop.games g join loot_drop.game_popularity p on p.game_id = g.id
      where g.id = any(pr.valid_game_ids)
      order by p.blended desc, g.id
      limit ${count}
    ) top
    where pr.puzzle_id = any(${`{${puzzleIds.join(",")}}`}::int[])
    order by pr.puzzle_id, pr.room, top.rank
  `)) as unknown as { puzzle_id: number; room: number; name: string }[];
  const top = new Map<string, string[]>();
  for (const r of rows) {
    const key = `${r.puzzle_id}:${r.room}`;
    top.set(key, [...(top.get(key) ?? []), r.name]);
  }
  return top;
}

/** Names of games by id, for dev tools. */
export async function gameNames(ids: readonly number[]): Promise<Map<number, { name: string; releaseYear: number }>> {
  if (!ids.length) return new Map();
  const rows = (await getDb().execute(
    sql`select id, name, release_year from loot_drop.games where id = any(${`{${ids.join(",")}}`}::int[])`,
  )) as unknown as { id: number; name: string; release_year: number }[];
  return new Map(rows.map((r) => [r.id, { name: r.name, releaseYear: r.release_year }]));
}
