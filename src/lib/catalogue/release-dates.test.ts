import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { buildCatalogue } from "./build";
import { compactReleases, decodeRegions, isOfficialRelease, regionBit, regionMask } from "./release-dates";
import { at, ctx, EU, game, JP, N64, NA, PC, port, release, WW } from "./test-fixtures";

describe("region masks", () => {
  it("maps region id n to bit n − 1", () => {
    assert.equal(regionBit(EU), 0b1);
    assert.equal(regionBit(NA), 0b10);
    assert.equal(regionBit(JP), 0b10000);
    assert.equal(regionMask([JP, NA, JP]), 0b10010);
  });

  it("ignores ids a smallint can't hold", () => {
    assert.equal(regionBit(0), 0);
    assert.equal(regionBit(16), 0);
    assert.equal(regionBit(-3), 0);
    assert.ok(regionMask([15, 14, 1]) <= 32767);
  });

  it("decodes back to region names", () => {
    assert.deepEqual(decodeRegions(regionMask([JP, EU, WW])), ["europe", "japan", "worldwide"]);
    assert.deepEqual(decodeRegions(0), []);
  });
});

describe("isOfficialRelease", () => {
  it("accepts absent, Full Release, Offline and Advanced Access statuses", () => {
    for (const status of [undefined, 6, 4, 34]) assert.ok(isOfficialRelease(release(N64, 1998, status), ctx.now));
  });

  it("rejects alpha, beta, early access, cancelled, undated and future releases", () => {
    for (const status of [1, 2, 3, 5, 35]) assert.ok(!isOfficialRelease(release(N64, 1998, status), ctx.now));
    assert.ok(!isOfficialRelease({ id: 1, platform: N64 }, ctx.now));
    assert.ok(!isOfficialRelease(release(N64, 2027), ctx.now));
  });
});

describe("compactReleases", () => {
  it("keeps the first official date and every official region per platform", () => {
    const g = game({
      release_dates: [
        release(N64, 1998, 6, NA, 30),
        release(N64, 1998, 6, JP),
        release(N64, 1999, undefined, EU),
        release(N64, 1997, 2, JP), // beta: earlier, but not official
        release(PC, 2027, undefined, WW), // announced: not out yet
        release(PC, 2001, 5, NA), // cancelled
      ],
    });
    const out = compactReleases([g], ctx.now);
    assert.deepEqual([...out.keys()], [N64]);
    assert.deepEqual(out.get(N64), { firstReleaseDate: "1998-04-11", regions: regionMask([NA, JP, EU]) });
  });

  it("counts a dated release without a region for the date only", () => {
    const out = compactReleases([game({ release_dates: [release(N64, 1998)] })], ctx.now);
    assert.deepEqual(out.get(N64), { firstReleaseDate: "1998-04-11", regions: 0 });
  });

  it("adds folded versions' releases on every platform (the Final Fantasy VII case)", () => {
    // IGDB: the Japanese original only has the JP PlayStation release; NA and EU sit on the edition.
    const PS1 = 7;
    const original = game({ release_dates: [{ id: 1, platform: PS1, date: at(1997, 30), status: 6, release_region: JP }] });
    const edition = game({
      version_parent: original.id,
      release_dates: [
        { id: 2, platform: PS1, date: at(1997, 249), status: 6, release_region: NA },
        { id: 3, platform: PS1, date: at(1997, 320), status: 6, release_region: EU },
      ],
    });
    const out = compactReleases([original, edition], ctx.now);
    assert.deepEqual(out.get(PS1), { firstReleaseDate: "1997-01-31", regions: regionMask([JP, NA, EU]) });
  });
});

describe("buildCatalogue platform releases", () => {
  it("annotates own and via-version platform links, and leaves undated links empty", () => {
    const original = game({ id: 1, platforms: [N64, 99], release_dates: [release(N64, 1998, 6, JP)] });
    const pcPort = port(1, { id: 2, platforms: [PC], release_dates: [release(PC, 2003, 6, WW), release(N64, 1999, 6, NA)] });
    const out = buildCatalogue({ candidates: [original], versions: [pcPort], ctx, allowedKeywordIds: new Set(), played: new Map() });
    const byPlatform = new Map(out.platforms.map((p) => [p.platformId, p]));
    assert.deepEqual(byPlatform.get(N64), {
      gameId: 1,
      platformId: N64,
      viaVersion: false,
      firstReleaseDate: "1998-04-11",
      regions: regionMask([JP, NA]),
    });
    assert.deepEqual(byPlatform.get(PC), {
      gameId: 1,
      platformId: PC,
      viaVersion: true,
      firstReleaseDate: "2003-04-11",
      regions: regionMask([WW]),
    });
    assert.deepEqual(byPlatform.get(99), { gameId: 1, platformId: 99, viaVersion: false, firstReleaseDate: null, regions: 0 });
  });
});
