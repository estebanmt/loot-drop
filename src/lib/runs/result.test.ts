import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { GAME_CONFIG } from "@/config/game";
import { bossRequirement } from "@/lib/scoring/boss";

import { checkReport, chooseReveal, parseReport, revealFromAnswers, revealFromPopularity, runResult, withAccepted, type FrozenRoom, type RevealPicks, type StoredGuess } from "./result";
import { RunRuleError } from "./rules";

// Ten games: popularity 100 … 10, tiers two by two from Common to Legendary.
const ROOM: FrozenRoom = {
  validGameIds: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  popularity: [100, 95, 80, 75, 60, 55, 40, 35, 20, 10],
  cutoffs: { common: 90, uncommon: 70, rare: 50, epic: 30 },
};
const ids = (list: { gameId: number }[]) => list.map((g) => g.gameId);

describe("reveal from the frozen popularity order", () => {
  it("lists the 3 most popular games and the best-known of the rarest tier, filling from the next tier", () => {
    const r = revealFromPopularity(ROOM);
    assert.equal(r.source, "popularity");
    assert.deepEqual(ids(r.common), [1, 2, 3]);
    assert.deepEqual(r.common.map((g) => g.tier), ["common", "common", "uncommon"]);
    // Legendary has two games (20 before 10), then Epic's best-known.
    assert.deepEqual(ids(r.rarest), [9, 10, 7]);
    assert.deepEqual(r.rarest.map((g) => g.tier), ["legendary", "legendary", "epic"]);
  });

  it("uses the configured counts", () => {
    assert.equal(GAME_CONFIG.result.revealCommon, 3);
    assert.equal(GAME_CONFIG.result.revealRarest, 3);
  });

  it("breaks ties by id and doesn't depend on the stored order", () => {
    const tied: FrozenRoom = { validGameIds: [3, 5, 8, 9, 12], popularity: [50, 50, 50, 1, 1], cutoffs: { common: 50, uncommon: 40, rare: 30, epic: 20 } };
    const r = revealFromPopularity(tied);
    assert.deepEqual(ids(r.common), [3, 5, 8]);
    assert.deepEqual(ids(r.rarest), [9, 12]);
  });

  it("never lists a game twice in a small room", () => {
    const small: FrozenRoom = { validGameIds: [1, 2, 3, 4], popularity: [10, 9, 2, 1], cutoffs: { common: 10, uncommon: 9, rare: 5, epic: 2 } };
    const r = revealFromPopularity(small);
    assert.deepEqual(ids(r.common), [1, 2, 3]);
    assert.deepEqual(ids(r.rarest), [4]);
    const one = revealFromPopularity({ validGameIds: [7], popularity: [5], cutoffs: { common: 5, uncommon: 4, rare: 3, epic: 2 } });
    assert.deepEqual(ids(one.common), [7]);
    assert.deepEqual(one.rarest, []);
  });
});

describe("reveal from real answers", () => {
  it("lists the games most players named and the ones fewest named", () => {
    const answers = new Map([
      [1, 50],
      [2, 30],
      [3, 30],
      [5, 12],
      [6, 4],
      [8, 1],
      [10, 1],
    ]);
    const r = revealFromAnswers(ROOM, answers);
    assert.equal(r.source, "answers");
    // 2 and 3 tie on 30: the more popular first.
    assert.deepEqual(ids(r.common), [1, 2, 3]);
    // 8 and 10 tie on 1: the less popular first; then 6 (4 players).
    assert.deepEqual(ids(r.rarest), [10, 8, 6]);
    assert.deepEqual(r.rarest.map((g) => g.tier), ["legendary", "epic", "rare"]);
  });

  it("fills the rarest from the frozen order when few games were named, and ignores games outside the set", () => {
    const r = revealFromAnswers(ROOM, new Map([[1, 90], [2, 10], [3, 5], [4, 1], [999, 40]]));
    assert.deepEqual(ids(r.common), [1, 2, 3]);
    assert.deepEqual(ids(r.rarest), [4, 9, 10]);
  });
});

describe("choosing the reveal's source", () => {
  it("switches to real answers once enough players answered the room", () => {
    const min = GAME_CONFIG.result.realAnswersMin;
    assert.equal(chooseReveal(ROOM, new Map([[1, min - 1]])).source, "popularity");
    assert.equal(chooseReveal(ROOM, new Map([[1, min - 2], [9, 1]])).source, "popularity");
    assert.equal(chooseReveal(ROOM, new Map([[1, min - 1], [9, 1]])).source, "answers");
    assert.equal(chooseReveal(ROOM, new Map(), 0).source, "answers");
    assert.equal(chooseReveal(ROOM, new Map()).source, "popularity");
  });
});

// A Normal run: correct rooms 1–5 (room 2 after a retry), room 6 two wrong guesses, room 7 a late answer.
const ROOMS = [
  { room: 1, result: "correct" as const, gameId: 1, tier: "common" as const, gs: 10 },
  { room: 2, result: "correct" as const, gameId: 9, tier: "legendary" as const, gs: 100 },
  { room: 3, result: "correct" as const, gameId: 5, tier: "rare" as const, gs: 45 },
  { room: 4, result: "correct" as const, gameId: 3, tier: "uncommon" as const, gs: 25 },
  { room: 5, result: "correct" as const, gameId: 7, tier: "epic" as const, gs: 70 },
  { room: 6, result: "wrong" as const, gameId: null, tier: null, gs: 0 },
  { room: 7, result: "timeout" as const, gameId: null, tier: null, gs: 0 },
].map((r) => ({ ...r, nameEsCl: `Categoría ${r.room}`, nameEn: `Category ${r.room}` }));
const GUESSES: StoredGuess[] = [
  { room: 1, gameId: 1, outcome: "correct" },
  { room: 2, gameId: 40, outcome: "retry" },
  { room: 2, gameId: 9, outcome: "correct" },
  { room: 3, gameId: 5, outcome: "correct" },
  { room: 4, gameId: 3, outcome: "correct" },
  { room: 5, gameId: 7, outcome: "correct" },
  { room: 6, gameId: 41, outcome: "retry" },
  { room: 6, gameId: 42, outcome: "wrong" },
  { room: 7, gameId: 2, outcome: "timeout" },
];
const NAMES = new Map([1, 2, 3, 5, 7, 9, 10, 40, 41, 42].map((id) => [id, `Game ${id}`]));
const reveals = new Map<number, RevealPicks>([1, 2, 3, 4, 5, 6, 7].map((room) => [room, revealFromPopularity(ROOM)]));

describe("the run's result", () => {
  const result = runResult({ runId: "r", date: "2026-12-09", mode: "normal", rooms: ROOMS, guesses: GUESSES, reveals, names: NAMES, reported: new Set(["6:42"]) });

  it("adds up the GS and decides the boss as the server does", () => {
    assert.equal(result.totalGs, 250);
    assert.deepEqual(result.boss, { won: true, gs: 250, requirement: bossRequirement("normal", "2026-12-09"), margin: 250 - bossRequirement("normal", "2026-12-09") });
    assert.equal(result.puzzleNumber, 9);
  });

  it("gives each room its answer, its wrong guesses in order and whether they were reported", () => {
    const [r1, r2, , , , r6, r7] = result.rooms;
    assert.deepEqual(r1.answer, { gameId: 1, name: "Game 1" });
    assert.deepEqual(r1.misses, []);
    assert.equal(r1.itemName?.en, "Common Weapon of Game 1");
    assert.deepEqual(r2.misses, [{ gameId: 40, name: "Game 40", reported: false }]);
    assert.deepEqual(r2.answer, { gameId: 9, name: "Game 9" });
    assert.equal(r6.answer, null);
    assert.equal(r6.itemName, null);
    assert.deepEqual(r6.misses, [
      { gameId: 41, name: "Game 41", reported: false },
      { gameId: 42, name: "Game 42", reported: true },
    ]);
    // A late answer isn't a wrong guess: the room just timed out.
    assert.equal(r7.status, "timeout");
    assert.deepEqual(r7.misses, []);
    assert.deepEqual(r7.category, { "es-CL": "Categoría 7", en: "Category 7" });
  });

  it("names the reveal's games", () => {
    assert.deepEqual(result.rooms[0].reveal.common[0], { gameId: 1, name: "Game 1", tier: "common" });
    assert.equal(result.rooms[0].reveal.source, "popularity");
  });

  it("refuses an unfinished run", () => {
    const open = ROOMS.map((r) => (r.room === 7 ? { ...r, result: null } : r));
    assert.throws(() => runResult({ runId: "r", date: "2026-12-09", mode: "normal", rooms: open, guesses: GUESSES, reveals, names: NAMES, reported: new Set() }));
    assert.throws(() => runResult({ runId: "r", date: "2026-12-09", mode: "normal", rooms: ROOMS.slice(0, 6), guesses: GUESSES, reveals, names: NAMES, reported: new Set() }));
  });
});

describe("answer reports", () => {
  const code = (fn: () => void) => {
    try {
      fn();
      return "ok";
    } catch (e) {
      assert.ok(e instanceof RunRuleError);
      assert.equal(e.status, 409);
      return e.code;
    }
  };

  it("accept a guess judged wrong, Normal's retry included, once the run is over", () => {
    assert.equal(code(() => checkReport(true, GUESSES, 6, 42)), "ok");
    assert.equal(code(() => checkReport(true, GUESSES, 6, 41)), "ok");
    assert.equal(code(() => checkReport(true, GUESSES, 2, 40)), "ok");
  });

  it("refuse an unfinished run, a correct answer, a late answer and a game not guessed in that room", () => {
    assert.equal(code(() => checkReport(false, GUESSES, 6, 42)), "run_not_finished");
    assert.equal(code(() => checkReport(true, GUESSES, 1, 1)), "not_reportable");
    assert.equal(code(() => checkReport(true, GUESSES, 7, 2)), "not_reportable");
    assert.equal(code(() => checkReport(true, GUESSES, 5, 42)), "not_reportable");
    assert.equal(code(() => checkReport(true, GUESSES, 6, 999)), "not_reportable");
  });

  it("validate the request body", () => {
    const ok = { runId: "8f0c1c34-3f0a-4c1e-9d55-1d2f5b7a9e01", playerId: "1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed", room: 6, gameId: 42 };
    assert.deepEqual(parseReport(ok), ok);
    assert.ok("error" in parseReport(null));
    assert.ok("error" in parseReport({ ...ok, runId: "nope" }));
    assert.ok("error" in parseReport({ ...ok, playerId: 5 }));
    assert.ok("error" in parseReport({ ...ok, room: 0 }));
    assert.ok("error" in parseReport({ ...ok, room: GAME_CONFIG.rooms + 1 }));
    assert.ok("error" in parseReport({ ...ok, room: "6" }));
    assert.ok("error" in parseReport({ ...ok, gameId: 1.5 }));
    assert.ok("error" in parseReport({ ...ok, gameId: -3 }));
  });
});

describe("withAccepted", () => {
  it("adds games accepted from reports at their stored popularity, ids kept ascending", () => {
    const room = withAccepted(ROOM, [
      { gameId: 11, popularity: 98 },
      { gameId: 0, popularity: 5 },
      { gameId: 3, popularity: 1 }, // already frozen: the frozen value stays
    ]);
    assert.deepEqual(room.validGameIds, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    assert.deepEqual(room.popularity, [5, 100, 95, 80, 75, 60, 55, 40, 35, 20, 10, 98]);
    assert.equal(room.cutoffs, ROOM.cutoffs);
    assert.equal(withAccepted(ROOM, []), ROOM);
    // A popular accepted game shows among the most common, with the tier the cutoffs give it.
    const reveal = revealFromPopularity(room);
    assert.deepEqual(ids(reveal.common), [1, 11, 2]);
    assert.equal(reveal.common[1].tier, "common");
  });
});

describe("the result's character (step 28)", () => {
  const result = (look?: string | null) => runResult({ runId: "r", date: "2026-12-09", mode: "normal", look, rooms: ROOMS, guesses: GUESSES, reveals, names: NAMES, reported: new Set() });
  it("the result returns the run's look; an unknown or missing one is the regular adventurer", () => {
    assert.equal(result("pirate").look, "pirate");
    for (const look of [undefined, null, "wizard"]) assert.equal(result(look).look, "adventurer");
  });
});
