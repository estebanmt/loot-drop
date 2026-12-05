import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { GAME_CONFIG } from "@/config/game";

import { computePriors, minMax, percentileValue, type PriorInput } from "./prior";

const close = (actual: number, expected: number) =>
  assert.ok(Math.abs(actual - expected) < 1e-12, `${actual} ≈ ${expected}`);

describe("computePriors", () => {
  const games: PriorInput[] = [
    { id: 1, played: 0.0031, totalRatingCount: 1654 }, // Final Fantasy VII territory: the top on both terms
    { id: 2, played: 0.00002, totalRatingCount: 12 },
    { id: 3, played: null, totalRatingCount: 0 }, // nothing at all: the bottom on both terms
    { id: 4, played: 0.0031, totalRatingCount: 0 },
  ];
  const priors = computePriors(games);

  it("puts the catalogue's extremes at 1 and 0", () => {
    close(priors.get(1)!, 1);
    close(priors.get(3)!, 0);
  });

  it("weights Played 0.6 and ratings 0.4 (D7)", () => {
    // Game 4 tops Played and has no ratings: only the Played term.
    close(priors.get(4)!, GAME_CONFIG.popularity.playedWeight);
    assert.equal(GAME_CONFIG.popularity.playedWeight + GAME_CONFIG.popularity.ratingWeight, 1);
  });

  it("uses log(1 + Played · 1e6) and log(1 + ratings), each normalised", () => {
    const playedTerm = Math.log1p(0.00002 * 1e6) / Math.log1p(0.0031 * 1e6);
    const ratingTerm = Math.log1p(12) / Math.log1p(1654);
    close(priors.get(2)!, 0.6 * playedTerm + 0.4 * ratingTerm);
  });

  it("is monotonic in each input", () => {
    const more = computePriors([...games, { id: 5, played: 0.00002, totalRatingCount: 13 }]);
    assert.ok(more.get(5)! > more.get(2)!);
  });

  it("gives every game 0 when nothing varies", () => {
    const flat = computePriors([
      { id: 1, played: null, totalRatingCount: 0 },
      { id: 2, played: null, totalRatingCount: 0 },
    ]);
    assert.deepEqual([...flat.values()], [0, 0]);
  });
});

describe("minMax", () => {
  it("scales to [0, 1]", () => {
    assert.deepEqual(minMax([2, 4, 6]), [0, 0.5, 1]);
    assert.deepEqual(minMax([3, 3]), [0, 0]);
    assert.deepEqual(minMax([]), []);
  });
});

describe("percentileValue", () => {
  it("returns the nearest-rank value", () => {
    const values = [10, 1, 9, 2, 8, 3, 7, 4, 6, 5];
    assert.equal(percentileValue(values, 70), 7);
    assert.equal(percentileValue(values, 100), 10);
    assert.equal(percentileValue(values, 0), 1);
    assert.equal(percentileValue([42], 70), 42);
  });

  it("rejects empty lists and out-of-range percentiles", () => {
    assert.throws(() => percentileValue([], 70));
    assert.throws(() => percentileValue([1], 101));
  });
});
