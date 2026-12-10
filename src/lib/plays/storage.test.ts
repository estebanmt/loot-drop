import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { RunView } from "@/lib/runs/views";

import { forgetRun, getPlayerId, loadCachedRun, loadHistory, loadStats, memoryStore, recordResult, saveCachedRun } from "./storage";

const run = (date: string, gs: number, won: boolean): RunView => ({
  runId: "11111111-1111-4111-8111-111111111111",
  date,
  mode: "normal",
  puzzleNumber: 5,
  currentRoom: null,
  totalGs: gs,
  finished: true,
  boss: { won, gs, requirement: 150, margin: gs - 150 },
  rooms: [1, 2, 3, 4, 5, 6, 7].map((room) => ({
    room,
    slot: "weapon",
    status: room === 3 ? "timeout" : "correct",
    ...(room === 3 ? {} : { tier: "rare" as const }),
    gs: room === 3 ? 0 : 45,
  })),
  serverNow: "2026-12-05T12:00:00.000Z",
});

describe("getPlayerId", () => {
  it("creates a UUID once and keeps it", () => {
    const store = memoryStore();
    const id = getPlayerId(store);
    assert.match(id, /^[0-9a-f-]{36}$/);
    assert.equal(getPlayerId(store), id);
  });
  it("replaces a corrupted id", () => {
    const store = memoryStore();
    store.setItem("loot-drop:player-id", "not-a-uuid");
    assert.notEqual(getPlayerId(store), "not-a-uuid");
  });
});

describe("run cache", () => {
  it("saves, loads and clears a day's run per mode", () => {
    const store = memoryStore();
    saveCachedRun(store, run("2026-12-05", 270, true), "2026-12-05", "normal");
    assert.equal(loadCachedRun(store, "2026-12-05", "normal")?.totalGs, 270);
    assert.equal(loadCachedRun(store, "2026-12-05", "hardcore"), null);
    saveCachedRun(store, null, "2026-12-05", "normal");
    assert.equal(loadCachedRun(store, "2026-12-05", "normal"), null);
  });
  it("ignores corrupted data", () => {
    const store = memoryStore();
    store.setItem("loot-drop:run:2026-12-05:normal", "{oops");
    assert.equal(loadCachedRun(store, "2026-12-05", "normal"), null);
  });
});

describe("history", () => {
  it("records one entry per day with the rooms' tiers, and forgets a reset day", () => {
    const store = memoryStore();
    recordResult(store, run("2026-12-05", 270, true));
    recordResult(store, run("2026-12-04", 100, false));
    const again = recordResult(store, run("2026-12-05", 270, true));
    assert.deepEqual(again.map((h) => h.date), ["2026-12-04", "2026-12-05"]);
    assert.deepEqual(again[1].rooms, ["rare", "rare", null, "rare", "rare", "rare", "rare"]);
    assert.equal(again[1].won, true);
    forgetRun(store, "2026-12-05", "normal");
    assert.deepEqual(loadHistory(store, "normal").map((h) => h.date), ["2026-12-04"]);
  });
});

describe("loadStats", () => {
  it("gives each mode's numbers from its own history (spec §9)", () => {
    const store = memoryStore();
    // Normal: won the 5th and 6th, lost the 7th, won the 9th and 10th (today). Pre-launch dates never count (D18).
    recordResult(store, run("2026-12-05", 270, true));
    recordResult(store, run("2026-12-06", 315, true));
    recordResult(store, run("2026-12-07", 90, false));
    recordResult(store, run("2026-12-09", 180, true));
    recordResult(store, run("2026-12-10", 225, true));
    recordResult(store, run("2000-01-01", 600, true));
    const stats = loadStats(store, "2026-12-10");
    assert.deepEqual(
      {
        played: stats.normal.played,
        wins: stats.normal.wins,
        winRate: stats.normal.winRate,
        currentStreak: stats.normal.currentStreak,
        bestStreak: stats.normal.bestStreak,
        bestGs: stats.normal.bestGs,
      },
      { played: 5, wins: 4, winRate: 80, currentStreak: 2, bestStreak: 2, bestGs: 315 },
    );
    // Six rare items and one timeout per run.
    assert.equal(stats.normal.tierCounts.rare, 30);
    assert.equal(stats.normal.tierCounts.legendary, 0);
    assert.equal(stats.normal.emptySlots, 5);
    // Hardcore has no runs: zeros, not borrowed from Normal.
    assert.deepEqual({ played: stats.hardcore.played, winRate: stats.hardcore.winRate, bestGs: stats.hardcore.bestGs }, { played: 0, winRate: 0, bestGs: 0 });
  });

  it("keeps the current streak through a day not played yet, and ends it after a missed day", () => {
    const store = memoryStore();
    recordResult(store, run("2026-12-08", 200, true));
    recordResult(store, run("2026-12-09", 200, true));
    assert.equal(loadStats(store, "2026-12-10").normal.currentStreak, 2);
    assert.equal(loadStats(store, "2026-12-11").normal.currentStreak, 0);
    assert.equal(loadStats(store, "2026-12-11").normal.bestStreak, 2);
  });
});
