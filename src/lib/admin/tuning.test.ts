import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { bossRequirement } from "@/lib/scoring/boss";
import { MAX_GS } from "@/lib/scoring/gs";

import { gsBuckets, median, summariseDay } from "./tuning";

describe("tuning", () => {
  it("takes the median of odd and even counts", () => {
    assert.equal(median([]), null);
    assert.equal(median([3, 1, 2]), 2);
    assert.equal(median([4, 1, 3, 2]), 2.5);
  });

  it("buckets GS from 0 up to the requirement or the highest score", () => {
    const b = gsBuckets([0, 49, 50, 149, 150, 151], 150, 50);
    assert.deepEqual(
      b.map((x) => [x.from, x.count]),
      [
        [0, 2],
        [50, 1],
        [100, 1],
        [150, 2],
      ],
    );
    const all = gsBuckets([MAX_GS], 150, 50);
    assert.equal(all.at(-1)!.count, 1);
    assert.equal(all.reduce((n, x) => n + x.count, 0), 1);
  });

  it("summarises a day's runs", () => {
    const s = summariseDay({ date: "2026-12-11", mode: "normal", started: 5, gs: [100, 200, 300, 160], wins: 3, correctByRoom: [4, 2, 0, 1, 1, 3, 4] });
    assert.equal(s.finished, 4);
    assert.equal(s.winRate, 0.75);
    assert.equal(s.meanGs, 190);
    assert.equal(s.medianGs, 180);
    assert.equal(s.requirement, bossRequirement("normal", "2026-12-11"));
    assert.deepEqual(s.roomRates, [1, 0.5, 0, 0.25, 0.25, 0.75, 1]);
    assert.equal(s.buckets.reduce((n, b) => n + b.count, 0), 4);

    const none = summariseDay({ date: "2026-12-11", mode: "hardcore", started: 2, gs: [], wins: 0, correctByRoom: [] });
    assert.equal(none.winRate, null);
    assert.equal(none.medianGs, null);
    assert.deepEqual(none.roomRates, Array(7).fill(null));
  });
});
