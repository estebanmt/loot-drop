import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { GAME_CONFIG } from "@/config/game";

import { isPastDeadline, judgeGuess, roomDeadline, roomIsOpen } from "./rules";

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
