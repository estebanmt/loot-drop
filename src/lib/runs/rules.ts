import { GAME_CONFIG, modeConfig, type GameMode } from "@/config/game";

/**
 * Attempt and timer rules for one room (spec §3, §7, D14). Pure: the API (step 8) loads the room's state,
 * asks these functions what a guess means, and stores the result.
 */

/**
 * The last moment (ms since epoch) the server accepts an answer: the room's server-recorded start, plus the
 * mode's timer, plus a small latency grace.
 */
export function roomDeadline(startedAtMs: number, mode: GameMode): number {
  return startedAtMs + modeConfig(mode).roomTimerSeconds * 1000 + GAME_CONFIG.latencyGraceMs;
}

export const isPastDeadline = (startedAtMs: number, nowMs: number, mode: GameMode) =>
  nowMs > roomDeadline(startedAtMs, mode);

/** What a guess does to the room. */
export type GuessOutcome =
  /** Valid answer: the chest opens. */
  | "correct"
  /** Wrong, but the mode allows another guess (Normal's first wrong guess: the input shakes). */
  | "retry"
  /** Wrong with no guesses left: empty slot. */
  | "wrong"
  /** Arrived after the deadline, right or wrong: empty slot. */
  | "timeout";

export interface GuessInput {
  mode: GameMode;
  /** Server-recorded start of the room's input (D14). */
  startedAtMs: number;
  nowMs: number;
  /** Wrong guesses already made in this room. */
  wrongGuesses: number;
  /** Whether the guessed game is in the room's valid set. */
  valid: boolean;
}

/**
 * Decides a guess. A late guess is a timeout even when it's right (the client's `elapsedMs` is only
 * informational). Normal allows one retry after the first wrong guess; Hardcore allows none.
 */
export function judgeGuess({ mode, startedAtMs, nowMs, wrongGuesses, valid }: GuessInput): GuessOutcome {
  if (wrongGuesses >= modeConfig(mode).attemptsPerRoom) throw new Error("The room has no guesses left");
  if (isPastDeadline(startedAtMs, nowMs, mode)) return "timeout";
  if (valid) return "correct";
  return wrongGuesses + 1 < modeConfig(mode).attemptsPerRoom ? "retry" : "wrong";
}

/** Whether a room still accepts guesses: before its deadline and with guesses left. */
export function roomIsOpen(mode: GameMode, startedAtMs: number, nowMs: number, wrongGuesses: number): boolean {
  return wrongGuesses < modeConfig(mode).attemptsPerRoom && !isPastDeadline(startedAtMs, nowMs, mode);
}

// ── Run-level rules (step 8) ────────────────────────────────────────────────────────────────────────────

export type RoomResult = "correct" | "wrong" | "timeout";

/** A started room of a run, as stored. Rooms not started yet have no state. */
export interface RoomState {
  room: number;
  startedAtMs: number;
  wrongGuesses: number;
  result: RoomResult | null;
  /** The valid answer of a correct room. */
  gameId: number | null;
}

/** Why an action on a run is refused, with the HTTP status the API answers. */
export class RunRuleError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status = 409,
  ) {
    super(message);
    this.name = "RunRuleError";
  }
}

/**
 * Lazy expiry: rooms that were started, got no result and whose deadline has passed (the tab was closed,
 * the timeout request never came) are timeouts. Returns the room numbers to mark.
 */
export function expiredRooms(rooms: readonly RoomState[], mode: GameMode, nowMs: number): number[] {
  return rooms.filter((r) => r.result === null && isPastDeadline(r.startedAtMs, nowMs, mode)).map((r) => r.room);
}

/** The room being played: the first one without a result (1–7), or null once every room is resolved. */
export function currentRoom(rooms: readonly RoomState[]): number | null {
  for (let room = 1; room <= GAME_CONFIG.rooms; room++) {
    const state = rooms.find((r) => r.room === room);
    if (!state || state.result === null) return room;
  }
  return null;
}

/**
 * Whether `room` may start now. Rooms go in order; starting a room that is already open is allowed and keeps
 * its original start (a reload must not reset the timer). Returns "start" or "already-started".
 */
export function checkStart(rooms: readonly RoomState[], room: number): "start" | "already-started" {
  if (!Number.isInteger(room) || room < 1 || room > GAME_CONFIG.rooms) {
    throw new RunRuleError("invalid_room", `room must be 1–${GAME_CONFIG.rooms}`, 400);
  }
  const current = currentRoom(rooms);
  if (current === null) throw new RunRuleError("run_finished", "The run is over");
  if (room !== current) throw new RunRuleError("room_out_of_order", `Room ${current} is the current room, not ${room}`);
  return rooms.some((r) => r.room === room) ? "already-started" : "start";
}

/**
 * Refuses a guess the rules don't allow, before it's judged: a room that isn't the current open room, an
 * attempt number that doesn't follow the room's wrong guesses (a double submission), or a game already
 * guessed in this room. None of these costs an attempt. A game may open several rooms of a run (D33).
 */
export function checkGuess<R extends RoomState>(
  rooms: readonly R[],
  room: number,
  gameId: number,
  attempt: number,
  guessedInRoom: readonly number[],
): R {
  const state = rooms.find((r) => r.room === room);
  if (currentRoom(rooms) !== room) throw new RunRuleError("room_out_of_order", `Room ${room} isn't the current room`);
  if (!state) throw new RunRuleError("room_not_started", `Room ${room} hasn't started`);
  if (attempt !== state.wrongGuesses + 1) {
    throw new RunRuleError("attempt_mismatch", `Expected attempt ${state.wrongGuesses + 1}, got ${attempt}`);
  }
  if (guessedInRoom.includes(gameId)) throw new RunRuleError("game_already_guessed", "That game was already guessed in this room");
  return state;
}
