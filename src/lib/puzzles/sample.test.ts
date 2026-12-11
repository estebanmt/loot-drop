import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { dateSeed, fitsRun, pickSampleRooms, subjectOf } from "./sample";
import { category } from "./test-fixtures";

const pool = () => [
  category("platform:n64", 0, 100),
  category("platform:saturn", 100, 200),
  category("genre:rpg", 200, 300),
  category("genre:rpg+platform:n64", 0, 20, "genre+platform"),
  category("developer:capcom", 300, 400),
  category("franchise:ff", 400, 450),
  category("collection:ff", 405, 450),
  category("theme:horror", 500, 600),
  category("engine:ue3", 600, 700),
  category("publisher:sega", 700, 800),
  category("year:2001", 800, 900),
];

describe("fitsRun", () => {
  it("refuses a repeated template, facet value, name, or a heavy overlap", () => {
    const n64 = pool()[0];
    assert.equal(fitsRun(pool()[1], [n64]), false); // second "platform" room
    assert.equal(fitsRun(pool()[3], [pool()[2]]), false); // shares genre:rpg
    assert.equal(fitsRun(pool()[6], [pool()[5]]), false); // collection:ff is 100% inside franchise:ff
    assert.equal(fitsRun(pool()[4], [n64]), true);
  });

  it("counts a franchise and a collection of one series, and the listed Mario values, as one subject", () => {
    // No games shared, so only the subject rule can refuse them.
    assert.equal(fitsRun(category("collection:castlevania", 900, 950), [category("franchise:castlevania", 800, 850)]), false);
    assert.equal(fitsRun(category("collection:super-mario", 900, 950), [category("franchise:mario-bros", 800, 850)]), false);
    assert.equal(fitsRun(category("titleWord:mario", 900, 950), [category("franchise:zelda", 800, 850)]), true);
    assert.equal(subjectOf("platform:n64"), "platform:n64");
  });
});

describe("pickSampleRooms", () => {
  it("takes the preferred categories that exist, then fills the run without breaking the rules", () => {
    const picks = pickSampleRooms(pool(), "normal", 1, ["platform:n64", "missing:key", "franchise:ff"]);
    assert.equal(picks.length, 7);
    assert.deepEqual(picks.slice(0, 2).map((c) => c.key), ["platform:n64", "franchise:ff"]);
    for (let i = 0; i < picks.length; i++) assert.ok(fitsRun(picks[i], picks.slice(0, i)), picks[i].key);
  });

  it("is reproducible for a date", () => {
    const a = pickSampleRooms(pool(), "normal", dateSeed("2026-12-05"), []).map((c) => c.key);
    const b = pickSampleRooms(pool(), "normal", dateSeed("2026-12-05"), []).map((c) => c.key);
    assert.deepEqual(a, b);
    assert.equal(dateSeed("2000-01-01"), 20000101);
  });
});
