import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { addDays, puzzleNumber } from "@/lib/puzzles/day";

import { BOSS_DESIGNS, bossOfPuzzle, DAILY_BOSSES } from "./bosses";

describe("daily boss (L5)", () => {
  const pool: readonly string[] = DAILY_BOSSES;
  const days = Array.from({ length: 6 * 200 }, (_, i) => i - 6 * 20); // Puzzle numbers -120 … 1079 (dates before launch too).

  it("draws only from the daily pool: the six chosen, not the mimic or the shade", () => {
    assert.deepEqual([...DAILY_BOSSES].sort(), ["golem", "lich", "minotaur", "skeleton", "slime", "wyvern"]);
    for (const id of DAILY_BOSSES) assert.ok(BOSS_DESIGNS[id]);
    for (const n of days) assert.ok(pool.includes(bossOfPuzzle(n)), `#${n}`);
  });

  it("is the same for everyone on a day: a function of the date only", () => {
    assert.equal(bossOfPuzzle(puzzleNumber("2026-12-16")), bossOfPuzzle(puzzleNumber("2026-12-16")));
    assert.equal(bossOfPuzzle(puzzleNumber("2000-01-01")), bossOfPuzzle(puzzleNumber("2000-01-01")));
  });

  it("shows every boss once in each six days from launch, in an order that changes", () => {
    const orders = new Set<string>();
    for (let start = 1; start < 6 * 100; start += 6) {
      const week = Array.from({ length: 6 }, (_, i) => bossOfPuzzle(start + i));
      assert.equal(new Set(week).size, 6, `days ${start}–${start + 5}: ${week.join(", ")}`);
      orders.add(week.join(","));
    }
    assert.ok(orders.size > 20, "the cycles are shuffled differently");
  });

  it("never repeats a boss two days running", () => {
    for (const n of days) assert.notEqual(bossOfPuzzle(n), bossOfPuzzle(n + 1), `#${n} and #${n + 1}`);
  });

  it("each boss comes up equally often", () => {
    const counts = new Map<string, number>();
    for (let n = 1; n <= 600; n++) counts.set(bossOfPuzzle(n), (counts.get(bossOfPuzzle(n)) ?? 0) + 1);
    for (const id of DAILY_BOSSES) assert.equal(counts.get(id), 100, id);
  });

  it("follows the calendar: the next date is the next puzzle number", () => {
    const date = "2026-12-31";
    assert.equal(bossOfPuzzle(puzzleNumber(addDays(date, 1))), bossOfPuzzle(puzzleNumber(date) + 1));
  });
});
