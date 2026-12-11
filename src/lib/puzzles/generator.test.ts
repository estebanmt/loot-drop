import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { GAME_CONFIG } from "@/config/game";

import { easeOf, freezeRooms } from "./freeze";
import {
  cooldownFor,
  familiarityOf,
  fitsVariety,
  generateCandidates,
  groupsOf,
  isCoolingDown,
  kindsOf,
  poolFitOf,
  scoreRun,
  subjectKeyOf,
  valueKeysOf,
  type NeighbourPuzzle,
} from "./generator";
import { fitsRun } from "./sample";
import { category, games } from "./test-fixtures";

const GEN = GAME_CONFIG.generator;
const DATE = "2026-12-20";

/** 48 categories of 20 games each, none sharing a game, over every facet group. */
const KEYS = [
  ...["a", "b", "c", "d"].map((s) => `platform:${s}`),
  ...["a", "b", "c"].map((s) => `exclusive:${s}`),
  ...["a", "b", "c", "d"].map((s) => `developer:${s}`),
  ...["a", "b", "c"].map((s) => `publisher:${s}`),
  ...["a", "b", "c", "d"].map((s) => `franchise:${s}`),
  ...["x", "y"].map((s) => `collection:${s}`),
  ...["a", "b", "c", "d"].map((s) => `genre:${s}`),
  ...["e", "f", "g"].map((s) => `genre:${s}+decade:1990`),
  ...["e", "f"].map((s) => `genre:${s}+decade:2000`),
  ...["a", "b"].map((s) => `keyword:${s}`),
  ...["a", "b"].map((s) => `theme:${s}`),
  ...["a", "b", "c", "d"].map((s) => `range:${s}`),
  ...["a", "b"].map((s) => `year:${s}`),
  ...["a", "b", "c", "d", "e", "f"].map((s) => `titleWord:${s}`),
  "gameType:remakes",
  ...["a", "b"].map((s) => `engine:${s}`),
];
const pool = () => KEYS.map((key, i) => category(key, i * 20, i * 20 + 20, valueKeysOf(key).map((v) => v.split(":")[0]).join("+")));
const keysOf = (c: { categories: { key: string }[] }) => c.categories.map((k) => k.key);

describe("generateCandidates", () => {
  it("gives the same candidates for the same date, and other ones for other dates", () => {
    const a = generateCandidates(pool(), "normal", DATE, []);
    const b = generateCandidates(pool(), "normal", DATE, []);
    assert.equal(a.candidates.length, GEN.candidatesPerDay);
    assert.deepEqual(a.candidates.map(keysOf), b.candidates.map(keysOf));
    assert.deepEqual(
      a.candidates.map((c) => c.breakdown.score),
      b.candidates.map((c) => c.breakdown.score),
    );
    const others = ["2026-12-21", "2026-12-22", "2027-03-01"].map((d) => generateCandidates(pool(), "normal", d, []).candidates.map(keysOf));
    assert.ok(others.some((o) => JSON.stringify(o) !== JSON.stringify(a.candidates.map(keysOf))));
  });

  it("ranks candidates by score, keeps the run rules and the variety limits, and makes the candidates differ", () => {
    const { candidates } = generateCandidates(pool(), "normal", DATE, []);
    for (let i = 1; i < candidates.length; i++) assert.ok(candidates[i - 1].breakdown.score >= candidates[i].breakdown.score);
    for (const c of candidates) {
      assert.equal(c.categories.length, GAME_CONFIG.rooms);
      c.categories.forEach((room, i) => {
        const before = c.categories.slice(0, i);
        assert.ok(fitsRun(room, before), room.key);
        assert.ok(fitsVariety(room, before, "normal"), room.key);
      });
      for (const group of Object.keys(GEN.facetGroups)) {
        const rooms = c.categories.filter((k) => groupsOf(k.key).has(group)).length;
        assert.ok(rooms <= GEN.maxRoomsPerGroup.normal, `${rooms} rooms touch ${group}`);
      }
    }
    for (let i = 0; i < candidates.length; i++) {
      for (let j = i + 1; j < candidates.length; j++) {
        const shared = keysOf(candidates[j]).filter((k) => keysOf(candidates[i]).includes(k)).length;
        assert.ok(shared <= GEN.maxSharedCategories, `candidates ${i} and ${j} share ${shared}`);
      }
    }
  });

  it("keeps the rooms in the order they were drawn: no difficulty arc (D51)", () => {
    const { candidates } = generateCandidates(pool(), "normal", DATE, []);
    for (const c of candidates) {
      const rooms = freezeRooms(c.categories, games);
      assert.deepEqual(rooms.map((r) => r.categoryKey), keysOf(c));
      assert.deepEqual(rooms.map((r) => r.room), [1, 2, 3, 4, 5, 6, 7]);
    }
    // The fixture's categories have very different ease; drawn at random, some run isn't sorted by it.
    const sortedByEase = (c: (typeof candidates)[number]) =>
      c.categories.every((k, i, all) => i === 0 || easeOf(all[i - 1], games) >= easeOf(k, games));
    assert.ok(candidates.some((c) => !sortedByEase(c)));
  });

  it("leaves out what the neighbouring days used", () => {
    const yesterday: NeighbourPuzzle = {
      date: "2026-12-19",
      categoryKeys: ["platform:a", "developer:a", "franchise:a", "genre:e+decade:1990", "range:a", "titleWord:a", "keyword:a"],
    };
    const { candidates, available, total } = generateCandidates(pool(), "normal", DATE, [yesterday]);
    assert.ok(available < total);
    for (const c of candidates) {
      for (const k of keysOf(c)) {
        assert.ok(!yesterday.categoryKeys.includes(k), `${k} was used yesterday`);
        assert.ok(!k.startsWith("genre:e+"), `${k} repeats yesterday's genre`);
        assert.ok(!k.startsWith("titleWord:"), `${k}: no title-word room two days running`);
      }
    }
    // The same puzzle a month away cools nothing down.
    const far = generateCandidates(pool(), "normal", DATE, [{ ...yesterday, date: "2026-11-20" }]);
    assert.equal(far.available, far.total);
  });
});

describe("cooldownFor", () => {
  const used = ["platform:a", "genre:e+decade:1990", "range:a", "titleWord:a", "franchise:x"];
  const at = (days: number) => cooldownFor(DATE, "normal", [{ date: addDays(DATE, -days), categoryKeys: used }]);

  it("cools categories for `categoryDays`, values for `valueDays`, title words for a day", () => {
    const { categoryDays, valueDays } = GEN.cooldown;
    const near = at(1);
    assert.ok(near.categories.has("platform:a") && near.values.has("platform:a"));
    assert.ok(near.values.has("genre:e"));
    assert.ok(near.kinds.has("titleWord"));
    const mid = at(valueDays.normal + 1);
    assert.ok(mid.categories.has("platform:a"));
    assert.ok(!mid.values.has("platform:a") && !mid.kinds.has("titleWord"));
    const after = at(categoryDays.normal + 1);
    assert.equal(after.categories.size + after.values.size + after.overlapping.size + after.kinds.size, 0);
    // The cooldown looks both ways, and the day itself doesn't count.
    assert.ok(cooldownFor(DATE, "normal", [{ date: addDays(DATE, 2), categoryKeys: used }]).categories.has("platform:a"));
    assert.equal(cooldownFor(DATE, "normal", [{ date: DATE, categoryKeys: used }]).categories.size, 0);
  });

  it("doesn't cool down years, decades and ranges as values, only as whole categories", () => {
    const near = at(1);
    assert.ok(!near.values.has("decade:1990") && !near.values.has("range:a"));
    assert.ok(near.categories.has("range:a"));
    const sameDecade = category("genre:f+decade:1990", 0, 20, "genre+decade");
    assert.equal(isCoolingDown(sameDecade, near), false);
  });

  it("treats a franchise and a collection of one series as one subject", () => {
    const near = at(1);
    assert.equal(subjectKeyOf("collection:x"), subjectKeyOf("franchise:x"));
    assert.ok(isCoolingDown(category("collection:x", 0, 20), near));
    assert.ok(isCoolingDown(category("franchise:x+platform:b", 0, 20, "franchise+platform"), near));
    // Ten days on the value is free again, but the category (in either form) still waits.
    const later = at(GEN.cooldown.valueDays.normal + 1);
    assert.ok(isCoolingDown(category("collection:x", 0, 20), later));
    assert.equal(isCoolingDown(category("franchise:x+platform:b", 0, 20, "franchise+platform"), later), false);
  });

  it("refuses a category sharing most of its games with one used in the last days", () => {
    const near = at(1);
    const mario = category("franchise:m", 0, 100);
    const marioTitles = category("titleWord:mario", 10, 90);
    assert.ok(isCoolingDown(marioTitles, near, [mario]));
    assert.equal(isCoolingDown(category("developer:z", 200, 260), near, [mario]), false);
  });
});

describe("fitsVariety", () => {
  it("allows at most `maxRoomsPerGroup` rooms per facet group and `maxRoomsPerKind` per kind", () => {
    const picks = [category("platform:a", 0, 20), category("exclusive:b", 20, 40)];
    assert.equal(fitsVariety(category("platformCount:12", 40, 60), picks, "normal"), false);
    assert.equal(fitsVariety(category("developer:a", 40, 60), picks, "normal"), true);
    const genres = [category("genre:a", 0, 20), category("genre:b+decade:1990", 20, 40, "genre+decade")];
    assert.equal(fitsVariety(category("genre:c+platform:a", 40, 60, "genre+platform"), genres, "hardcore"), true);
    const three = [...genres, category("genre:c+platform:a", 40, 60, "genre+platform")];
    assert.equal(fitsVariety(category("genre:d+range:a", 60, 80, "genre+range"), three, "hardcore"), false);
    assert.deepEqual([...kindsOf("genre:c+platform:a")], ["genre", "platform"]);
  });
});

describe("scoreRun", () => {
  const room = (categoryKey: string, eligibleGames: number, topQuartileGames: number, totalGames = eligibleGames) => ({
    categoryKey,
    totalGames,
    eligibleGames,
    topQuartileGames,
  });

  it("scores pool sizes 1 at the middle of the range on a log scale, and low at its ends", () => {
    const { minGames, maxGames } = GAME_CONFIG.modes.normal.pool;
    const middle = Math.sqrt(minGames * maxGames);
    assert.ok(Math.abs(poolFitOf(room("platform:a", middle, 30), "normal") - 1) < 1e-9);
    assert.ok(Math.abs(poolFitOf(room("platform:a", minGames, 30), "normal") - GEN.score.poolFitAtEdge) < 1e-9);
    assert.ok(Math.abs(poolFitOf(room("range:a", maxGames * 5, 30), "normal") - GEN.score.poolFitAtEdge) < 1e-9);
    assert.equal(familiarityOf(room("platform:a", 100, GEN.score.familiarTarget.normal * 2), "normal"), 1);
    assert.equal(familiarityOf(room("platform:a", 100, 0, 100), "hardcore"), 1);
  });

  it("weighs the worst room's familiarity, the data's coverage and the variety", () => {
    const full = Array.from({ length: 7 }, (_, i) => room(["platform", "developer", "franchise", "genre", "range", "titleWord", "publisher"][i] + ":a", 126, 30));
    const good = scoreRun(full, "normal");
    assert.equal(good.familiarity, 1);
    assert.equal(good.variety, 1);
    const oneHard = scoreRun([...full.slice(0, 6), room("publisher:a", 126, 0)], "normal");
    assert.ok(oneHard.familiarity < 1 - GEN.score.worstRoomWeight + 0.2, "one unanswerable room weighs more than 1/7");
    const keywords = scoreRun(full.map((r, i) => (i < 3 ? { ...r, categoryKey: `keyword:k${i}` } : r)), "normal");
    assert.ok(keywords.coverage < good.coverage);
    assert.ok(keywords.score < good.score);
  });
});

function addDays(date: string, days: number) {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}
