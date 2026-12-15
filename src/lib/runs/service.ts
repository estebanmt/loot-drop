import { and, asc, count, eq, inArray } from "drizzle-orm";

import type { GameMode } from "@/config/game";
import type { LookId } from "@/lib/character/looks";
import { getDb } from "@/db";
import type { Db } from "@/db/client";
import { acceptedAnswers, answerReports, games, guesses, puzzleRooms, puzzles, runRooms, runs } from "@/db/schema";
import { datePlayable } from "@/lib/dev/date-override";
import { fallbackAllowed } from "@/lib/puzzles/lock";
import { settleDay } from "@/lib/puzzles/queries";
import { tierForPopularity, type Tier } from "@/lib/rarity/tiers";
import { bossOutcome } from "@/lib/scoring/boss";
import { gsForTier } from "@/lib/scoring/gs";

import { checkReport, chooseReveal, runResult, withAccepted, type ReportInput, type RevealPicks, type RunResult } from "./result";
import { checkGuess, checkStart, currentRoom, expiredRooms, judgeGuess, RunRuleError } from "./rules";
import { answerView, publicPuzzle, runView, type AnswerView, type PublicPuzzle, type PuzzleRoomNames, type RunView, type StoredRoom } from "./views";

/**
 * The server side of a run (PLAN.md step 8). Every rule is enforced here or in `rules.ts`; the browser only
 * ever receives `views.ts` shapes. Errors are `RunRuleError`s carrying their HTTP status.
 */

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type Conn = Db | Tx;

const notFound = (code: string, message: string) => new RunRuleError(code, message, 404);

/** The locked puzzle of a day and mode (only locked puzzles are playable, D13). */
async function lockedPuzzle(conn: Conn, date: string, mode: GameMode) {
  const [puzzle] = await conn
    .select()
    .from(puzzles)
    .where(and(eq(puzzles.date, date), eq(puzzles.mode, mode), eq(puzzles.status, "locked")));
  if (!puzzle) throw notFound("no_puzzle", `No ${mode} puzzle is ready for ${date}`);
  return puzzle;
}

/**
 * The on-request fallback (D15): when today's puzzle isn't locked (the nightly job missed it), the first request locks
 * the day's chosen puzzle, or approves and locks its top candidate, under the day's advisory lock (`settleDay`), so
 * two players' requests can't both lock; the second waits a moment and finds it locked. Only today (never a dev
 * `?date=` day or the browser tests' date). Without any puzzle the request still answers "no puzzle".
 * Returns whether it made the day playable, so the caller tries once more.
 */
async function lockTodayOnRequest(date: string, mode: GameMode): Promise<boolean> {
  if (!fallbackAllowed(date)) return false;
  const settled = await settleDay({ date, mode, today: date, lock: true });
  if (settled.locked !== null) console.warn(`[fallback] locked ${mode} ${date} on request (puzzle ${settled.locked}, ${settled.plan})`);
  return settled.playable;
}

/** Runs `fn`; when it finds no locked puzzle and the fallback makes the day playable, runs it once more. */
async function withFallback<T>(date: string, mode: GameMode, fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    if (!(error instanceof RunRuleError && error.code === "no_puzzle")) throw error;
    if (!(await lockTodayOnRequest(date, mode))) throw error;
    return fn();
  }
}

export async function getPublicPuzzle(date: string, mode: GameMode): Promise<PublicPuzzle> {
  await withFallback(date, mode, () => lockedPuzzle(getDb(), date, mode));
  return publicPuzzle({ date, mode });
}

/** A run, only for its own player (another player's run id answers "not found"). */
async function ownRun(conn: Conn, runId: string, playerId: string, lock = false) {
  const query = conn
    .select()
    .from(runs)
    .where(and(eq(runs.id, runId), eq(runs.playerId, playerId)));
  const [run] = lock ? await query.for("update") : await query;
  if (!run) throw notFound("run_not_found", "No such run for this player");
  return run;
}

/** A run's started rooms, with the name of each correct room's game. */
type LoadedRoom = StoredRoom & { gameName: string | null } & Omit<PuzzleRoomNames, "room">;

async function storedRooms(conn: Conn, run: typeof runs.$inferSelect): Promise<LoadedRoom[]> {
  const rows = await conn
    .select({ room: runRooms, gameName: games.name, nameEsCl: puzzleRooms.nameEsCl, nameEn: puzzleRooms.nameEn })
    .from(runRooms)
    .innerJoin(puzzleRooms, and(eq(puzzleRooms.puzzleId, run.puzzleId), eq(puzzleRooms.room, runRooms.room)))
    .leftJoin(games, eq(games.id, runRooms.gameId))
    .where(eq(runRooms.runId, run.id))
    .orderBy(asc(runRooms.room));
  return rows.map(({ room: r, gameName, nameEsCl, nameEn }) => ({
    room: r.room,
    startedAtMs: r.startedAt.getTime(),
    wrongGuesses: r.wrongGuesses,
    result: r.result,
    gameId: r.gameId,
    tier: r.tier,
    gs: r.gs,
    gameName,
    nameEsCl,
    nameEn,
  }));
}

/**
 * Lazy expiry and completion: rooms whose deadline passed without a result become timeouts, and a run whose
 * 7 rooms are resolved gets its total GS and boss outcome. Returns the up-to-date rooms.
 */
async function settle(
  tx: Tx,
  run: typeof runs.$inferSelect,
  nowMs: number,
  loaded?: LoadedRoom[],
): Promise<LoadedRoom[]> {
  let rooms = loaded ?? (await storedRooms(tx, run));
  const expired = expiredRooms(rooms, run.mode, nowMs);
  if (expired.length) {
    await tx
      .update(runRooms)
      .set({ result: "timeout", resolvedAt: new Date(nowMs) })
      .where(and(eq(runRooms.runId, run.id), inArray(runRooms.room, expired)));
    rooms = rooms.map((r) => (expired.includes(r.room) ? { ...r, result: "timeout" } : r));
  }
  if (currentRoom(rooms) === null && !run.finishedAt) {
    const totalGs = rooms.reduce((sum, r) => sum + r.gs, 0);
    const boss = bossOutcome(totalGs, run.mode, run.date);
    await tx
      .update(runs)
      .set({ finishedAt: new Date(nowMs), totalGs, bossWon: boss.won })
      .where(eq(runs.id, run.id));
    run.finishedAt = new Date(nowMs);
  }
  return rooms;
}

function view(run: typeof runs.$inferSelect, rooms: LoadedRoom[]): RunView {
  const names = new Map<number, string>();
  for (const r of rooms) if (r.gameId !== null && r.gameName !== null) names.set(r.gameId, r.gameName);
  const finished = currentRoom(rooms) === null;
  const totalGs = rooms.reduce((sum, r) => sum + r.gs, 0);
  return runView({
    runId: run.id,
    date: run.date,
    mode: run.mode,
    look: run.look,
    rooms,
    gameNames: names,
    roomNames: rooms.map((r) => ({ room: r.room, nameEsCl: r.nameEsCl, nameEn: r.nameEn })),
    boss: finished ? bossOutcome(totalGs, run.mode, run.date) : undefined,
  });
}

/** Creates the player's run of the day's puzzle, or returns the existing one (one per player, mode and day). */
type RunCreate = { playerId: string; mode: GameMode; look: LookId; date: string };

export async function createOrResumeRun(input: RunCreate): Promise<RunView> {
  return withFallback(input.date, input.mode, () => createOrResume(input));
}

/**
 * Today's run for this player and mode, created with `look` (the character, step 28) or resumed. Resuming a run whose
 * room 1 hasn't started yet takes the new look (the player went home and chose another before entering); once room 1
 * has started the run's character never changes.
 */
function createOrResume(input: RunCreate): Promise<RunView> {
  return getDb().transaction(async (tx) => {
    const puzzle = await lockedPuzzle(tx, input.date, input.mode);
    await tx
      .insert(runs)
      .values({ puzzleId: puzzle.id, playerId: input.playerId, mode: input.mode, date: input.date, look: input.look })
      .onConflictDoNothing({ target: [runs.puzzleId, runs.playerId] });
    const [run] = await tx
      .select()
      .from(runs)
      .where(and(eq(runs.puzzleId, puzzle.id), eq(runs.playerId, input.playerId)))
      .for("update");
    const rooms = await settle(tx, run, Date.now());
    if (run.look !== input.look && rooms.length === 0) {
      await tx.update(runs).set({ look: input.look }).where(eq(runs.id, run.id));
      run.look = input.look;
    }
    return view(run, rooms);
  });
}

export async function getRun(runId: string, playerId: string): Promise<RunView> {
  return getDb().transaction(async (tx) => {
    const run = await ownRun(tx, runId, playerId, true);
    return view(run, await settle(tx, run, Date.now()));
  });
}

/**
 * Records the server start of a room's input (D14). Rooms go in order; starting the open room again keeps
 * its first start, so a reload never resets the timer. In production only today's runs can start rooms.
 */
export async function startRoom(runId: string, playerId: string, room: number): Promise<RunView> {
  return getDb().transaction(async (tx) => {
    const run = await ownRun(tx, runId, playerId, true);
    const rooms = await settle(tx, run, Date.now());
    if (checkStart(rooms, room) === "start") {
      if (!datePlayable(run.date)) throw new RunRuleError("puzzle_over", "This puzzle's day is over");
      await tx.insert(runRooms).values({ runId, room }).onConflictDoNothing();
    }
    return view(run, await storedRooms(tx, run));
  });
}

export type AnswerResult = AnswerView;

/** Judges a guess (spec §7): order, attempts and the deadline with grace are all checked here; games may be reused (D33). */
export async function submitAnswer(input: {
  runId: string;
  playerId: string;
  room: number;
  gameId: number;
  attempt: number;
  elapsedMs: number | null;
}): Promise<AnswerResult> {
  return getDb().transaction(async (tx) => {
    const nowMs = Date.now();
    const run = await ownRun(tx, input.runId, input.playerId, true);
    const rooms = await settle(tx, run, nowMs);
    // A late answer is a timeout (the room may have just been expired by `settle`).
    if (rooms.find((r) => r.room === input.room)?.result === "timeout") {
      return answerView({ kind: "timeout" }, view(run, rooms));
    }

    // Independent lookups, pipelined on the transaction's connection.
    const [[game], guessed, [puzzleRoom], [accepted]] = await Promise.all([
      tx.select({ id: games.id, name: games.name }).from(games).where(eq(games.id, input.gameId)),
      tx
        .select({ gameId: guesses.gameId })
        .from(guesses)
        .where(and(eq(guesses.runId, run.id), eq(guesses.room, input.room))),
      tx
        .select({ validGameIds: puzzleRooms.validGameIds, popularity: puzzleRooms.popularity, cutoffs: puzzleRooms.cutoffs })
        .from(puzzleRooms)
        .where(and(eq(puzzleRooms.puzzleId, run.puzzleId), eq(puzzleRooms.room, input.room))),
      // A game an approved answer report made valid in this room (step 23), with the popularity it was accepted at.
      tx
        .select({ popularity: acceptedAnswers.popularity })
        .from(acceptedAnswers)
        .where(
          and(eq(acceptedAnswers.puzzleId, run.puzzleId), eq(acceptedAnswers.room, input.room), eq(acceptedAnswers.gameId, input.gameId)),
        ),
    ]);
    if (!game) throw new RunRuleError("unknown_game", `No game ${input.gameId} in the catalogue`, 400);
    const state = checkGuess(rooms, input.room, input.gameId, input.attempt, guessed.map((g) => g.gameId));
    const index = binarySearch(puzzleRoom.validGameIds, input.gameId);
    const valid = index >= 0 || accepted !== undefined;
    const popularity = index >= 0 ? puzzleRoom.popularity![index] : (accepted?.popularity ?? 0);
    const outcome = judgeGuess({
      mode: run.mode,
      startedAtMs: state.startedAtMs,
      nowMs,
      wrongGuesses: state.wrongGuesses,
      valid,
    });

    const tier: Tier | null = outcome === "correct" ? tierForPopularity(popularity, puzzleRoom.cutoffs!) : null;
    const updated: LoadedRoom =
      outcome === "correct"
        ? { ...state, result: "correct", gameId: game.id, gameName: game.name, tier, gs: gsForTier(tier) }
        : outcome === "retry"
          ? { ...state, wrongGuesses: state.wrongGuesses + 1 }
          : { ...state, result: outcome, wrongGuesses: state.wrongGuesses + (outcome === "wrong" ? 1 : 0) };
    const { result, wrongGuesses, gameId, gs } = updated;
    await Promise.all([
      tx.insert(guesses).values({
        runId: run.id,
        room: input.room,
        gameId: input.gameId,
        attempt: input.attempt,
        valid: outcome === "correct",
        outcome,
        clientElapsedMs: input.elapsedMs,
        serverElapsedMs: nowMs - state.startedAtMs,
      }),
      tx
        .update(runRooms)
        .set({ result, wrongGuesses, gameId, tier: updated.tier, gs, resolvedAt: result ? new Date(nowMs) : null })
        .where(and(eq(runRooms.runId, run.id), eq(runRooms.room, input.room))),
    ]);

    const rest = rooms.map((r) => (r.room === input.room ? updated : r));
    const after = view(run, await settle(tx, run, nowMs, rest));
    return answerView(tier ? { kind: "correct", tier, gs: gsForTier(tier), room: input.room, gameName: game.name } : { kind: outcome as "retry" | "wrong" | "timeout" }, after);
  });
}

/**
 * The client's timer ran out (or the player gave up): the open room becomes an empty slot. Resolving an
 * already resolved room changes nothing.
 */
export async function timeoutRoom(runId: string, playerId: string, room: number): Promise<RunView> {
  return getDb().transaction(async (tx) => {
    const nowMs = Date.now();
    const run = await ownRun(tx, runId, playerId, true);
    const rooms = await settle(tx, run, nowMs);
    const state = rooms.find((r) => r.room === room);
    if (!state) throw new RunRuleError("room_not_started", `Room ${room} hasn't started`);
    if (state.result === null) {
      await tx
        .update(runRooms)
        .set({ result: "timeout", resolvedAt: new Date(nowMs) })
        .where(and(eq(runRooms.runId, runId), eq(runRooms.room, room)));
    }
    return view(run, await settle(tx, run, nowMs));
  });
}

/**
 * The result screen's data (spec §8, PLAN.md step 19), only for a finished run: each room's guesses and its reveal,
 * from the frozen popularity order or, once enough players answered the room, from their answers.
 */
export async function getRunResult(runId: string, playerId: string): Promise<RunResult> {
  return getDb().transaction(async (tx) => {
    const run = await ownRun(tx, runId, playerId, true);
    const rooms = await settle(tx, run, Date.now());
    if (currentRoom(rooms) !== null) throw new RunRuleError("run_not_finished", "The run isn't finished yet", 409);

    const [frozen, runGuesses, answered, reports, accepted] = await Promise.all([
      tx
        .select({ room: puzzleRooms.room, validGameIds: puzzleRooms.validGameIds, popularity: puzzleRooms.popularity, cutoffs: puzzleRooms.cutoffs })
        .from(puzzleRooms)
        .where(eq(puzzleRooms.puzzleId, run.puzzleId)),
      tx
        .select({ room: guesses.room, gameId: guesses.gameId, outcome: guesses.outcome })
        .from(guesses)
        .where(eq(guesses.runId, run.id))
        .orderBy(asc(guesses.id)),
      // How many players named each game in each room of this puzzle (one correct answer per run and room).
      tx
        .select({ room: guesses.room, gameId: guesses.gameId, n: count() })
        .from(guesses)
        .innerJoin(runs, eq(runs.id, guesses.runId))
        .where(and(eq(runs.puzzleId, run.puzzleId), eq(guesses.valid, true)))
        .groupBy(guesses.room, guesses.gameId),
      tx.select({ room: answerReports.room, gameId: answerReports.gameId }).from(answerReports).where(eq(answerReports.runId, run.id)),
      tx
        .select({ room: acceptedAnswers.room, gameId: acceptedAnswers.gameId, popularity: acceptedAnswers.popularity })
        .from(acceptedAnswers)
        .where(eq(acceptedAnswers.puzzleId, run.puzzleId)),
    ]);

    const reveals = new Map<number, RevealPicks>();
    for (const f of frozen) {
      const answers = new Map(answered.filter((a) => a.room === f.room).map((a) => [a.gameId, a.n]));
      const room = withAccepted(
        { validGameIds: f.validGameIds, popularity: f.popularity!, cutoffs: f.cutoffs! },
        accepted.filter((a) => a.room === f.room),
      );
      reveals.set(f.room, chooseReveal(room, answers));
    }
    const ids = new Set<number>(runGuesses.map((g) => g.gameId));
    for (const r of rooms) if (r.gameId !== null) ids.add(r.gameId);
    for (const p of reveals.values()) for (const g of [...p.common, ...p.rarest]) ids.add(g.gameId);
    const names = new Map(
      (await tx.select({ id: games.id, name: games.name }).from(games).where(inArray(games.id, [...ids]))).map((g) => [g.id, g.name]),
    );

    return runResult({
      runId: run.id,
      date: run.date,
      mode: run.mode,
      look: run.look,
      rooms,
      guesses: runGuesses,
      reveals,
      names,
      reported: new Set(reports.map((r) => `${r.room}:${r.gameId}`)),
    });
  });
}

/**
 * "Creo que era correcta" (spec §7): files a report for a guess the run had judged wrong. Reporting the same
 * guess again changes nothing. The admin page (step 23) approves or rejects it.
 */
export async function reportAnswer(input: ReportInput): Promise<{ reported: true }> {
  const db = getDb();
  const run = await ownRun(db, input.runId, input.playerId);
  const runGuesses = await db
    .select({ room: guesses.room, gameId: guesses.gameId, outcome: guesses.outcome })
    .from(guesses)
    .where(and(eq(guesses.runId, run.id), eq(guesses.room, input.room)));
  checkReport(run.finishedAt !== null, runGuesses, input.room, input.gameId);
  await db
    .insert(answerReports)
    .values({ runId: run.id, puzzleId: run.puzzleId, room: input.room, gameId: input.gameId })
    .onConflictDoNothing({ target: [answerReports.runId, answerReports.room, answerReports.gameId] });
  return { reported: true };
}

/** Dev only: deletes a player's run of a day's puzzle so it can be played again (spec §11). */
export async function resetRun(playerId: string, mode: GameMode, date: string): Promise<boolean> {
  const db = getDb();
  const puzzle = await lockedPuzzle(db, date, mode);
  const deleted = await db
    .delete(runs)
    .where(and(eq(runs.puzzleId, puzzle.id), eq(runs.playerId, playerId)))
    .returning({ id: runs.id });
  return deleted.length > 0;
}

/** Index of `value` in an ascending array, or -1. */
export function binarySearch(sorted: readonly number[], value: number): number {
  let lo = 0;
  let hi = sorted.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >>> 1;
    if (sorted[mid] === value) return mid;
    if (sorted[mid] < value) lo = mid + 1;
    else hi = mid - 1;
  }
  return -1;
}

