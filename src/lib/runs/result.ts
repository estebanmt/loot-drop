import { GAME_CONFIG, type GameMode } from "@/config/game";
import { itemName, slotForRoom, type Slot } from "@/lib/items/names";
import { puzzleNumber } from "@/lib/puzzles/day";
import { TIERS, tierForPopularity, type Tier, type TierCutoffs } from "@/lib/rarity/tiers";
import { bossOutcome, type BossOutcome } from "@/lib/scoring/boss";
import type { Locale } from "@/lib/site";

import { RunRuleError, type RoomResult } from "./rules";

/**
 * The result screen's data (spec §8, PLAN.md step 19): a finished run, each room's own guesses and its reveal.
 * Only ever built for a finished run, so the valid answers it shows can't help anyone play that run.
 */

export interface ResultGame {
  gameId: number;
  name: string;
}

/** A guess judged wrong (Normal's retry or the last wrong guess), and whether this run reported it. */
export interface ResultMiss extends ResultGame {
  reported: boolean;
}

/** A game in a room's reveal, with the tier it earns that day. */
export interface RevealGame extends ResultGame {
  tier: Tier;
}

/** Where a reveal comes from: the frozen popularity order, or the answers players gave once there are enough. */
export type RevealSource = "popularity" | "answers";

export interface RoomReveal {
  /** The most common valid answers. */
  common: RevealGame[];
  /** Some of the rarest valid answers. */
  rarest: RevealGame[];
  source: RevealSource;
}

export interface ResultRoom {
  room: number;
  slot: Slot;
  category: Record<Locale, string>;
  status: RoomResult;
  /** Correct rooms: the game named. */
  answer: ResultGame | null;
  /** The guesses judged wrong, in order (a correct Normal room may have one before its answer). */
  misses: ResultMiss[];
  tier: Tier | null;
  gs: number;
  itemName: Record<Locale, string> | null;
  reveal: RoomReveal;
}

export interface RunResult {
  runId: string;
  date: string;
  mode: GameMode;
  puzzleNumber: number;
  totalGs: number;
  boss: BossOutcome;
  rooms: ResultRoom[];
}

// ─────────────────────────────────────────────────────────────────────────────
// Reveal selection
// ─────────────────────────────────────────────────────────────────────────────

/** A room's frozen valid set: game ids ascending, their popularity snapshot in the same order, the tier cutoffs (D13). */
export interface FrozenRoom {
  validGameIds: readonly number[];
  popularity: readonly number[];
  cutoffs: TierCutoffs;
}

export interface RevealPick {
  gameId: number;
  tier: Tier;
}

export interface RevealPicks {
  common: RevealPick[];
  rarest: RevealPick[];
  source: RevealSource;
}

interface Entry {
  gameId: number;
  popularity: number;
  tier: Tier;
}

export interface RevealCounts {
  common: number;
  rarest: number;
}
const DEFAULT_COUNTS: RevealCounts = { common: GAME_CONFIG.result.revealCommon, rarest: GAME_CONFIG.result.revealRarest };

const RARITY = new Map(TIERS.map((t, i) => [t, i]));

function entries(room: FrozenRoom): Entry[] {
  return room.validGameIds.map((gameId, i) => ({ gameId, popularity: room.popularity[i], tier: tierForPopularity(room.popularity[i], room.cutoffs) }));
}

const byPopularity = (a: Entry, b: Entry) => b.popularity - a.popularity || a.gameId - b.gameId;
const pick = (e: Entry): RevealPick => ({ gameId: e.gameId, tier: e.tier });

/**
 * "3 of the rarest" from the frozen order: the best-known games of the rarest tier the room has (Legendary, then
 * Epic if Legendary runs out, and so on). The very least popular games are left out on purpose: hundreds of
 * obscure games share IGDB's minimum popularity (D25), and naming three of those at random would tell the player
 * nothing. These are the games that would still have earned the rarest loot.
 */
function rarestByTier(all: readonly Entry[], skip: ReadonlySet<number>, n: number): Entry[] {
  return all
    .filter((e) => !skip.has(e.gameId))
    .sort((a, b) => RARITY.get(b.tier)! - RARITY.get(a.tier)! || byPopularity(a, b))
    .slice(0, n);
}

/** Before there are enough answers: the most popular valid games, and the best-known games of the rarest tier. */
export function revealFromPopularity(room: FrozenRoom, counts: RevealCounts = DEFAULT_COUNTS): RevealPicks {
  const all = entries(room).sort(byPopularity);
  const common = all.slice(0, counts.common);
  const rarest = rarestByTier(all, new Set(common.map((e) => e.gameId)), counts.rarest);
  return { common: common.map(pick), rarest: rarest.map(pick), source: "popularity" };
}

/**
 * From real answers (spec §8): the games most players named, and the ones the fewest named (ties: the less
 * popular first). If players named fewer games than that, the rest of the rarest comes from the frozen order.
 * `answers` counts the players who named each game; games outside the valid set are ignored.
 */
export function revealFromAnswers(
  room: FrozenRoom,
  answers: ReadonlyMap<number, number>,
  counts: RevealCounts = DEFAULT_COUNTS,
): RevealPicks {
  const all = entries(room);
  const index = new Map(all.map((e) => [e.gameId, e]));
  const named = [...answers].filter(([id, n]) => n > 0 && index.has(id)).map(([id, n]) => ({ ...index.get(id)!, n }));
  const common = [...named].sort((a, b) => b.n - a.n || byPopularity(a, b)).slice(0, counts.common);
  const taken = new Set(common.map((e) => e.gameId));
  const rarest: Entry[] = named
    .filter((e) => !taken.has(e.gameId))
    .sort((a, b) => a.n - b.n || a.popularity - b.popularity || a.gameId - b.gameId)
    .slice(0, counts.rarest);
  for (const e of rarest) taken.add(e.gameId);
  rarest.push(...rarestByTier(all, taken, counts.rarest - rarest.length));
  return { common: common.map(pick), rarest: rarest.map(pick), source: "answers" };
}

/**
 * A frozen room with the games approved answer reports accepted in it (step 23), each at the popularity it was
 * accepted with: the reveal treats them like the rest of the day's valid set. Ids stay ascending.
 */
export function withAccepted(room: FrozenRoom, accepted: readonly { gameId: number; popularity: number }[]): FrozenRoom {
  const known = new Set(room.validGameIds);
  const extra = accepted.filter((a) => !known.has(a.gameId));
  if (!extra.length) return room;
  const merged = [
    ...room.validGameIds.map((gameId, i) => ({ gameId, popularity: room.popularity[i] })),
    ...extra.map((a) => ({ gameId: a.gameId, popularity: a.popularity })),
  ].sort((a, b) => a.gameId - b.gameId);
  return { validGameIds: merged.map((g) => g.gameId), popularity: merged.map((g) => g.popularity), cutoffs: room.cutoffs };
}

/** Real answers once at least `minAnswers` players answered the room correctly, the frozen order before that. */
export function chooseReveal(room: FrozenRoom, answers: ReadonlyMap<number, number>, minAnswers: number = GAME_CONFIG.result.realAnswersMin): RevealPicks {
  let total = 0;
  for (const n of answers.values()) total += n;
  return total >= minAnswers ? revealFromAnswers(room, answers) : revealFromPopularity(room);
}

// ─────────────────────────────────────────────────────────────────────────────
// Building the result
// ─────────────────────────────────────────────────────────────────────────────

/** Guess outcomes that count as a wrong answer (`guesses.outcome`): they can be reported. */
const MISSES = new Set(["retry", "wrong"]);

export interface StoredGuess {
  room: number;
  gameId: number;
  outcome: string;
}

export function runResult(input: {
  runId: string;
  date: string;
  mode: GameMode;
  /** The run's 7 resolved rooms, with their category names. */
  rooms: readonly { room: number; result: RoomResult | null; gameId: number | null; tier: Tier | null; gs: number; nameEsCl: string; nameEn: string }[];
  /** The run's guesses, in the order they were made. */
  guesses: readonly StoredGuess[];
  reveals: ReadonlyMap<number, RevealPicks>;
  names: ReadonlyMap<number, string>;
  /** The run's reports, as `room:gameId`. */
  reported: ReadonlySet<string>;
}): RunResult {
  const name = (gameId: number) => input.names.get(gameId) ?? "";
  const rooms: ResultRoom[] = [];
  for (let n = 1; n <= GAME_CONFIG.rooms; n++) {
    const r = input.rooms.find((x) => x.room === n);
    if (!r || r.result === null) throw new Error(`Room ${n} isn't resolved`);
    const slot = slotForRoom(n);
    const picks = input.reveals.get(n) ?? { common: [], rarest: [], source: "popularity" as const };
    const reveal = (list: RevealPick[]) => list.map((p) => ({ gameId: p.gameId, name: name(p.gameId), tier: p.tier }));
    const correct = r.result === "correct" && r.gameId !== null && r.tier !== null;
    rooms.push({
      room: n,
      slot,
      category: { "es-CL": r.nameEsCl, en: r.nameEn },
      status: r.result,
      answer: correct ? { gameId: r.gameId!, name: name(r.gameId!) } : null,
      misses: input.guesses
        .filter((g) => g.room === n && MISSES.has(g.outcome))
        .map((g) => ({ gameId: g.gameId, name: name(g.gameId), reported: input.reported.has(`${n}:${g.gameId}`) })),
      tier: correct ? r.tier : null,
      gs: correct ? r.gs : 0,
      itemName: correct ? { "es-CL": itemName(r.tier!, slot, name(r.gameId!), "es-CL"), en: itemName(r.tier!, slot, name(r.gameId!), "en") } : null,
      reveal: { common: reveal(picks.common), rarest: reveal(picks.rarest), source: picks.source },
    });
  }
  const totalGs = rooms.reduce((sum, r) => sum + r.gs, 0);
  return {
    runId: input.runId,
    date: input.date,
    mode: input.mode,
    puzzleNumber: puzzleNumber(input.date),
    totalGs,
    boss: bossOutcome(totalGs, input.mode, input.date),
    rooms,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Answer reports
// ─────────────────────────────────────────────────────────────────────────────

/**
 * "Creo que era correcta" (spec §7): only once the run is over, and only for a game this run guessed in that room
 * and had judged wrong. A late answer (a timeout) can't be reported: it wasn't judged.
 */
export function checkReport(finished: boolean, guesses: readonly StoredGuess[], room: number, gameId: number): void {
  if (!finished) throw new RunRuleError("run_not_finished", "Answers can be reported once the run is over", 409);
  if (!guesses.some((g) => g.room === room && g.gameId === gameId && MISSES.has(g.outcome))) {
    throw new RunRuleError("not_reportable", `Game ${gameId} wasn't a wrong guess in room ${room}`, 409);
  }
}

export interface ReportInput {
  runId: string;
  playerId: string;
  room: number;
  gameId: number;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const positiveInt = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) > 0;

/** Validates `POST /api/reports`'s body: the report, or what is wrong with it. */
export function parseReport(body: Record<string, unknown> | null): ReportInput | { error: string } {
  if (!body) return { error: "Expected a JSON object" };
  const { runId, playerId, room, gameId } = body;
  if (typeof runId !== "string" || !UUID.test(runId)) return { error: "runId must be a UUID" };
  if (typeof playerId !== "string" || !UUID.test(playerId)) return { error: "playerId must be a UUID" };
  if (!positiveInt(room) || room > GAME_CONFIG.rooms) return { error: `room must be 1–${GAME_CONFIG.rooms}` };
  if (!positiveInt(gameId)) return { error: "gameId must be a positive integer" };
  return { runId, playerId, room, gameId };
}
