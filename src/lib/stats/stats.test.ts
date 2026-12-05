import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { computeStats, countsForStats, type HistoryEntry } from "./stats";

const entry = (date: string, won: boolean, gs = won ? 200 : 80, rooms: HistoryEntry["rooms"] = ["common", "rare", null, "epic", "common", "uncommon", "legendary"]): HistoryEntry => ({
  date,
  mode: "normal",
  gs,
  won,
  rooms,
});

describe("computeStats", () => {
  it("is all zeros with no history", () => {
    const s = computeStats([], "2026-12-10");
    assert.deepEqual([s.played, s.wins, s.winRate, s.currentStreak, s.bestStreak, s.bestGs, s.emptySlots], [0, 0, 0, 0, 0, 0, 0]);
    assert.equal(s.tierCounts.legendary, 0);
  });

  it("counts plays, wins, win % and best GS", () => {
    const s = computeStats([entry("2026-12-02", true, 250), entry("2026-12-03", false, 90), entry("2026-12-04", true, 180)], "2026-12-04");
    assert.equal(s.played, 3);
    assert.equal(s.wins, 2);
    assert.equal(s.winRate, 67);
    assert.equal(s.bestGs, 250);
  });

  it("counts streaks of consecutive days won; a loss or a missed day ends them", () => {
    const history = [
      entry("2026-12-02", true),
      entry("2026-12-03", true),
      entry("2026-12-04", true),
      entry("2026-12-05", false),
      entry("2026-12-06", true),
      entry("2026-12-08", true), // the 7th was missed
      entry("2026-12-09", true),
    ];
    const s = computeStats(history, "2026-12-09");
    assert.equal(s.bestStreak, 3);
    assert.equal(s.currentStreak, 2);
  });

  it("keeps the current streak until today's puzzle is played, and drops it after a missed day", () => {
    const history = [entry("2026-12-08", true), entry("2026-12-09", true)];
    assert.equal(computeStats(history, "2026-12-10").currentStreak, 2, "today not played yet");
    assert.equal(computeStats(history, "2026-12-11").currentStreak, 0, "yesterday was missed");
    assert.equal(computeStats([...history, entry("2026-12-10", false)], "2026-12-10").currentStreak, 0);
  });

  it("counts every tier earned and the empty slots", () => {
    const s = computeStats([entry("2026-12-02", true), entry("2026-12-03", false)], "2026-12-03");
    assert.deepEqual(s.tierCounts, { common: 4, uncommon: 2, rare: 2, epic: 2, legendary: 2 });
    assert.equal(s.emptySlots, 2);
  });

  it("ignores pre-launch dates (the E2E date) and duplicate days", () => {
    assert.equal(countsForStats("2000-01-01"), false);
    const s = computeStats([entry("2000-01-01", true, 700), entry("2026-12-02", false), entry("2026-12-02", false)], "2026-12-02");
    assert.equal(s.played, 1);
    assert.equal(s.bestGs, 80);
  });
});
