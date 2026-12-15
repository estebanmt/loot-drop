import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { GAME_CONFIG, modeConfig } from "@/config/game";
import { LOOK_IDS } from "@/lib/character/looks";

import { answerView, publicPuzzle, runView, type StoredRoom } from "./views";

const T0 = Date.UTC(2026, 11, 5, 12);
const roomNames = [1, 2, 3, 4, 5, 6, 7].map((room) => ({ room, nameEsCl: `Sala ${room}`, nameEn: `Room ${room}` }));

/** Keys that would leak a room's answers or its tier boundaries. */
const SECRET_KEYS = ["validGameIds", "popularity", "cutoffs", "categoryKey", "templateId", "totalGames", "eligibleGames", "ease"];
function keysOf(value: unknown, into = new Set<string>()): Set<string> {
  if (Array.isArray(value)) value.forEach((v) => keysOf(v, into));
  else if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) {
      into.add(k);
      keysOf(v, into);
    }
  }
  return into;
}

describe("publicPuzzle", () => {
  it("has the number, timer, attempts and slots, but no room names and no answer data", () => {
    const view = publicPuzzle({ date: "2026-12-05", mode: "hardcore" });
    assert.equal(view.number, 5);
    assert.equal(view.timerSeconds, modeConfig("hardcore").roomTimerSeconds);
    assert.equal(view.attemptsPerRoom, 1);
    assert.equal(view.rooms.length, GAME_CONFIG.rooms);
    assert.deepEqual(view.rooms[0], { room: 1, slot: "weapon" });
    const keys = keysOf(view);
    assert.equal(keys.has("name"), false, "room names wait for the room to start (D36)");
    for (const k of SECRET_KEYS) assert.equal(keys.has(k), false, `${k} leaked`);
  });
});

describe("runView", () => {
  const stored: StoredRoom[] = [
    { room: 1, startedAtMs: T0, wrongGuesses: 0, result: "correct", gameId: 1020, tier: "epic", gs: 40 },
    { room: 2, startedAtMs: T0, wrongGuesses: 1, result: "wrong", gameId: null, tier: null, gs: 0 },
    { room: 3, startedAtMs: T0, wrongGuesses: 1, result: null, gameId: null, tier: null, gs: 0 },
  ];
  const view = runView({ runId: "r", date: "2026-12-05", mode: "normal", rooms: stored, gameNames: new Map([[1020, "Chrono Trigger"]]), roomNames });

  it("shows pending, open and resolved rooms with the player's own loot", () => {
    assert.equal(view.rooms.length, GAME_CONFIG.rooms);
    assert.equal(view.currentRoom, 3);
    assert.equal(view.finished, false);
    assert.equal(view.totalGs, 40);
    assert.equal(view.rooms[0].status, "correct");
    assert.equal(view.rooms[0].gameName, "Chrono Trigger");
    assert.equal(view.rooms[0].itemName?.en.includes("Chrono Trigger"), true);
    assert.equal(view.rooms[1].status, "wrong");
    assert.equal(view.rooms[2].status, "open");
    assert.equal(view.rooms[2].attemptsLeft, 1);
    assert.equal(view.rooms[2].endsAt, new Date(T0 + 30_000).toISOString());
    assert.equal(view.rooms[3].status, "pending");
  });

  it("names only the rooms that have started (D36)", () => {
    assert.deepEqual(view.rooms[0].name, { "es-CL": "Sala 1", en: "Room 1" });
    assert.deepEqual(view.rooms[1].name, { "es-CL": "Sala 2", en: "Room 2" });
    assert.deepEqual(view.rooms[2].name, { "es-CL": "Sala 3", en: "Room 3" });
    for (const r of view.rooms.slice(3)) assert.equal(r.name, undefined, `room ${r.room}`);
  });

  it("never names a valid answer for rooms the player missed", () => {
    assert.equal(view.rooms[1].gameId, undefined);
    const keys = keysOf(view);
    for (const k of SECRET_KEYS) assert.equal(keys.has(k), false, `${k} leaked`);
  });

  it("reports the boss outcome only when given (finished runs)", () => {
    assert.equal("boss" in view, false);
  });
});

describe("answerView", () => {
  const run = runView({ runId: "r", date: "2026-12-05", mode: "normal", rooms: [], gameNames: new Map(), roomNames });
  it("a valid answer carries its loot", () => {
    const view = answerView({ kind: "correct", tier: "rare", gs: 20, room: 3, gameName: "Okami" }, run);
    assert.equal(view.valid, true);
    assert.deepEqual(Object.keys(view).sort(), ["gameName", "gs", "itemName", "run", "tier", "valid"]);
  });
  it("a wrong answer, a retry or a late answer says only that: no game, tier or hint of the valid set", () => {
    for (const kind of ["retry", "wrong", "timeout"] as const) {
      const view = answerView({ kind }, run);
      assert.deepEqual(Object.keys(view).sort(), ["retryAllowed", "run", "timedOut", "valid"], kind);
      assert.equal(view.valid, false);
      if (!view.valid) {
        assert.equal(view.retryAllowed, kind === "retry");
        assert.equal(view.timedOut, kind === "timeout");
      }
      const keys = keysOf(view);
      for (const k of SECRET_KEYS) assert.equal(keys.has(k), false, `${k} leaked`);
    }
  });
});

describe("the run's character (step 28)", () => {
  const view = (look?: string | null) => runView({ runId: "r", date: "2026-12-05", mode: "normal", look, rooms: [], gameNames: new Map(), roomNames });
  it("the view returns the run's look", () => {
    for (const id of LOOK_IDS) assert.equal(view(id).look, id);
  });
  it("a run from before step 28, or with an id this code doesn't know, reads as the regular adventurer", () => {
    for (const look of [undefined, null, "", "wizard"]) assert.equal(view(look).look, "adventurer");
  });
});
