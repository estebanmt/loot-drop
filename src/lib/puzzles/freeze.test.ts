import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { GAME_CONFIG } from "@/config/game";
import { tierForPopularity } from "@/lib/rarity/tiers";

import { easeOf, freezeRooms, seedDecision } from "./freeze";
import { lockDecision, lockRoom } from "./lock";
import { category, games } from "./test-fixtures";

// Seven disjoint categories; later ones hold less popular games, and "small" holds few.
const run = () => [
  category("platform:a", 600, 700),
  category("genre:b", 0, 100),
  category("developer:c", 100, 200),
  category("franchise:d", 300, 310),
  category("theme:e", 200, 300),
  category("decade:f", 400, 500),
  category("engine:g", 500, 600),
];

describe("freezeRooms", () => {
  it("orders rooms from easiest to hardest by total popularity", () => {
    const rooms = freezeRooms(run(), games);
    assert.deepEqual(
      rooms.map((r) => r.categoryKey),
      ["genre:b", "developer:c", "theme:e", "decade:f", "engine:g", "platform:a", "franchise:d"],
    );
    assert.deepEqual(rooms.map((r) => r.room), [1, 2, 3, 4, 5, 6, 7]);
    for (let i = 1; i < rooms.length; i++) assert.ok(rooms[i - 1].ease >= rooms[i].ease);
  });

  it("stores names in both languages and the valid games' catalogue ids, ascending", () => {
    const [first] = freezeRooms(run(), games);
    assert.equal(first.nameEn, "genre:b (en)");
    assert.equal(first.nameEsCl, "genre:b (es)");
    assert.equal(first.validGameIds.length, 100);
    assert.deepEqual(first.validGameIds.slice(0, 3), [0, 10, 20]);
    assert.equal(first.ease, easeOf(category("genre:b", 0, 100), games));
  });

  it("refuses a run without exactly one category per room, or with a repeat", () => {
    assert.throws(() => freezeRooms(run().slice(0, 6), games), new RegExp(`${GAME_CONFIG.rooms} rooms`));
    const repeated = run();
    repeated[6] = category("genre:b", 0, 100);
    assert.throws(() => freezeRooms(repeated, games), /repeated/);
  });
});

describe("lockRoom", () => {
  it("snapshots popularity in valid-id order and returns cutoffs that reproduce the tiers", () => {
    const ids = [10, 20, 30, 40];
    const popularity = new Map([
      [10, 0.9],
      [20, 0.5],
      [40, 0.1],
    ]);
    const locked = lockRoom(ids, popularity, "normal");
    assert.deepEqual(locked.popularity, [0.9, 0.5, 0, 0.1]); // 30 has no popularity row: 0
    assert.equal(tierForPopularity(0.9, locked.cutoffs), "common");
    assert.equal(tierForPopularity(0, locked.cutoffs), "legendary");
  });

  it("doesn't change its inputs", () => {
    const ids = [1, 2];
    const popularity = new Map([[1, 0.4]]);
    lockRoom(ids, popularity, "hardcore");
    assert.deepEqual(ids, [1, 2]);
    assert.deepEqual([...popularity], [[1, 0.4]]);
  });
});

describe("immutability decisions", () => {
  it("locks only approved puzzles, and a locked puzzle stays as it is", () => {
    assert.equal(lockDecision("approved"), "lock");
    assert.equal(lockDecision("locked"), "already-locked");
    assert.equal(lockDecision("candidate"), "not-approved");
  });

  it("the sample seed never overwrites a played day unless forced", () => {
    assert.equal(seedDecision(undefined, false), "create");
    assert.equal(seedDecision({ hasRuns: false }, false), "replace");
    assert.equal(seedDecision({ hasRuns: true }, false), "refuse");
    assert.equal(seedDecision({ hasRuns: true }, true), "replace");
  });
});
