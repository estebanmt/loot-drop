import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { cooldownFor, fitsVariety, isCoolingDown, scoredRoom, scoreRun } from "@/lib/puzzles/generator";
import { fitsRun } from "@/lib/puzzles/sample";
import { CATALOGUE_SIZE, category, games } from "@/lib/puzzles/test-fixtures";

import { checkReroll, rerollOptions, rerollPool, roomCategory, scoreWith, type RerollContext } from "./reroll";

const DATE = "2026-12-20";

// The puzzle: room 5 (genre:a) is rerolled. Two platform-group rooms already, so the variety limit (2 in Normal) is full.
const ROOMS = [
  category("platform:a", 0, 20),
  category("exclusive:a", 20, 40),
  category("developer:a", 40, 60),
  category("franchise:a", 60, 80),
  category("genre:a", 80, 100),
  category("range:a", 100, 120),
  category("titleWord:a", 120, 140),
];
const FITS = ["genre:b", "theme:b", "keyword:b", "gameMode:b", "year:b"];
const EXTRA = [
  category("genre:b", 200, 220),
  category("theme:b", 220, 240),
  category("keyword:b", 240, 260),
  category("gameMode:b", 260, 280),
  category("platformYear:b", 280, 300), // variety: a third platform-group room
  category("collection:a", 60, 80), // run rules: the same series as franchise:a (D55)
  category("publisher:b", 45, 65), // run rules: shares 15 of developer:a's 20 games (D31)
  category("engine:c", 300, 320), // cooldown: used the day before
  category("titleWord:b", 140, 160), // run rules: titleWord:a's template
  category("year:b", 320, 340),
];
const context = (over: Partial<RerollContext> = {}): RerollContext => ({
  categories: [...ROOMS, ...EXTRA],
  rooms: ROOMS,
  room: 5,
  mode: "normal",
  date: DATE,
  neighbours: [{ date: "2026-12-19", categoryKeys: ["engine:c"] }],
  ...over,
});
const keys = (list: readonly { key: string }[]) => list.map((c) => c.key).sort();

describe("rerollPool", () => {
  it("keeps only categories that fit the run rules, the variety limits and the cooldown", () => {
    const ctx = context();
    const pool = rerollPool(ctx);
    assert.deepEqual(keys(pool), [...FITS].sort());
    const others = ROOMS.filter((_, i) => i !== 4);
    const cooldown = cooldownFor(DATE, "normal", ctx.neighbours);
    for (const c of pool) {
      assert.ok(fitsRun(c, others), `${c.key}: run rules (D31)`);
      assert.ok(fitsVariety(c, others, "normal"), `${c.key}: variety`);
      assert.ok(!isCoolingDown(c, cooldown), `${c.key}: cooldown`);
    }
  });

  it("only draws from the engine's categories, so the pool rules hold, and never the current room", () => {
    const pool = rerollPool(context());
    const offered = new Set([...ROOMS, ...EXTRA]);
    assert.ok(pool.every((c) => offered.has(c)));
    assert.ok(!pool.some((c) => c.key === "genre:a"));
  });

  it("follows the room: another room's neighbours and limits", () => {
    // Rerolling room 1 (platform:a) frees one platform-group place: platformYear:b fits now.
    assert.ok(keys(rerollPool(context({ room: 1 }))).includes("platformYear:b"));
    // Without the cooldown's neighbour, engine:c fits.
    assert.ok(keys(rerollPool(context({ neighbours: [] }))).includes("engine:c"));
  });

  it("refuses a room that doesn't exist", () => {
    assert.throws(() => rerollPool(context({ room: 8 })));
    assert.throws(() => rerollPool(context({ room: 0 })));
  });
});

describe("rerollOptions", () => {
  it("offers up to 3 options from the pool, each of another template, with the new score", () => {
    const { options, poolSize } = rerollOptions(context());
    assert.equal(poolSize, FITS.length);
    assert.equal(options.length, 3);
    assert.equal(new Set(options.map((o) => o.category.templateId)).size, 3);
    for (const o of options) {
      assert.ok(FITS.includes(o.category.key));
      const expected = scoreRun(
        ROOMS.map((r, i) => scoredRoom(i === 4 ? o.category : r)),
        "normal",
      );
      assert.deepEqual(o.breakdown, expected);
    }
  });

  it("is reproducible per page", () => {
    const a = rerollOptions(context(), 0).options.map((o) => o.category.key);
    const b = rerollOptions(context(), 0).options.map((o) => o.category.key);
    assert.deepEqual(a, b);
    const pages = [1, 2, 3, 4].map((p) => rerollOptions(context(), p).options.map((o) => o.category.key).join());
    assert.ok(pages.some((p) => p !== a.join()), "other pages draw other options");
  });

  it("offers fewer when the pool is small, and none when nothing fits", () => {
    assert.equal(rerollOptions(context(), 0, 10).options.length, FITS.length);
    assert.equal(rerollOptions(context({ categories: ROOMS })).options.length, 0);
  });
});

describe("checkReroll", () => {
  it("accepts a category of the pool and refuses the rest", () => {
    const ok = checkReroll(context(), "year:b");
    assert.ok(!("error" in ok) && ok.key === "year:b");
    for (const key of ["platformYear:b", "collection:a", "publisher:b", "engine:c", "titleWord:b", "genre:a"]) {
      const r = checkReroll(context(), key);
      assert.ok("error" in r && /no longer fits/.test(r.error), key);
    }
    const unknown = checkReroll(context(), "platform:zzz");
    assert.ok("error" in unknown && /isn't one the engine builds/.test(unknown.error));
  });
});

describe("scoreWith", () => {
  it("replaces only the given room", () => {
    const scored = ROOMS.map(scoredRoom);
    const replacement = scoredRoom(EXTRA[0]);
    assert.deepEqual(scoreWith(scored, 5, replacement, "normal"), scoreRun([...scored.slice(0, 4), replacement, ...scored.slice(5)], "normal"));
  });
});

describe("roomCategory", () => {
  const indexById = new Map(games.map((g, i) => [g.id, i]));
  const built = new Map(ROOMS.map((c) => [c.key, c]));
  const stored = {
    room: 3,
    categoryKey: "developer:a",
    templateId: "developer",
    nameEsCl: "x",
    nameEn: "x",
    validGameIds: [400, 410],
    totalGames: 2,
    eligibleGames: 2,
    topQuartileGames: 0,
  };

  it("uses the built category when the engine still builds the key", () => {
    assert.equal(roomCategory(stored, built, indexById, CATALOGUE_SIZE, "normal"), ROOMS[2]);
  });

  it("stands in for a key the engine no longer builds, with the stored games and names", () => {
    const gone = { ...stored, categoryKey: "developer:gone", nameEsCl: "Juegos de Gone", nameEn: "Gone games", validGameIds: [400, 410, 99_999] };
    const c = roomCategory(gone, built, indexById, CATALOGUE_SIZE, "normal");
    assert.deepEqual([...c.members], [40, 41]);
    assert.equal(c.values[0].key, "developer:gone");
    assert.deepEqual(c.names, { "es-CL": "Juegos de Gone", en: "Gone games" });
    // It takes part in the run rules: a category with the same name or games is refused next to it.
    assert.equal(fitsRun(category("publisher:x", 40, 42), [c]), false);
  });
});
