import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { GAME_CONFIG, modeConfig } from "@/config/game";

import {
  checkGuess,
  checkStart,
  currentRoom,
  expiredRooms,
  isPastDeadline,
  judgeGuess,
  roomDeadline,
  roomIsOpen,
  type RoomResult,
  type RoomState,
} from "./rules";

const start = Date.UTC(2026, 11, 5, 12, 0, 0);
const grace = GAME_CONFIG.latencyGraceMs;

describe("roomDeadline", () => {
  it("is start + timer + grace (30 s Normal, 15 s Hardcore)", () => {
    assert.equal(roomDeadline(start, "normal"), start + 30_000 + grace);
    assert.equal(roomDeadline(start, "hardcore"), start + 15_000 + grace);
  });

  it("accepts answers inside the grace period, up to the deadline itself", () => {
    assert.equal(isPastDeadline(start, start + 30_000 + 1, "normal"), false, "just after the timer: grace");
    assert.equal(isPastDeadline(start, start + 30_000 + grace, "normal"), false, "the deadline itself");
    assert.equal(isPastDeadline(start, start + 30_000 + grace + 1, "normal"), true);
    assert.equal(isPastDeadline(start, start + 15_000 + grace + 1, "hardcore"), true);
  });
});

describe("judgeGuess", () => {
  const guess = (over: Partial<Parameters<typeof judgeGuess>[0]>) =>
    judgeGuess({ mode: "normal", startedAtMs: start, nowMs: start + 5_000, wrongGuesses: 0, valid: true, ...over });

  it("opens the chest on a valid answer in time", () => {
    assert.equal(guess({}), "correct");
    assert.equal(guess({ mode: "hardcore" }), "correct");
    assert.equal(guess({ wrongGuesses: 1 }), "correct", "Normal's retry can still be right");
  });

  it("gives Normal one retry after the first wrong guess, then an empty slot", () => {
    assert.equal(guess({ valid: false }), "retry");
    assert.equal(guess({ valid: false, wrongGuesses: 1 }), "wrong");
  });

  it("gives Hardcore no retry", () => {
    assert.equal(guess({ mode: "hardcore", valid: false }), "wrong");
  });

  it("treats a late guess as a timeout, even a right one", () => {
    assert.equal(guess({ nowMs: start + 30_000 + grace + 1 }), "timeout");
    assert.equal(guess({ mode: "hardcore", nowMs: start + 20_000 }), "timeout");
    assert.equal(guess({ mode: "hardcore", nowMs: start + 15_000 + grace }), "correct", "inside the grace");
  });

  it("refuses a guess when the room has none left", () => {
    assert.throws(() => guess({ valid: true, wrongGuesses: 2 }));
    assert.throws(() => guess({ mode: "hardcore", wrongGuesses: 1 }));
  });
});

describe("roomIsOpen", () => {
  it("is open until the deadline or the last guess", () => {
    assert.equal(roomIsOpen("normal", start, start + 1_000, 1), true);
    assert.equal(roomIsOpen("normal", start, start + 1_000, 2), false);
    assert.equal(roomIsOpen("hardcore", start, start + 1_000, 1), false);
    assert.equal(roomIsOpen("normal", start, start + 40_000, 0), false);
  });
});

// ── Run-level rules (step 8) ────────────────────────────────────────────────────────────────────────────

const T0 = Date.UTC(2026, 11, 5, 12);
const resolved = (room: number, result: RoomResult, gameId: number | null = null): RoomState => ({
  room,
  startedAtMs: T0,
  wrongGuesses: 0,
  result,
  gameId,
});
const open = (room: number, wrongGuesses = 0, startedAtMs = T0): RoomState => ({
  room,
  startedAtMs,
  wrongGuesses,
  result: null,
  gameId: null,
});

describe("currentRoom", () => {
  it("is room 1 for a new run and the first unresolved room after", () => {
    assert.equal(currentRoom([]), 1);
    assert.equal(currentRoom([resolved(1, "correct", 10)]), 2);
    assert.equal(currentRoom([resolved(1, "correct", 10), open(2)]), 2);
  });
  it("is null when all seven rooms are resolved", () => {
    const rooms = [1, 2, 3, 4, 5, 6, 7].map((r) => resolved(r, r % 2 ? "correct" : "timeout", r));
    assert.equal(currentRoom(rooms), null);
  });
});

describe("checkStart (room order)", () => {
  it("starts the current room and keeps the start of an open one", () => {
    assert.equal(checkStart([], 1), "start");
    assert.equal(checkStart([open(1)], 1), "already-started");
    assert.equal(checkStart([resolved(1, "wrong")], 2), "start");
  });
  it("refuses skipping ahead, going back and invalid rooms", () => {
    assert.throws(() => checkStart([], 2), { code: "room_out_of_order" });
    assert.throws(() => checkStart([resolved(1, "correct", 1)], 1), { code: "room_out_of_order" });
    assert.throws(() => checkStart([], 8), { code: "invalid_room", status: 400 });
    assert.throws(() => checkStart([], 0), { code: "invalid_room" });
  });
  it("refuses starting anything once the run is over", () => {
    const rooms = [1, 2, 3, 4, 5, 6, 7].map((r) => resolved(r, "timeout"));
    assert.throws(() => checkStart(rooms, 7), { code: "run_finished" });
  });
});

describe("checkGuess", () => {
  it("accepts a first guess in the open current room", () => {
    assert.equal(checkGuess([open(1)], 1, 99, 1, []).room, 1);
  });
  it("refuses a room that hasn't started or isn't current", () => {
    assert.throws(() => checkGuess([], 1, 99, 1, []), { code: "room_not_started" });
    assert.throws(() => checkGuess([open(1)], 2, 99, 1, []), { code: "room_out_of_order" });
    assert.throws(() => checkGuess([resolved(1, "correct", 5), open(2)], 1, 99, 1, []), { code: "room_out_of_order" });
  });
  it("refuses an attempt number that doesn't follow the wrong guesses (double submit)", () => {
    assert.throws(() => checkGuess([open(1)], 1, 99, 2, []), { code: "attempt_mismatch" });
    assert.throws(() => checkGuess([open(1, 1)], 1, 99, 1, []), { code: "attempt_mismatch" });
    assert.equal(checkGuess([open(1, 1)], 1, 99, 2, [42]).wrongGuesses, 1);
  });
  it("allows a game that opened an earlier room to be used again (D33)", () => {
    assert.equal(checkGuess([resolved(1, "correct", 99), open(2)], 2, 99, 1, []).room, 2);
    assert.equal(checkGuess([resolved(1, "wrong", null), open(2)], 2, 99, 1, []).room, 2);
  });
  it("refuses guessing the same game twice in one room", () => {
    assert.throws(() => checkGuess([open(1, 1)], 1, 42, 2, [42]), { code: "game_already_guessed" });
  });
});

describe("expiredRooms (lazy expiry)", () => {
  const timer = modeConfig("normal").roomTimerSeconds * 1000;
  it("marks open rooms past the deadline plus grace, not before", () => {
    const rooms = [open(1)];
    assert.deepEqual(expiredRooms(rooms, "normal", T0 + timer + GAME_CONFIG.latencyGraceMs), []);
    assert.deepEqual(expiredRooms(rooms, "normal", T0 + timer + GAME_CONFIG.latencyGraceMs + 1), [1]);
  });
  it("leaves resolved rooms alone and uses the mode's timer", () => {
    const later = T0 + modeConfig("hardcore").roomTimerSeconds * 1000 + GAME_CONFIG.latencyGraceMs + 1;
    assert.deepEqual(expiredRooms([resolved(1, "correct", 5), open(2)], "hardcore", later), [2]);
    assert.deepEqual(expiredRooms([open(1)], "normal", later), []);
  });
});
