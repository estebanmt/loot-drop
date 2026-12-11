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
  it("keeps the rooms in the order given, not by ease (D51: no difficulty arc)", () => {
    const rooms = freezeRooms(run(), games);
    assert.deepEqual(
      rooms.map((r) => r.categoryKey),
      run().map((c) => c.key),
    );
    assert.deepEqual(rooms.map((r) => r.room), [1, 2, 3, 4, 5, 6, 7]);
    // Room 1 ("platform:a", the least popular games) is the hardest: sorting by ease would have moved it.
    assert.ok(rooms[0].ease < rooms[1].ease);
    assert.deepEqual(rooms.map((r) => r.ease), run().map((c) => easeOf(c, games)));
  });

  it("stores names in both languages and the valid games' catalogue ids, ascending", () => {
    const [, second] = freezeRooms(run(), games);
    assert.equal(second.nameEn, "genre:b (en)");
    assert.equal(second.nameEsCl, "genre:b (es)");
    assert.equal(second.validGameIds.length, 100);
    assert.deepEqual(second.validGameIds.slice(0, 3), [0, 10, 20]);
    assert.equal(second.ease, easeOf(category("genre:b", 0, 100), games));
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
