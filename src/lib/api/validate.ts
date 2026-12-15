import { GAME_CONFIG, GAME_MODES, type GameMode } from "@/config/game";
import { DEFAULT_LOOK, isLookId, type LookId } from "@/lib/character/looks";

/**
 * Input validation for every game API route (PLAN.md step 26). Pure functions: each takes what the route read (the
 * JSON body, route parameters, query values) and returns the typed input or `{ error }`, which the route answers
 * with a 400. Numbers are bounded by their database columns (`integer`, `smallint`), so a huge value is a clear 400
 * instead of a failed query.
 */

export type Parsed<T> = T | { error: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Postgres `integer`. */
export const MAX_INT = 2_147_483_647;
/** A guess's attempt number (`smallint`); a room allows at most 2 (Normal), so anything past this is nonsense. */
export const MAX_ATTEMPT = 10;
/** The client's elapsed time is informational (D14); a day is far more than any room. */
export const MAX_ELAPSED_MS = 86_400_000;

export const isUuid = (value: unknown): value is string => typeof value === "string" && UUID.test(value);
export const isMode = (value: unknown): value is GameMode => GAME_MODES.includes(value as GameMode);
const intIn = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;
export const isRoom = (value: unknown): value is number => intIn(value, 1, GAME_CONFIG.rooms);
export const isGameId = (value: unknown): value is number => intIn(value, 1, MAX_INT);

const ROOMS = `room must be 1–${GAME_CONFIG.rooms}`;
const OBJECT = "Expected a JSON object";

/** A room number in a URL (`/rooms/3/start`): digits only, so "3.0", " 3" or "1e0" don't pass. */
export function parseRoomParam(raw: string): number | null {
  if (!/^\d{1,2}$/.test(raw)) return null;
  const room = Number(raw);
  return isRoom(room) ? room : null;
}

/** An optional dev date (`?date=` / body `date`): a string that `resolvePuzzleDate` then checks. */
function optionalDate(date: unknown): Parsed<string | undefined> {
  if (date === undefined || date === null) return undefined;
  if (typeof date !== "string" || date.length > 10) return { error: "date must be YYYY-MM-DD" };
  return date;
}

/** `GET /api/puzzle?mode=`. */
export function parsePuzzleQuery(mode: string | null): Parsed<{ mode: GameMode }> {
  return isMode(mode) ? { mode } : { error: "mode must be normal or hardcore" };
}

/**
 * `POST /api/runs { mode, playerId, look?, date? }`. `look` is the character (step 28): a missing one is the regular
 * adventurer (pages loaded before step 28 don't send it); an unknown one is a 400.
 */
export function parseRunCreate(body: Record<string, unknown> | null): Parsed<{ mode: GameMode; playerId: string; look: LookId; date?: string }> {
  if (!body) return { error: OBJECT };
  const { mode, playerId } = body;
  if (!isMode(mode)) return { error: "mode must be normal or hardcore" };
  if (!isUuid(playerId)) return { error: "playerId must be a UUID" };
  const look = body.look ?? DEFAULT_LOOK;
  if (!isLookId(look)) return { error: "look must be a known character" };
  const date = optionalDate(body.date);
  if (typeof date === "object") return date;
  return date === undefined ? { mode, playerId, look } : { mode, playerId, look, date };
}

/** `GET /api/runs/:runId?playerId=` and `GET /api/runs/:runId/result?playerId=`. */
export function parseRunQuery(runId: string, playerId: string | null): Parsed<{ runId: string; playerId: string }> {
  if (!isUuid(runId)) return { error: "runId must be a UUID" };
  if (!isUuid(playerId)) return { error: "playerId must be a UUID" };
  return { runId, playerId };
}

/** `POST /api/runs/:runId/rooms/:room/start|timeout { playerId }`. */
export function parseRoomAction(params: { runId: string; room: string }, body: Record<string, unknown> | null): Parsed<{ runId: string; playerId: string; room: number }> {
  if (!body) return { error: OBJECT };
  if (!isUuid(params.runId)) return { error: "runId must be a UUID" };
  if (!isUuid(body.playerId)) return { error: "playerId must be a UUID" };
  const room = parseRoomParam(params.room);
  if (room === null) return { error: ROOMS };
  return { runId: params.runId, playerId: body.playerId, room };
}

export interface AnswerInput {
  runId: string;
  playerId: string;
  room: number;
  gameId: number;
  attempt: number;
  elapsedMs: number | null;
}

/** `POST /api/answer { runId, playerId, room, gameId, attempt, elapsedMs? }`. */
export function parseAnswer(body: Record<string, unknown> | null): Parsed<AnswerInput> {
  if (!body) return { error: OBJECT };
  const { runId, playerId, room, gameId, attempt, elapsedMs } = body;
  if (!isUuid(runId)) return { error: "runId must be a UUID" };
  if (!isUuid(playerId)) return { error: "playerId must be a UUID" };
  if (!isRoom(room)) return { error: ROOMS };
  if (!isGameId(gameId)) return { error: "gameId must be a positive integer" };
  if (!intIn(attempt, 1, MAX_ATTEMPT)) return { error: `attempt must be 1–${MAX_ATTEMPT}` };
  if (elapsedMs !== undefined && elapsedMs !== null && !intIn(elapsedMs, 0, MAX_ELAPSED_MS)) {
    return { error: "elapsedMs must be a non-negative integer (milliseconds)" };
  }
  return { runId, playerId, room, gameId, attempt, elapsedMs: (elapsedMs as number | undefined) ?? null };
}

export interface ReportInput {
  runId: string;
  playerId: string;
  room: number;
  gameId: number;
}

/** `POST /api/reports { runId, playerId, room, gameId }` ("Creo que era correcta"). */
export function parseReport(body: Record<string, unknown> | null): Parsed<ReportInput> {
  if (!body) return { error: OBJECT };
  const { runId, playerId, room, gameId } = body;
  if (!isUuid(runId)) return { error: "runId must be a UUID" };
  if (!isUuid(playerId)) return { error: "playerId must be a UUID" };
  if (!isRoom(room)) return { error: ROOMS };
  if (!isGameId(gameId)) return { error: "gameId must be a positive integer" };
  return { runId, playerId, room, gameId };
}

/** `POST /api/dev/reset-run { playerId, mode, date? }` (dev only). */
export function parseDevReset(body: Record<string, unknown> | null): Parsed<{ playerId: string; mode: GameMode; date?: string }> {
  if (!body) return { error: OBJECT };
  const { playerId, mode } = body;
  if (!isUuid(playerId)) return { error: "playerId must be a UUID" };
  if (!isMode(mode)) return { error: "mode must be normal or hardcore" };
  const date = optionalDate(body.date);
  if (typeof date === "object") return date;
  return date === undefined ? { playerId, mode } : { playerId, mode, date };
}

export const failed = <T>(parsed: Parsed<T>): parsed is { error: string } =>
  typeof parsed === "object" && parsed !== null && "error" in parsed && Object.keys(parsed).length === 1;
