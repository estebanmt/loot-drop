import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { baseRejection, classifyTier, isOfficialEraRelease } from "./filter";
import { at, ctx, game, HOMEBREW, N64, PC, port, release } from "./test-fixtures";

describe("baseRejection", () => {
  it("accepts main games, expansions, standalone expansions, remakes and remasters", () => {
    for (const type of [0, 2, 4, 8, 9]) assert.equal(baseRejection(game({ game_type: type }), ctx), null);
    assert.equal(baseRejection(game({ game_type: undefined }), ctx), null, "old records without a type");
  });

  it("rejects DLC, bundles, mods and episodes", () => {
    for (const type of [1, 3, 5, 6, 7]) assert.equal(baseRejection(game({ game_type: type }), ctx), "game_type");
  });

  it("treats ports, expanded editions and editions as versions", () => {
    assert.equal(baseRejection(game({ game_type: 11 }), ctx), "version");
    assert.equal(baseRejection(game({ game_type: 10 }), ctx), "version");
    assert.equal(baseRejection(game({ version_parent: 1 }), ctx), "version");
  });

  it("needs a cover and a release date", () => {
    assert.equal(baseRejection(game({ cover: undefined }), ctx), "no_cover");
    assert.equal(baseRejection(game({ cover: { id: 1 } }), ctx), "no_cover");
    assert.equal(baseRejection(game({ first_release_date: undefined }), ctx), "no_release_date");
  });

  it("rejects unreleased and homebrew games", () => {
    assert.equal(baseRejection(game({ first_release_date: at(2027) }), ctx), "unreleased");
    assert.equal(baseRejection(game({ keywords: [7, HOMEBREW] }), ctx), "homebrew");
  });
});

describe("isOfficialEraRelease", () => {
  it("counts releases on complete-tier platforms within the era", () => {
    assert.ok(isOfficialEraRelease(release(N64, 1998), ctx));
    assert.ok(isOfficialEraRelease(release(N64, 2002), ctx), "the end year is inclusive");
    assert.ok(isOfficialEraRelease(release(N64, 1998, 6), ctx), "Full Release");
  });

  it("ignores later releases, other platforms, undated and cancelled entries", () => {
    assert.ok(!isOfficialEraRelease(release(N64, 2003), ctx), "post-era homebrew cartridges");
    assert.ok(!isOfficialEraRelease(release(PC, 1998), ctx));
    assert.ok(!isOfficialEraRelease({ id: 1, platform: N64 }, ctx));
    for (const status of [1, 2, 3, 5]) assert.ok(!isOfficialEraRelease(release(N64, 1998, status), ctx));
  });
});

describe("classifyTier", () => {
  it("puts official era releases in the complete tier regardless of ratings", () => {
    assert.equal(classifyTier(game({ release_dates: [release(N64, 1999)] }), [], ctx), "complete");
  });

  it("puts other games with enough ratings in the light tier", () => {
    assert.equal(classifyTier(game({ total_rating_count: 3 }), [], ctx), "light");
    assert.equal(classifyTier(game({ total_rating_count: 2 }), [], ctx), null);
  });

  it("uses folded versions: an official N64 port makes its original complete", () => {
    const original = game({ release_dates: [release(PC, 1997)] });
    const n64Port = port(original.id, { release_dates: [release(N64, 1998)] });
    assert.equal(classifyTier(original, [n64Port], ctx), "complete");
  });

  it("ignores homebrew versions", () => {
    const original = game({ release_dates: [release(PC, 1997)] });
    const homebrewPort = port(original.id, { release_dates: [release(N64, 1999)], keywords: [HOMEBREW] });
    assert.equal(classifyTier(original, [homebrewPort], ctx), null);
  });

  it("doesn't count a cancelled N64 version", () => {
    const g = game({ release_dates: [release(N64, 1999, 5)], total_rating_count: 0 });
    assert.equal(classifyTier(g, [], ctx), null);
  });
});
