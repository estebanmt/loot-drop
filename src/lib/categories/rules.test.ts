import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { GAME_CONFIG } from "@/config/game";

import { everyPartCuts, poolContext, poolProblems, poolStats } from "./rules";
import { Bitset } from "./bitset";

const stats = (total: number, eligible: number, topQuartile: number) => ({ total, eligible, topQuartile });
const single = (kind: string, slug = "x") => ({ kind, key: `${kind}:${slug}` });

describe("pool rules (spec §6.2)", () => {
  it("Normal: 40–400 floor-eligible games, 10+ in the top quartile", () => {
    assert.deepEqual(poolProblems("normal", stats(900, 40, 10)), []);
    assert.deepEqual(poolProblems("normal", stats(900, 400, 50)), []);
    assert.match(poolProblems("normal", stats(900, 39, 20))[0], /39 floor-eligible games \(minimum 40\)/);
    assert.match(poolProblems("normal", stats(900, 401, 20))[0], /maximum 400/);
    assert.match(poolProblems("normal", stats(900, 100, 9))[0], /9 in the top quartile/);
  });

  it("Normal: some single-facet kinds have their own minimum or no maximum (D39)", () => {
    assert.deepEqual(poolProblems("normal", stats(900, 25, 10), single("developer")), []);
    assert.match(poolProblems("normal", stats(900, 24, 10), single("developer"))[0], /minimum 25/);
    assert.match(poolProblems("normal", stats(900, 25, 10), single("publisher"))[0], /minimum 40/);
    assert.deepEqual(poolProblems("normal", stats(5000, 2400, 600), single("range")), []);
    assert.deepEqual(poolProblems("normal", stats(1200, 546, 160), single("gameType")), []);
    assert.match(poolProblems("normal", stats(900, 401, 20), single("platform"))[0], /maximum 400/);
    assert.match(poolProblems("normal", stats(900, 401, 20))[0], /maximum 400/); // combinations stay capped
    assert.match(poolProblems("normal", stats(900, 39, 20), single("range"))[0], /minimum 40/); // the minimum still holds
    assert.match(poolProblems("hardcore", stats(151, 10, 1), single("range"))[0], /maximum 150/);
    // Single keys (D40): Indie on its own has no maximum, other genres keep it.
    assert.deepEqual(poolProblems("normal", stats(9000, 3000, 900), single("genre", "indie")), []);
    assert.match(poolProblems("normal", stats(9000, 3000, 900), single("genre", "shooter"))[0], /maximum 400/);
  });

  it("Hardcore: 15–150 games in the whole catalogue, well known or not", () => {
    assert.deepEqual(poolProblems("hardcore", stats(15, 0, 0)), []);
    assert.deepEqual(poolProblems("hardcore", stats(150, 3, 0)), []);
    assert.match(poolProblems("hardcore", stats(14, 14, 14))[0], /14 games \(minimum 15\)/);
    assert.match(poolProblems("hardcore", stats(151, 10, 1))[0], /maximum 150/);
  });

  it("starts from the spec's values", () => {
    assert.equal(GAME_CONFIG.modes.hardcore.pool.minFloorEligibleGames, 0);
    assert.equal(GAME_CONFIG.categories.topQuartilePercentile, 75);
  });
});

describe("poolContext", () => {
  it("puts the floor at the 70th percentile and the top quartile within the floor-eligible games", () => {
    const popularity = Array.from({ length: 100 }, (_, i) => i / 100); // 0.00 … 0.99
    const ctx = poolContext(popularity);
    assert.equal(ctx.floor, 0.69);
    assert.equal(ctx.normalPool.count(), 31);
    // 31 eligible games: 0.69 … 0.99; their 75th percentile (nearest rank 24) is 0.92.
    assert.equal(ctx.topQuartileFrom, 0.92);
    assert.equal(ctx.topQuartile.count(), 8);

    const members = Bitset.of(100, [10, 70, 95, 99]);
    assert.deepEqual(poolStats(members, ctx), { total: 4, eligible: 3, topQuartile: 2 });
  });
});

describe("everyPartCuts", () => {
  it("refuses a combination one part barely narrows", () => {
    // "Mario games published by Nintendo": 95 of 100 Mario games.
    assert.equal(everyPartCuts(95, [100, 2000]), false);
    // "JRPGs on the Sega Saturn": a real cut on both sides.
    assert.equal(everyPartCuts(20, [389, 937]), true);
    assert.equal(everyPartCuts(90, [100, 1000]), true); // exactly at the limit (0.9)
  });
});
