import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { addDays, isIsoDate, nextResetAt, puzzleDateAt, puzzleNumber } from "./day";

describe("puzzle days", () => {
  it("numbers launch day 1 and counts days from there", () => {
    assert.equal(puzzleNumber("2026-12-01", "2026-12-01"), 1);
    assert.equal(puzzleNumber("2026-12-05", "2026-12-01"), 5);
    assert.equal(puzzleNumber("2027-12-01", "2026-12-01"), 366);
    assert.equal(puzzleNumber("2026-11-30", "2026-12-01"), 0);
  });

  it("starts each day at the reset hour (UTC)", () => {
    assert.equal(puzzleDateAt(new Date("2026-12-05T00:00:00Z"), 0), "2026-12-05");
    assert.equal(puzzleDateAt(new Date("2026-12-04T23:59:59Z"), 0), "2026-12-04");
    // With a 05:00 reset, 03:00 still belongs to the previous day's puzzle.
    assert.equal(puzzleDateAt(new Date("2026-12-05T03:00:00Z"), 5), "2026-12-04");
    assert.equal(puzzleDateAt(new Date("2026-12-05T05:00:00Z"), 5), "2026-12-05");
  });

  it("finds the next reset", () => {
    assert.equal(nextResetAt(new Date("2026-12-05T13:00:00Z"), 0).toISOString(), "2026-12-06T00:00:00.000Z");
    assert.equal(nextResetAt(new Date("2026-12-05T03:00:00Z"), 5).toISOString(), "2026-12-05T05:00:00.000Z");
  });

  it("validates and shifts dates, across months and leap days", () => {
    assert.ok(isIsoDate("2028-02-29"));
    assert.ok(!isIsoDate("2027-02-29"));
    assert.ok(!isIsoDate("2026-12-5"));
    assert.equal(addDays("2028-02-28", 1), "2028-02-29");
    assert.equal(addDays("2026-12-31", 1), "2027-01-01");
    assert.throws(() => puzzleNumber("tomorrow"), /YYYY-MM-DD/);
  });
});
