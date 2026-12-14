import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { GAME_CONFIG, GAME_MODES } from "@/config/game";
import { isIsoDate } from "@/lib/puzzles/day";

import { bossOutcome, bossRequirement, bossRequirementsOn, latestBossRequirements } from "./boss";
import { gsForTier, MAX_GS, totalGs, type RoomOutcome } from "./gs";

const seven = (tier: RoomOutcome) => Array<RoomOutcome>(7).fill(tier);

describe("Gear Score", () => {
  it("scores each tier as in the spec, and empty slots 0", () => {
    assert.deepEqual(
      (["common", "uncommon", "rare", "epic", "legendary", null] as RoomOutcome[]).map(gsForTier),
      [10, 25, 45, 70, 100, 0],
    );
  });

  it("totals a run: 7 Commons 70, 7 Uncommons 175, 7 Rares 315, max 700", () => {
    assert.equal(totalGs(seven("common")), 70);
    assert.equal(totalGs(seven("uncommon")), 175);
    assert.equal(totalGs(seven("rare")), 315);
    assert.equal(totalGs(seven("legendary")), 700);
    assert.equal(MAX_GS, 700);
    assert.equal(totalGs(seven(null)), 0);
  });

  it("totals a mixed run and a run in progress", () => {
    // The spec's share example: ⬜🟦🟦🟩⬜🟪⬛ = 10 + 45 + 45 + 25 + 10 + 70 + 0.
    assert.equal(totalGs(["common", "rare", "rare", "uncommon", "common", "epic", null]), 205);
    assert.equal(totalGs(["rare", "epic"]), 115);
  });

  it("refuses more rooms than a run has", () => {
    assert.throws(() => totalGs([...seven("common"), "common"]));
  });
});

describe("bossOutcome", () => {
  it("wins at exactly the requirement and loses one point below, per mode", () => {
    assert.deepEqual(bossOutcome(200, "normal", "2026-12-15"), { won: true, gs: 200, requirement: 200, margin: 0 });
    assert.equal(bossOutcome(199, "normal", "2026-12-15").won, false);
    assert.equal(bossOutcome(50, "hardcore", "2026-12-15").won, true);
    assert.deepEqual(bossOutcome(49, "hardcore", "2026-12-15"), { won: false, gs: 49, requirement: 50, margin: -1 });
  });

  it("judges a run by its puzzle's date, so a finished day keeps its outcome (D73)", () => {
    // The spec's starting values until 14 December 2026, step 25's from the 15th.
    assert.deepEqual(bossOutcome(205, "normal", "2026-12-14"), { won: true, gs: 205, requirement: 150, margin: 55 });
    assert.equal(bossOutcome(205, "hardcore", "2026-12-14").won, false);
    assert.equal(bossOutcome(150, "normal", "2026-12-15").won, false);
    assert.equal(bossOutcome(150, "hardcore", "2026-12-15").won, true);
  });
});

describe("bossRequirement", () => {
  const schedule = [
    { from: "2026-12-01", normal: 150, hardcore: 250 },
    { from: "2026-12-15", normal: 200, hardcore: 50 },
    { from: "2027-03-01", normal: 210, hardcore: 60 },
  ];

  it("takes the last entry starting on or before the date, and the first one for earlier dates", () => {
    assert.equal(bossRequirementsOn("2000-01-01", schedule).normal, 150);
    assert.equal(bossRequirementsOn("2026-12-14", schedule).normal, 150);
    assert.equal(bossRequirementsOn("2026-12-15", schedule).normal, 200);
    assert.equal(bossRequirementsOn("2027-02-28", schedule).hardcore, 50);
    assert.equal(bossRequirementsOn("2027-03-01", schedule).hardcore, 60);
    assert.equal(bossRequirementsOn("2030-01-01", schedule).normal, 210);
  });

  it("refuses a date that isn't YYYY-MM-DD and an empty schedule", () => {
    assert.throws(() => bossRequirementsOn("15/12/2026", schedule));
    assert.throws(() => bossRequirementsOn("2026-12-15", []));
  });

  it("the configured schedule: real dates in order, whole positive requirements, the newest one in the labs", () => {
    const entries = GAME_CONFIG.bossRequirements;
    assert.ok(entries.length > 0);
    entries.forEach((e, i) => {
      assert.ok(isIsoDate(e.from), e.from);
      if (i > 0) assert.ok(entries[i - 1].from < e.from, `${entries[i - 1].from} before ${e.from}`);
      for (const mode of GAME_MODES) assert.ok(Number.isInteger(e[mode]) && e[mode] > 0, `${e.from} ${mode}: ${e[mode]}`);
    });
    assert.deepEqual(latestBossRequirements(), entries.at(-1));
    for (const mode of GAME_MODES) assert.equal(bossRequirement(mode, "2099-12-31"), entries.at(-1)![mode]);
  });

  it("step 25's values: Normal 200 and Hardcore 50 from 15 December 2026 (D74)", () => {
    assert.deepEqual(bossRequirementsOn("2026-12-15"), { from: "2026-12-15", normal: 200, hardcore: 50 });
  });
});
