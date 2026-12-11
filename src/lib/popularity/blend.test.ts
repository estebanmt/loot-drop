import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { GAME_CONFIG } from "@/config/game";

import { blendRows, blendValue, blendWeight, observedMax, observedValue, type PopularityRow } from "./blend";

const close = (actual: number, expected: number, eps = 1e-9) => assert.ok(Math.abs(actual - expected) < eps, `${actual} ≈ ${expected}`);

describe("blendWeight", () => {
  it("is n / (n + 200): 0 without answers, ½ at 200, close to 1 with many", () => {
    assert.equal(GAME_CONFIG.popularity.blendConstant, 200);
    assert.equal(blendWeight(0), 0);
    assert.equal(blendWeight(200), 0.5);
    close(blendWeight(50), 50 / 250);
    assert.ok(blendWeight(1_000_000) > 0.9998);
  });

  it("treats negative or missing counts as no answers", () => {
    assert.equal(blendWeight(-3), 0);
    assert.equal(blendWeight(Number.NaN), 0);
  });
});

describe("blendValue", () => {
  it("gives exactly the prior when n = 0, whatever observed says", () => {
    for (const prior of [0, 0.1234567, 0.86, 1]) {
      assert.equal(blendValue(prior, 0, 0), prior);
      assert.equal(blendValue(prior, 1, 0), prior);
    }
  });

  it("approaches observed as n grows", () => {
    const prior = 0.2;
    const observed = 0.9;
    let previous = prior;
    for (const n of [1, 10, 100, 1000, 10_000, 1_000_000]) {
      const v = blendValue(prior, observed, n);
      assert.ok(v > previous, `${n}: ${v} > ${previous}`);
      previous = v;
    }
    close(blendValue(prior, observed, 1_000_000), observed, 1e-3);
  });

  it("is w · observed + (1 − w) · prior", () => {
    close(blendValue(0.4, 0.8, 200), 0.6);
    close(blendValue(0.323, 0.28, 5), (5 / 205) * 0.28 + (200 / 205) * 0.323);
  });

  it("stays on the prior's [0, 1] scale", () => {
    for (const n of [0, 1, 50, 5000]) {
      for (const [prior, observed] of [[0, 0], [1, 1], [0, 1], [1, 0], [0.3, 0.7]]) {
        const v = blendValue(prior, observed, n);
        assert.ok(v >= 0 && v <= 1, `${v}`);
      }
    }
  });
});

describe("observed popularity", () => {
  it("is log(1 + n) / log(1 + max n): 0 without answers, 1 for the most-answered game", () => {
    assert.equal(observedValue(0, 100), 0);
    assert.equal(observedValue(100, 100), 1);
    close(observedValue(9, 99), Math.log(10) / Math.log(100));
    assert.equal(observedValue(5, 0), 0);
  });

  it("spreads like the prior: a log, so 10× the answers isn't 10× the popularity", () => {
    // 3000 answers is the top (1); 600 and 150 stay well apart instead of all reading 1.
    close(observedValue(600, 3000), Math.log(601) / Math.log(3001));
    assert.ok(observedValue(600, 3000) > 0.79 && observedValue(600, 3000) < 0.81);
    assert.ok(observedValue(150, 3000) > 0.62 && observedValue(150, 3000) < 0.63);
  });

  it("takes the top count over the answered games", () => {
    assert.equal(observedMax([0, 0, 3, 12, 7]), 12);
    assert.equal(observedMax([]), 0);
  });
});

describe("blendRows", () => {
  const row = (gameId: number, prior: number, extra: Partial<PopularityRow> = {}): PopularityRow => ({
    gameId,
    prior,
    observedCount: 0,
    observedShare: 0,
    blended: prior,
    ...extra,
  });

  it("blends answered games, both terms on the same [0, 1] scale", () => {
    const counts = new Map([
      [1, 3000],
      [2, 40],
    ]);
    const { max, next, changed } = blendRows([row(1, 0.86), row(2, 0.39)], counts, { blendConstant: 200 });
    assert.equal(max, 3000);
    assert.equal(changed.length, 2);
    const [a, b] = next;
    assert.equal(a.observedShare, 1);
    close(a.blended, (3000 / 3200) * 1 + (200 / 3200) * 0.86);
    close(b.observedShare, Math.log(41) / Math.log(3001));
    for (const r of next) assert.ok(r.blended >= 0 && r.blended <= 1);
  });

  it("puts a game whose answers dropped out (launch date moved) back on its prior", () => {
    const stale = row(7, Math.fround(0.3), { observedCount: 12, observedShare: 0.5, blended: 0.31 });
    const { changed } = blendRows([stale], new Map());
    assert.deepEqual(changed, [{ gameId: 7, prior: Math.fround(0.3), observedCount: 0, observedShare: 0, blended: Math.fround(0.3) }]);
  });

  it("changes nothing the second time (float4 precision, like the real columns)", () => {
    const counts = new Map([
      [1, 12],
      [2, 3],
    ]);
    const first = blendRows([row(1, Math.fround(0.5)), row(2, Math.fround(0.2))], counts);
    const stored = first.next.map((r) => ({ ...r, observedShare: Math.fround(r.observedShare), blended: Math.fround(r.blended) }));
    assert.deepEqual(blendRows(stored, counts).changed, []);
  });

  it("leaves unanswered games on their prior", () => {
    const { next, changed } = blendRows([row(3, 0.42)], new Map([[9, 5]]));
    assert.equal(next[0].blended, 0.42);
    assert.deepEqual(changed, []);
  });
});
