import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { parseSearch, shapeResults, type SearchRow } from "./search";

describe("parseSearch", () => {
  it("requires a known mode", () => {
    assert.equal(parseSearch("zelda", null).ok, false);
    assert.equal(parseSearch("zelda", "easy").ok, false);
  });

  it("gives no results under 2 characters in either mode", () => {
    assert.deepEqual(parseSearch("z", "normal"), { ok: true, query: "z", mode: "normal", empty: true });
    assert.deepEqual(parseSearch(" ", "hardcore"), { ok: true, query: "", mode: "hardcore", empty: true });
  });

  it("searches fuzzily from 2 characters in Normal, with covers", () => {
    assert.deepEqual(parseSearch("ff", "normal"), { ok: true, query: "ff", mode: "normal", exactOnly: false, covers: true });
  });

  it("only allows exact name or alias matches under 4 characters in Hardcore (the alias exception)", () => {
    assert.deepEqual(parseSearch("FF7", "hardcore"), { ok: true, query: "FF7", mode: "hardcore", exactOnly: true, covers: false });
    assert.deepEqual(parseSearch("zeld", "hardcore"), { ok: true, query: "zeld", mode: "hardcore", exactOnly: false, covers: false });
  });

  it("trims and collapses spaces, and refuses very long queries", () => {
    const parsed = parseSearch("  super   mario  ", "normal");
    assert.equal(parsed.ok && parsed.query, "super mario");
    assert.equal(parseSearch("x".repeat(101), "normal").ok, false);
  });
});

describe("shapeResults", () => {
  const row = (over: Partial<SearchRow>): SearchRow => ({
    id: 1,
    name: "Game",
    gameType: "main_game",
    releaseYear: 2000,
    coverImageId: "abc",
    ...over,
  });

  it("has no year unless two results share a name (D10, D19)", () => {
    const [one] = shapeResults([row({})], false);
    assert.deepEqual(one, { id: 1, name: "Game" });
    const twins = shapeResults([row({ id: 1, name: "Resident Evil 4", releaseYear: 2005 }), row({ id: 2, name: "Resident Evil 4", gameType: "remake", releaseYear: 2023 })], false);
    assert.deepEqual(twins, [
      { id: 1, name: "Resident Evil 4", year: 2005 },
      { id: 2, name: "Resident Evil 4", badge: "remake", year: 2023 },
    ]);
  });

  it("badges remakes and remasters and adds covers only when asked", () => {
    const [r] = shapeResults([row({ gameType: "remaster" })], true);
    assert.equal(r.badge, "remaster");
    assert.equal(r.coverUrl, "https://images.igdb.com/igdb/image/upload/t_cover_small/abc.jpg");
  });
});
