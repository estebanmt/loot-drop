import { and, asc, desc, eq, gte, inArray, sql } from "drizzle-orm";

import { GAME_CONFIG, type GameMode } from "@/config/game";
import { getDb } from "@/db";
import type { Db } from "@/db/client";
import { acceptedAnswers, answerReports, gamePopularity, games, puzzleRooms, puzzles, qualified } from "@/db/schema";
import { loadSnapshot } from "@/lib/categories/load";
import { snapshotAsOf, type CatalogueSnapshot } from "@/lib/categories/snapshot";
import { buildCategories, type Category } from "@/lib/categories/templates";
import { addDays, puzzleDateAt } from "@/lib/puzzles/day";
import { easeOf, freezeRoom } from "@/lib/puzzles/freeze";
import { generateUpcoming, topGames } from "@/lib/puzzles/generate-upcoming";
import { daysBetween, scoredRoom, scoreRun, type ScoreBreakdown } from "@/lib/puzzles/generator";
import { listPuzzleSummaries, topGamesOfRooms } from "@/lib/puzzles/queries";
import { cooldownReachDays, neighboursFor, type ExistingPuzzle } from "@/lib/puzzles/upcoming";
import { tierForPopularity, TIERS, type Tier, type TierCutoffs } from "@/lib/rarity/tiers";

import type { RegenerationRequest } from "./regeneration-queue";
import { checkReroll, rerollOptions, roomCategory, type RerollContext } from "./reroll";
import {
  AdminError,
  approvalPlan,
  assertAllowed,
  effectiveChanged,
  effectivePuzzle,
  reportDecision,
  validateRoomName,
  type AdminPuzzle,
} from "./rules";
import { summariseDay, type DaySummary } from "./tuning";

/**
 * The admin page's reads and writes (PLAN.md step 23). Every write checks `rules.ts` inside a transaction that
 * holds the day's puzzle rows, so two tabs can't approve two puzzles of one day; the triggers of D30 and migration
 * 0008 refuse anything that would still change a locked puzzle.
 */

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type Conn = Db | Tx;

export const adminToday = (now: Date = new Date()) => puzzleDateAt(now);

// Written out in full: Drizzle leaves column names unqualified in a subquery, where "id" would mean runs.id.
const hasRuns = sql<boolean>`exists (select 1 from ${qualified("runs")} r where r.puzzle_id = ${qualified("puzzles")}.id)`;

interface DayPuzzle extends AdminPuzzle {
  categoryKeys: string[];
}

/** A day's puzzles of one mode with their rooms' keys; `lock` holds the rows until the transaction ends. */
async function dayPuzzles(conn: Conn, date: string, mode: GameMode, lock = false): Promise<DayPuzzle[]> {
  const query = conn
    .select({
      id: puzzles.id,
      date: puzzles.date,
      mode: puzzles.mode,
      status: puzzles.status,
      source: puzzles.source,
      score: puzzles.score,
      hasRuns,
    })
    .from(puzzles)
    .where(and(eq(puzzles.date, date), eq(puzzles.mode, mode)))
    .orderBy(asc(puzzles.id));
  const rows = lock ? await query.for("update") : await query;
  if (!rows.length) return [];
  const rooms = await conn
    .select({ puzzleId: puzzleRooms.puzzleId, categoryKey: puzzleRooms.categoryKey })
    .from(puzzleRooms)
    .where(
      inArray(
        puzzleRooms.puzzleId,
        rows.map((r) => r.id),
      ),
    )
    .orderBy(asc(puzzleRooms.puzzleId), asc(puzzleRooms.room));
  return rows.map((r) => ({
    ...r,
    hasRuns: Boolean(r.hasRuns),
    categoryKeys: rooms.filter((x) => x.puzzleId === r.id).map((x) => x.categoryKey),
  }));
}

/** The puzzle and its day (same date and mode), rows held. */
async function puzzleAndDay(tx: Tx, puzzleId: number): Promise<{ puzzle: DayPuzzle; day: DayPuzzle[] }> {
  const [row] = await tx.select({ date: puzzles.date, mode: puzzles.mode }).from(puzzles).where(eq(puzzles.id, puzzleId));
  if (!row) throw new AdminError("not_found", `Puzzle ${puzzleId} no longer exists (the generator may have replaced it).`);
  const day = await dayPuzzles(tx, row.date, row.mode, true);
  const puzzle = day.find((p) => p.id === puzzleId);
  if (!puzzle) throw new AdminError("not_found", `Puzzle ${puzzleId} no longer exists.`);
  return { puzzle, day };
}

const effectiveKeys = (day: readonly DayPuzzle[]) => effectivePuzzle(day)?.categoryKeys ?? null;

// ─── Regenerating later days ─────────────────────────────────────────────────

/**
 * The days after `date`, up to the generator's horizon (today + `daysAhead`), whose candidates were drawn against
 * the day's old effective puzzle (D54): null when the effective puzzle didn't change or no day is left. The action
 * queues it (`regeneration-queue.ts`) instead of waiting for it.
 */
async function afterChange(date: string, mode: GameMode, before: string[] | null, today: string): Promise<RegenerationRequest | null> {
  const after = effectiveKeys(await dayPuzzles(getDb(), date, mode));
  if (!effectiveChanged(before, after)) return null;
  const from = addDays(date, 1);
  const to = addDays(today, GAME_CONFIG.generator.daysAhead);
  return from > to ? null : { mode, from, to };
}

/**
 * New candidates for a request's days (D54). Days with a chosen puzzle keep it and get new candidates too;
 * admin-edited candidates and anything played are never replaced (D57). Returns how many days got candidates.
 */
export async function regenerate(request: RegenerationRequest): Promise<number> {
  const { plans } = await generateUpcoming({
    from: request.from,
    days: daysBetween(request.from, request.to) + 1,
    modes: [request.mode],
    dryRun: false,
  });
  return plans.filter((p) => p.candidates.length).length;
}

export interface ActionOutcome {
  message: string;
  /** Later days to regenerate in the background, if the change moved the day's effective puzzle. */
  regenerate: RegenerationRequest | null;
}

const regenNote = (r: RegenerationRequest | null) =>
  r ? ` Regenerating the later days (${r.from} … ${r.to}) in the background: the page updates when it's done.` : "";

// ─── Approve, send back, discard ─────────────────────────────────────────────

/**
 * Approves a candidate (D56: a status change, its rooms are already frozen; the cron locks it, step 24). The
 * day's approved puzzle, if any, goes back to the candidates.
 */
export async function approvePuzzle(puzzleId: number, today = adminToday()): Promise<ActionOutcome> {
  const { date, mode, before, replaced } = await getDb().transaction(async (tx) => {
    const { puzzle, day } = await puzzleAndDay(tx, puzzleId);
    const plan = approvalPlan(puzzle, day, today);
    if (plan.unapprove !== null) {
      await tx.update(puzzles).set({ status: "candidate", approvedAt: null }).where(eq(puzzles.id, plan.unapprove));
    }
    await tx.update(puzzles).set({ status: "approved", approvedAt: new Date() }).where(eq(puzzles.id, puzzleId));
    return { date: puzzle.date, mode: puzzle.mode, before: effectiveKeys(day), replaced: plan.unapprove };
  });
  const regenerate = await afterChange(date, mode, before, today);
  const swap = replaced !== null ? ` Puzzle ${replaced} went back to the candidates.` : "";
  return { message: `Approved puzzle ${puzzleId} for ${date} (${mode}).${swap}${regenNote(regenerate)}`, regenerate };
}

/** Sends an approved puzzle that isn't locked back to the candidates. */
export async function unapprovePuzzle(puzzleId: number, today = adminToday()): Promise<ActionOutcome> {
  const { date, mode, before } = await getDb().transaction(async (tx) => {
    const { puzzle, day } = await puzzleAndDay(tx, puzzleId);
    assertAllowed("unapprove", puzzle, today);
    await tx.update(puzzles).set({ status: "candidate", approvedAt: null }).where(eq(puzzles.id, puzzleId));
    return { date: puzzle.date, mode: puzzle.mode, before: effectiveKeys(day) };
  });
  const regenerate = await afterChange(date, mode, before, today);
  return { message: `Puzzle ${puzzleId} is a candidate again.${regenNote(regenerate)}`, regenerate };
}

/** Deletes a locked sample puzzle nobody played, so one of the day's candidates can take its place. */
export async function discardPuzzle(puzzleId: number, today = adminToday()): Promise<ActionOutcome> {
  const { date, mode, before } = await getDb().transaction(async (tx) => {
    const { puzzle, day } = await puzzleAndDay(tx, puzzleId);
    assertAllowed("discard", puzzle, today);
    // The runs' foreign key (restrict) refuses too if a run sneaked in since the check.
    await tx.delete(puzzles).where(and(eq(puzzles.id, puzzleId), sql`not ${hasRuns}`));
    return { date: puzzle.date, mode: puzzle.mode, before: effectiveKeys(day) };
  });
  const regenerate = await afterChange(date, mode, before, today);
  return { message: `Discarded sample puzzle ${puzzleId} (${date}, ${mode}).${regenNote(regenerate)}`, regenerate };
}

// ─── Room names ──────────────────────────────────────────────────────────────

/** Renames a room in both languages (either may be unchanged). Allowed on locked puzzles (D30). */
export async function renameRoom(
  puzzleId: number,
  room: number,
  names: { nameEsCl: unknown; nameEn: unknown },
  today = adminToday(),
): Promise<ActionOutcome> {
  return getDb().transaction(async (tx) => {
    const { puzzle } = await puzzleAndDay(tx, puzzleId);
    assertAllowed("rename", puzzle, today);
    const rooms = await tx.select().from(puzzleRooms).where(eq(puzzleRooms.puzzleId, puzzleId));
    const target = rooms.find((r) => r.room === room);
    if (!target) throw new AdminError("not_found", `Puzzle ${puzzleId} has no room ${room}.`);
    const others = rooms.filter((r) => r.room !== room);
    const es = validateRoomName(names.nameEsCl, others.map((r) => r.nameEsCl));
    if ("error" in es) throw new AdminError("bad_name", `Spanish name: ${es.error}`);
    const en = validateRoomName(names.nameEn, others.map((r) => r.nameEn));
    if ("error" in en) throw new AdminError("bad_name", `English name: ${en.error}`);
    if (es.name === target.nameEsCl && en.name === target.nameEn) return { message: "Nothing changed.", regenerate: null };
    await tx
      .update(puzzleRooms)
      .set({ nameEsCl: es.name, nameEn: en.name })
      .where(and(eq(puzzleRooms.puzzleId, puzzleId), eq(puzzleRooms.room, room)));
    return { message: `Renamed room ${room} of puzzle ${puzzleId}.`, regenerate: null };
  });
}

// ─── Reroll ──────────────────────────────────────────────────────────────────

interface Built {
  snapshot: CatalogueSnapshot;
  byMode: Record<GameMode, Category[]>;
  byKey: Record<GameMode, Map<string, Category>>;
  indexById: Map<number, number>;
}

/**
 * The category engine's output for a date, kept for a few minutes on this server instance: the options and the
 * apply that follows them (a few seconds each to build) usually land on the same instance. One date at a time.
 */
let builtCache: { date: string; at: number; built: Promise<Built> } | undefined;
const BUILT_TTL_MS = 10 * 60_000;

function builtFor(date: string): Promise<Built> {
  if (builtCache && builtCache.date === date && Date.now() - builtCache.at < BUILT_TTL_MS) return builtCache.built;
  const built = (async () => {
    const snapshot = snapshotAsOf(await loadSnapshot(date), date);
    const { categories } = buildCategories(snapshot, date);
    return {
      snapshot,
      byMode: categories,
      byKey: {
        normal: new Map(categories.normal.map((c) => [c.key, c])),
        hardcore: new Map(categories.hardcore.map((c) => [c.key, c])),
      },
      indexById: new Map(snapshot.games.map((g, i) => [g.id, i])),
    };
  })();
  builtCache = { date, at: Date.now(), built };
  built.catch(() => {
    if (builtCache?.built === built) builtCache = undefined;
  });
  return built;
}

async function rerollContext(conn: Conn, puzzle: AdminPuzzle, room: number): Promise<{ context: RerollContext; built: Built }> {
  const reach = cooldownReachDays(puzzle.mode);
  const [built, stored, nearby] = await Promise.all([
    builtFor(puzzle.date),
    conn.select().from(puzzleRooms).where(eq(puzzleRooms.puzzleId, puzzle.id)).orderBy(asc(puzzleRooms.room)),
    listPuzzleSummaries(addDays(puzzle.date, -reach), addDays(puzzle.date, reach)),
  ]);
  if (!stored.some((r) => r.room === room)) throw new AdminError("not_found", `Puzzle ${puzzle.id} has no room ${room}.`);
  const size = built.snapshot.games.length;
  const rooms = stored.map((r) => roomCategory(r, built.byKey[puzzle.mode], built.indexById, size, puzzle.mode));
  return {
    built,
    context: {
      categories: built.byMode[puzzle.mode],
      rooms,
      room,
      mode: puzzle.mode,
      date: puzzle.date,
      neighbours: neighboursFor(puzzle.date, puzzle.mode, nearby, new Map()),
    },
  };
}

export interface RerollChoice {
  categoryKey: string;
  nameEsCl: string;
  nameEn: string;
  totalGames: number;
  eligibleGames: number;
  topQuartileGames: number;
  ease: number;
  topGames: string[];
  breakdown: ScoreBreakdown;
}

/** A few rooms that could replace `room` (seeded per page), with the score the puzzle would get. */
export async function rerollRoomOptions(
  puzzleId: number,
  room: number,
  page: number,
  today = adminToday(),
): Promise<{ options: RerollChoice[]; poolSize: number; currentScore: number }> {
  const db = getDb();
  const puzzle = await onePuzzle(db, puzzleId);
  assertAllowed("reroll", puzzle, today);
  const { context, built } = await rerollContext(db, puzzle, room);
  const { options, poolSize } = rerollOptions(context, page);
  return {
    poolSize,
    currentScore: scoreRun(context.rooms.map(scoredRoom), puzzle.mode).score,
    options: options.map(({ category: c, breakdown }) => ({
      categoryKey: c.key,
      nameEsCl: c.names["es-CL"],
      nameEn: c.names.en,
      totalGames: c.stats.total,
      eligibleGames: c.stats.eligible,
      topQuartileGames: c.stats.topQuartile,
      ease: easeOf(c, built.snapshot.games),
      topGames: topGames(c, built.snapshot.games),
      breakdown,
    })),
  };
}

async function onePuzzle(conn: Conn, puzzleId: number): Promise<DayPuzzle> {
  const [row] = await conn.select({ date: puzzles.date, mode: puzzles.mode }).from(puzzles).where(eq(puzzles.id, puzzleId));
  const puzzle = row && (await dayPuzzles(conn, row.date, row.mode)).find((p) => p.id === puzzleId);
  if (!puzzle) throw new AdminError("not_found", `Puzzle ${puzzleId} no longer exists (the generator may have replaced it).`);
  return puzzle;
}

/**
 * Replaces a room with `categoryKey`, checked again against the run rules, variety and cooldown, frozen as of the
 * puzzle's date (D17, D56). The other rooms stay; the score is recomputed. A generator puzzle becomes an "admin"
 * one, so reruns of the generator keep the edit even if it goes back to the candidates (D57).
 */
export async function applyReroll(puzzleId: number, room: number, categoryKey: string, today = adminToday()): Promise<ActionOutcome> {
  const db = getDb();
  const first = await onePuzzle(db, puzzleId);
  assertAllowed("reroll", first, today);
  // Built outside the transaction (seconds); checked again inside it against the rows as they are then.
  await builtFor(first.date);

  const { date, mode, before, name } = await db.transaction(async (tx) => {
    const { puzzle, day } = await puzzleAndDay(tx, puzzleId);
    assertAllowed("reroll", puzzle, today);
    const { context, built } = await rerollContext(tx, puzzle, room);
    const choice = checkReroll(context, categoryKey);
    if ("error" in choice) throw new AdminError("reroll_refused", choice.error);
    const frozen = freezeRoom(choice, room, built.snapshot.games);
    await tx
      .update(puzzleRooms)
      .set(frozen)
      .where(and(eq(puzzleRooms.puzzleId, puzzleId), eq(puzzleRooms.room, room)));
    const rows = await tx.select().from(puzzleRooms).where(eq(puzzleRooms.puzzleId, puzzleId)).orderBy(asc(puzzleRooms.room));
    await tx
      .update(puzzles)
      .set({
        score: scoreRun(rows, puzzle.mode).score,
        source: puzzle.source === "generator" ? "admin" : puzzle.source,
      })
      .where(eq(puzzles.id, puzzleId));
    return { date: puzzle.date, mode: puzzle.mode, before: effectiveKeys(day), name: frozen.nameEn };
  });
  const regenerate = await afterChange(date, mode, before, today);
  return { message: `Room ${room} of puzzle ${puzzleId} is now “${name}”.${regenNote(regenerate)}`, regenerate };
}

// ─── The puzzles page ────────────────────────────────────────────────────────

export interface AdminRoom {
  room: number;
  categoryKey: string;
  nameEsCl: string;
  nameEn: string;
  totalGames: number;
  eligibleGames: number;
  topQuartileGames: number;
  ease: number;
  topGames: string[];
  /** Locked rooms: games per tier at the snapshot. */
  tierCounts: Record<Tier, number> | null;
  /** Games accepted from reports (locked rooms). */
  accepted: number;
}

export interface AdminDayPuzzle extends AdminPuzzle {
  rooms: AdminRoom[];
  approvedAt: Date | null;
  lockedAt: Date | null;
}

/** Every puzzle of a day and mode, rooms first to last, with their best-known games. */
export async function adminDay(date: string, mode: GameMode): Promise<AdminDayPuzzle[]> {
  const db = getDb();
  const rows = await db
    .select({
      id: puzzles.id,
      date: puzzles.date,
      mode: puzzles.mode,
      status: puzzles.status,
      source: puzzles.source,
      score: puzzles.score,
      approvedAt: puzzles.approvedAt,
      lockedAt: puzzles.lockedAt,
      hasRuns,
    })
    .from(puzzles)
    .where(and(eq(puzzles.date, date), eq(puzzles.mode, mode)))
    .orderBy(asc(puzzles.id));
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const [rooms, top, accepted] = await Promise.all([
    db.select().from(puzzleRooms).where(inArray(puzzleRooms.puzzleId, ids)).orderBy(asc(puzzleRooms.puzzleId), asc(puzzleRooms.room)),
    topGamesOfRooms(ids),
    db
      .select({ puzzleId: acceptedAnswers.puzzleId, room: acceptedAnswers.room, n: sql<number>`count(*)::int` })
      .from(acceptedAnswers)
      .where(inArray(acceptedAnswers.puzzleId, ids))
      .groupBy(acceptedAnswers.puzzleId, acceptedAnswers.room),
  ]);
  return rows.map((p) => ({
    ...p,
    hasRuns: Boolean(p.hasRuns),
    rooms: rooms
      .filter((r) => r.puzzleId === p.id)
      .map((r) => {
        let tierCounts: Record<Tier, number> | null = null;
        if (r.popularity && r.cutoffs) {
          tierCounts = Object.fromEntries(TIERS.map((t) => [t, 0])) as Record<Tier, number>;
          for (const value of r.popularity) tierCounts[tierForPopularity(value, r.cutoffs)]++;
        }
        return {
          room: r.room,
          categoryKey: r.categoryKey,
          nameEsCl: r.nameEsCl,
          nameEn: r.nameEn,
          totalGames: r.totalGames,
          eligibleGames: r.eligibleGames,
          topQuartileGames: r.topQuartileGames,
          ease: r.ease,
          topGames: top.get(`${p.id}:${r.room}`) ?? [],
          tierCounts,
          accepted: accepted.find((a) => a.puzzleId === p.id && a.room === r.room)?.n ?? 0,
        };
      }),
  }));
}

/** The day strip: every puzzle from `from` to `to`, both modes, with keys, for statuses and cooldown warnings. */
export const puzzleSummaries = (from: string, to: string): Promise<ExistingPuzzle[]> => listPuzzleSummaries(from, to);

// ─── Answer reports ──────────────────────────────────────────────────────────

export interface ReportGroup {
  puzzleId: number;
  date: string;
  mode: GameMode;
  room: number;
  nameEsCl: string;
  nameEn: string;
  categoryKey: string;
  validGames: number;
  gameId: number;
  gameName: string;
  firstReleaseDate: string;
  reports: number;
  firstAt: Date;
  lastAt: Date;
  /** What approving would do, or why it can't. */
  decision: { action: "accept"; tier: Tier } | { action: "already_valid" } | { action: "refused"; reason: string };
  topGames: string[];
}

interface ReportRow {
  puzzle_id: number;
  date: string;
  mode: GameMode;
  status: AdminPuzzle["status"];
  room: number;
  name_es_cl: string;
  name_en: string;
  category_key: string;
  valid_game_ids: number[];
  cutoffs: TierCutoffs | null;
  accepted: number[] | null;
  game_id: number;
  game_name: string | null;
  first_release_date: string | null;
  popularity: number | null;
  reports: number;
  first_at: Date;
  last_at: Date;
}

/** Pending reports, one entry per puzzle, room and game (several players may report the same guess), oldest first. */
export async function pendingReports(): Promise<ReportGroup[]> {
  const rows = (await getDb().execute(sql`
    select ar.puzzle_id, p.date::text as date, p.mode, p.status, ar.room, pr.name_es_cl, pr.name_en, pr.category_key,
      pr.valid_game_ids, pr.cutoffs,
      (select array_agg(aa.game_id) from loot_drop.accepted_answers aa where aa.puzzle_id = ar.puzzle_id and aa.room = ar.room) as accepted,
      ar.game_id, g.name as game_name, g.first_release_date::text as first_release_date, gp.blended as popularity,
      count(*)::int as reports, min(ar.created_at) as first_at, max(ar.created_at) as last_at
    from loot_drop.answer_reports ar
    join loot_drop.puzzles p on p.id = ar.puzzle_id
    join loot_drop.puzzle_rooms pr on pr.puzzle_id = ar.puzzle_id and pr.room = ar.room
    left join loot_drop.games g on g.id = ar.game_id
    left join loot_drop.game_popularity gp on gp.game_id = ar.game_id
    where ar.status = 'pending' and p.date >= ${GAME_CONFIG.day.launchDate}::date
    group by ar.puzzle_id, p.date, p.mode, p.status, ar.room, pr.name_es_cl, pr.name_en, pr.category_key, pr.valid_game_ids,
      pr.cutoffs, ar.game_id, g.name, g.first_release_date, gp.blended
    order by min(ar.created_at), ar.puzzle_id, ar.room, ar.game_id
  `)) as unknown as ReportRow[];
  const top = await topGamesOfRooms([...new Set(rows.map((r) => r.puzzle_id))]);
  return rows.map((r) => ({
    puzzleId: r.puzzle_id,
    date: r.date,
    mode: r.mode,
    room: r.room,
    nameEsCl: r.name_es_cl,
    nameEn: r.name_en,
    categoryKey: r.category_key,
    validGames: r.valid_game_ids.length + (r.accepted?.length ?? 0),
    gameId: r.game_id,
    gameName: r.game_name ?? `#${r.game_id}`,
    firstReleaseDate: r.first_release_date ?? "",
    reports: r.reports,
    firstAt: new Date(r.first_at),
    lastAt: new Date(r.last_at),
    decision: previewDecision(r),
    topGames: top.get(`${r.puzzle_id}:${r.room}`) ?? [],
  }));
}

function previewDecision(r: ReportRow): ReportGroup["decision"] {
  try {
    const d = reportDecision({
      puzzle: { id: r.puzzle_id, status: r.status, date: r.date },
      room: { validGameIds: r.valid_game_ids, cutoffs: r.cutoffs, accepted: r.accepted ?? [] },
      game: r.game_name && r.first_release_date ? { id: r.game_id, name: r.game_name, firstReleaseDate: r.first_release_date } : undefined,
      popularity: r.popularity ?? undefined,
    });
    return d.action === "accept" ? { action: "accept", tier: d.tier } : d;
  } catch (error) {
    if (error instanceof AdminError) return { action: "refused", reason: error.message };
    throw error;
  }
}

/** The last resolved reports, newest first. */
export async function resolvedReports(limit = 20) {
  return getDb()
    .select({
      id: answerReports.id,
      date: puzzles.date,
      mode: puzzles.mode,
      room: answerReports.room,
      gameName: games.name,
      status: answerReports.status,
      resolvedAt: answerReports.resolvedAt,
    })
    .from(answerReports)
    .innerJoin(puzzles, eq(puzzles.id, answerReports.puzzleId))
    .leftJoin(games, eq(games.id, answerReports.gameId))
    .where(and(inArray(answerReports.status, ["approved", "rejected"]), gte(puzzles.date, GAME_CONFIG.day.launchDate)))
    .orderBy(desc(answerReports.resolvedAt), desc(answerReports.id))
    .limit(limit);
}

const pendingOf = (puzzleId: number, room: number, gameId: number) =>
  and(
    eq(answerReports.puzzleId, puzzleId),
    eq(answerReports.room, room),
    eq(answerReports.gameId, gameId),
    eq(answerReports.status, "pending"),
  );

/**
 * Approves every pending report of a game in a room: the game becomes valid there for every answer from now on
 * (`accepted_answers`), with the tier the room's stored cutoffs give its current popularity. Runs already
 * finished keep their result.
 */
export async function approveReport(puzzleId: number, room: number, gameId: number): Promise<ActionOutcome> {
  return getDb().transaction(async (tx) => {
    const [puzzle] = await tx
      .select({ id: puzzles.id, status: puzzles.status, date: puzzles.date })
      .from(puzzles)
      .where(eq(puzzles.id, puzzleId))
      .for("update");
    if (!puzzle) throw new AdminError("not_found", `Puzzle ${puzzleId} no longer exists.`);
    const [[target], accepted, [game], [pop], pending] = await Promise.all([
      tx
        .select({ validGameIds: puzzleRooms.validGameIds, cutoffs: puzzleRooms.cutoffs })
        .from(puzzleRooms)
        .where(and(eq(puzzleRooms.puzzleId, puzzleId), eq(puzzleRooms.room, room))),
      tx
        .select({ gameId: acceptedAnswers.gameId })
        .from(acceptedAnswers)
        .where(and(eq(acceptedAnswers.puzzleId, puzzleId), eq(acceptedAnswers.room, room))),
      tx.select({ id: games.id, name: games.name, firstReleaseDate: games.firstReleaseDate }).from(games).where(eq(games.id, gameId)),
      tx.select({ blended: gamePopularity.blended }).from(gamePopularity).where(eq(gamePopularity.gameId, gameId)),
      tx.select({ id: answerReports.id }).from(answerReports).where(pendingOf(puzzleId, room, gameId)),
    ]);
    if (!target) throw new AdminError("not_found", `Puzzle ${puzzleId} has no room ${room}.`);
    if (!pending.length) throw new AdminError("no_reports", "There's no pending report of that game in that room.");
    const decision = reportDecision({
      puzzle,
      room: { validGameIds: target.validGameIds, cutoffs: target.cutoffs, accepted: accepted.map((a) => a.gameId) },
      game,
      popularity: pop?.blended,
    });
    if (decision.action === "accept") {
      await tx.insert(acceptedAnswers).values({ puzzleId, room, gameId, popularity: decision.popularity }).onConflictDoNothing();
    }
    await tx.update(answerReports).set({ status: "approved", resolvedAt: new Date() }).where(pendingOf(puzzleId, room, gameId));
    const what =
      decision.action === "accept" ? `${game!.name} is now valid in room ${room} (${decision.tier})` : `${game!.name} was already valid in room ${room}`;
    return { message: `${what}; ${pending.length} report${pending.length === 1 ? "" : "s"} approved.`, regenerate: null };
  });
}

export async function rejectReport(puzzleId: number, room: number, gameId: number): Promise<ActionOutcome> {
  const rejected = await getDb()
    .update(answerReports)
    .set({ status: "rejected", resolvedAt: new Date() })
    .where(pendingOf(puzzleId, room, gameId))
    .returning({ id: answerReports.id });
  if (!rejected.length) throw new AdminError("no_reports", "There's no pending report of that game in that room.");
  return { message: `${rejected.length} report${rejected.length === 1 ? "" : "s"} rejected.`, regenerate: null };
}

export async function pendingReportCount(): Promise<number> {
  const [row] = await getDb()
    .select({ n: sql<number>`count(distinct (${answerReports.puzzleId}, ${answerReports.room}, ${answerReports.gameId}))::int` })
    .from(answerReports)
    .innerJoin(puzzles, eq(puzzles.id, answerReports.puzzleId))
    .where(and(eq(answerReports.status, "pending"), gte(puzzles.date, GAME_CONFIG.day.launchDate)));
  return row?.n ?? 0;
}

// ─── Tuning ──────────────────────────────────────────────────────────────────

/** Per mode and day from launch on (D18; the last `tuningDays` days and any later ones), newest first. */
export async function tuningSummaries(today = adminToday()): Promise<DaySummary[]> {
  const from = [GAME_CONFIG.day.launchDate, addDays(today, -GAME_CONFIG.admin.tuningDays)].sort().at(-1)!;
  const db = getDb();
  const [days, rooms] = await Promise.all([
    db.execute(sql`
      select date::text as date, mode, count(*)::int as started,
        coalesce(array_agg(total_gs) filter (where finished_at is not null), '{}') as gs,
        (count(*) filter (where finished_at is not null and boss_won))::int as wins
      from loot_drop.runs where date >= ${from}::date
      group by date, mode order by date desc, mode`),
    db.execute(sql`
      select r.date::text as date, r.mode, rr.room, (count(*) filter (where rr.result = 'correct'))::int as correct
      from loot_drop.run_rooms rr join loot_drop.runs r on r.id = rr.run_id
      where r.date >= ${from}::date and r.finished_at is not null
      group by r.date, r.mode, rr.room`),
  ]);
  const roomRows = rooms as unknown as { date: string; mode: GameMode; room: number; correct: number }[];
  return (days as unknown as { date: string; mode: GameMode; started: number; gs: number[]; wins: number }[]).map((d) => {
    const correctByRoom = Array.from({ length: GAME_CONFIG.rooms }, (_, i) =>
      roomRows.find((r) => r.date === d.date && r.mode === d.mode && r.room === i + 1)?.correct ?? 0,
    );
    return summariseDay({ ...d, correctByRoom });
  });
}
