import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { median } from "@/lib/admin/tuning";
import { seededRandom } from "@/lib/categories/sample";

import type { PlayerModel } from "./models";
import { buildModeReport, formatModeReport, gsShares, normaliseMix, requirementFor, spreadOf, weightedQuantile, winRateAt } from "./report";
import { defaultRules, type SimPuzzle, type SimRun } from "./simulate";

const equal = (values: number[]) => values.map((gs) => ({ gs, weight: 1 }));

describe("tuning report", () => {
  it("takes the tuning panel's median with equal weights", () => {
    const random = seededRandom(5);
    for (let n = 1; n <= 30; n++) {
      const values = Array.from({ length: n }, () => Math.round(random() * 70) * 10);
      assert.equal(weightedQuantile(equal(values), 0.5), median(values));
    }
    assert.equal(weightedQuantile([], 0.5), null);
  });

  it("takes weighted percentiles", () => {
    const values = Array.from({ length: 100 }, (_, i) => i + 1);
    assert.equal(weightedQuantile(equal(values), 0), 1);
    assert.equal(weightedQuantile(equal(values), 0.1), 10.5);
    assert.equal(weightedQuantile(equal(values), 0.9), 90.5);
    assert.equal(weightedQuantile(equal(values), 1), 100);
    // Half the weight on 30: the median is 25, between 20 and 30.
    assert.equal(
      weightedQuantile(
        [
          { gs: 10, weight: 1 },
          { gs: 20, weight: 1 },
          { gs: 30, weight: 2 },
        ],
        0.5,
      ),
      25,
    );
    assert.equal(
      weightedQuantile(
        [
          { gs: 10, weight: 3 },
          { gs: 500, weight: 1 },
        ],
        0.5,
      ),
      10,
    );
  });

  it("counts wins at or above the requirement", () => {
    const samples = equal([0, 50, 100, 150, 200]);
    assert.equal(winRateAt(samples, 150), 0.4);
    assert.equal(winRateAt(samples, 151), 0.2);
    assert.equal(winRateAt(samples, 0), 1);
    assert.equal(winRateAt([], 10), 0);
  });

  it("finds the requirement for a target win rate", () => {
    const samples = equal([0, 50, 100, 150, 200, 250, 300, 350, 400, 450]);
    // 30 % win from 305 to 350: the highest such requirement.
    assert.deepEqual(requirementFor(samples, 0.3), { requirement: 350, winRate: 0.3 });
    assert.deepEqual(requirementFor(samples, 0.4), { requirement: 300, winRate: 0.4 });
    // Halfway between 25 % (205–300) and 50 % (105–200): the stricter.
    assert.deepEqual(requirementFor(equal([0, 100, 200, 300]), 0.375), { requirement: 300, winRate: 0.25 });
    // Everyone wins: a requirement of 0 is closest to 100 %.
    assert.equal(requirementFor(equal([0, 0]), 1).requirement, 0);
  });

  it("bins GS in 50-point steps up to the maximum", () => {
    const bins = gsShares(equal([0, 49, 50, 700]));
    assert.equal(bins.length, 15);
    assert.deepEqual(
      bins.slice(0, 2).map((b) => [b.from, b.share]),
      [
        [0, 0.5],
        [50, 0.25],
      ],
    );
    assert.equal(bins.at(-1)!.share, 0.25);
    assert.ok(Math.abs(bins.reduce((sum, b) => sum + b.share, 0) - 1) < 1e-12);
  });

  it("spreads per-puzzle values", () => {
    const s = spreadOf([0.2, 0.4, 0.3, 0.5]);
    assert.equal(s.min, 0.2);
    assert.equal(s.max, 0.5);
    assert.ok(Math.abs(s.median - 0.35) < 1e-12);
    assert.ok(Math.abs(s.se - s.sd / 2) < 1e-12);
  });

  it("weights the models by the mix", () => {
    assert.deepEqual(normaliseMix({ a: 3, b: 1, ignored: 5 }, [{ id: "a" }, { id: "b" }] as PlayerModel[]), { a: 0.75, b: 0.25 });
    assert.throws(() => normaliseMix({ a: 0 }, [{ id: "a" }] as PlayerModel[]));

    const room = { popularity: [1], tiers: ["common" as const] };
    const puzzles: SimPuzzle[] = [0, 1].map((i) => ({ label: `p${i}`, date: "2026-12-20", mode: "normal", rooms: Array(7).fill(room) }));
    const run = (model: string, puzzle: number, gs: number): SimRun => ({
      model,
      puzzle,
      gs,
      won: gs >= 200,
      rooms: Array.from({ length: 7 }, () => ({ outcome: gs ? "legendary" : "timeout", wrongGuesses: 0, known: 1 })),
    });
    // Model a always scores 100, model b 300 on puzzle 0 and 0 on puzzle 1.
    const runs = [run("a", 0, 100), run("a", 1, 100), run("b", 0, 300), run("b", 1, 0)];
    const report = buildModeReport({
      runs,
      puzzles,
      models: [{ id: "a" }, { id: "b" }] as PlayerModel[],
      mix: { a: 3, b: 1 },
      rules: { ...defaultRules("normal", "2026-12-20"), requirement: 200 },
      seed: 1,
    });
    assert.equal(report.players.winRate, 0.125);
    assert.equal(report.players.medianGs, 100);
    assert.equal(report.models[1].winRate, 0.5);
    assert.deepEqual(
      [report.puzzleWinRates.atRequirement.min, report.puzzleWinRates.atRequirement.max],
      [0, 0.25],
    );
    assert.equal(report.players.outcomes.timeout, 0.125);
    assert.equal(report.validTierShares.common, 1);
    assert.match(formatModeReport(report), /boss at 200 Aura · 2 puzzles/);
  });
});
