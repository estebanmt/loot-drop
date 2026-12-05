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
