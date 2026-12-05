import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { RunView } from "@/lib/runs/views";

import { forgetRun, getPlayerId, loadCachedRun, loadHistory, memoryStore, recordResult, saveCachedRun } from "./storage";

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
