import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { GAME_CONFIG } from "@/config/game";

import { assignTiers, cumulativeBounds, tierCounts, tierForPopularity, TIERS, type PopularityEntry } from "./tiers";

/** The algorithm tests use fixed shares (the spec's original Normal split), so tuning the config doesn't rewrite them. */
const fixed = { common: 50, uncommon: 30, rare: 15, epic: 4, legendary: 1 };
const normal = GAME_CONFIG.modes.normal.tierShares;
const hardcore = GAME_CONFIG.modes.hardcore.tierShares;
const entries = (...popularities: number[]): PopularityEntry[] => popularities.map((popularity, i) => ({ id: i + 1, popularity }));
const tiersOf = (result: ReturnType<typeof assignTiers>) => result.entries.map((e) => e.tier);

describe("tier shares in config", () => {
  it("add up to 100 in both modes, in tier order", () => {
    assert.deepEqual(cumulativeBounds(normal), [20, 30, 40, 70, 100]);
    assert.deepEqual(cumulativeBounds(hardcore), [40, 70, 90, 98, 100]);
    assert.deepEqual(Object.keys(normal), [...TIERS]);
  });
});

describe("assignTiers", () => {
  it("always makes the most popular game Common, even when it dominates", () => {
    assert.equal(assignTiers(entries(1000, 1, 1), fixed).entries[0].tier, "common");
    assert.equal(assignTiers(entries(5), hardcore).entries[0].tier, "common");
  });

  it("sorts by popularity, most popular first, whatever the input order", () => {
    const result = assignTiers(
      [
        { id: 7, popularity: 1 },
        { id: 3, popularity: 50 },
        { id: 9, popularity: 20 },
      ],
      fixed,
    );
    assert.deepEqual(result.entries.map((e) => e.id), [3, 9, 7]);
    assert.equal(result.entries[1].shareBefore, 50 / 71);
  });

  it("tiers by share of popularity, not by count", () => {
    // Shares before each game: 0, .5, .7, .8, .89, .95, .98, .99, .996.
    const pops = entries(500, 200, 100, 90, 60, 30, 10, 6, 4);
    assert.deepEqual(tiersOf(assignTiers(pops, fixed)), [
      "common",
      "uncommon",
      "uncommon",
      "rare",
      "rare",
      "epic",
      "epic",
      "legendary",
      "legendary",
    ]);
    // Hardcore boundaries: 40, 70, 90, 98.
    assert.deepEqual(tiersOf(assignTiers(pops, hardcore)), [
      "common",
      "uncommon",
      "rare",
      "rare",
      "rare",
      "epic",
      "legendary",
      "legendary",
      "legendary",
    ]);
  });

  it("doesn't call a long tail Common just because it's numerous", () => {
    // One hit with about 90% of the popularity, then 100 obscure games (each a little below 0.1%).
    const tail = Array.from({ length: 100 }, (_, k) => 1 - k * 0.001);
    const result = assignTiers(entries(900, ...tail), fixed);
    const counts = tierCounts(result.entries);
    assert.equal(counts.common, 1);
    assert.equal(counts.uncommon, 0);
    assert.ok(counts.rare > 0 && counts.epic > 0 && counts.legendary > 0);
  });

  it("gives tied games the tier of their average position", () => {
    // 100 equally popular games: the block holding the most popular game is Common.
    assert.deepEqual(new Set(tiersOf(assignTiers(entries(...Array(100).fill(1)), hardcore))), new Set(["common"]));
    // Shares before the tied block are .4, .5, .6, .7, .8 (mean .6: Uncommon); before the 5s, .9 and .95
    // (mean .925: Rare). Walking them one by one would split each block across tiers.
    assert.deepEqual(tiersOf(assignTiers(entries(40, 10, 10, 10, 10, 10, 5, 5), fixed)), [
      "common",
      "uncommon",
      "uncommon",
      "uncommon",
      "uncommon",
      "uncommon",
      "rare",
      "rare",
    ]);
  });

  it("doesn't let a large tied tail swallow the tiers it spans (the Saturn case)", () => {
    // 20 known games, then 200 obscure games all at IGDB's minimum popularity.
    const known = Array.from({ length: 20 }, (_, k) => 10 - k * 0.4);
    const result = assignTiers(entries(...known, ...Array(200).fill(0.1)), hardcore);
    const tail = result.entries.filter((e) => e.popularity === 0.1);
    assert.equal(new Set(tail.map((e) => e.tier)).size, 1, "one tier for the whole tied block");
    // The block spans shares ≈ .86 → 1, so its average sits in Epic, not in Rare where it starts.
    assert.equal(tail[0].tier, "epic");
  });

  it("makes games with no popularity at all Legendary when others have some", () => {
    assert.deepEqual(tiersOf(assignTiers(entries(10, 5, 0, 0), fixed)), ["common", "uncommon", "legendary", "legendary"]);
  });

  it("gives tiny categories sensible tiers", () => {
    assert.deepEqual(tiersOf(assignTiers(entries(3), fixed)), ["common"]);
    assert.deepEqual(tiersOf(assignTiers(entries(10, 10), fixed)), ["common", "common"]);
    assert.deepEqual(tiersOf(assignTiers(entries(10, 9), fixed)), ["common", "uncommon"]);
    assert.deepEqual(tiersOf(assignTiers(entries(100, 1), fixed)), ["common", "legendary"]);
    assert.deepEqual(tiersOf(assignTiers(entries(6, 3, 1), fixed)), ["common", "uncommon", "rare"]);
    // Share before the last game is .9: Rare in Normal (< 95), but exactly Hardcore's Rare → Epic boundary.
    assert.deepEqual(tiersOf(assignTiers(entries(6, 3, 1), hardcore)), ["common", "uncommon", "epic"]);
  });

  it("returns cutoffs that reproduce every tier, including for later additions (D13)", () => {
    const pops = [900, 400, 250, 120, 80, 40, 22, 9, 5, 3, 1];
    for (const shares of [fixed, normal, hardcore]) {
      const result = assignTiers(entries(...pops), shares);
      for (const e of result.entries) assert.equal(tierForPopularity(e.popularity, result.cutoffs), e.tier);
      // Cutoffs never increase from Common down to Epic.
      const values = [result.cutoffs.common, result.cutoffs.uncommon, result.cutoffs.rare, result.cutoffs.epic];
      assert.deepEqual(values, [...values].sort((a, b) => b - a));
    }
    const { cutoffs } = assignTiers(entries(...pops), fixed);
    assert.equal(tierForPopularity(10_000, cutoffs), "common");
    assert.equal(tierForPopularity(0, cutoffs), "legendary");
  });

  it("puts nothing in a tier the walk skipped", () => {
    const { entries: tiered, cutoffs } = assignTiers(entries(100, 1), fixed);
    assert.deepEqual(tiered.map((e) => e.tier), ["common", "legendary"]);
    assert.equal(cutoffs.uncommon, 100);
    assert.equal(cutoffs.epic, 100);
    assert.equal(tierForPopularity(50, cutoffs), "legendary");
  });

  it("treats a category with no popularity data as all Common, and negatives as 0", () => {
    assert.deepEqual(tiersOf(assignTiers(entries(0, 0, 0), fixed)), ["common", "common", "common"]);
    assert.deepEqual(tiersOf(assignTiers(entries(-5, 10), fixed)), ["common", "legendary"]);
  });

  it("handles an empty category", () => {
    const result = assignTiers([], fixed);
    assert.deepEqual(result.entries, []);
    assert.deepEqual(result.cutoffs, { common: 0, uncommon: 0, rare: 0, epic: 0 });
  });
});
