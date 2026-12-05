import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { bossOutcome } from "./boss";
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
    assert.deepEqual(bossOutcome(150, "normal"), { won: true, gs: 150, requirement: 150, margin: 0 });
    assert.equal(bossOutcome(149, "normal").won, false);
    assert.equal(bossOutcome(250, "hardcore").won, true);
    assert.deepEqual(bossOutcome(249, "hardcore"), { won: false, gs: 249, requirement: 250, margin: -1 });
  });

  it("is consistent with the spec's example run (GS 205 beats Normal, not Hardcore)", () => {
    assert.equal(bossOutcome(205, "normal").won, true);
    assert.equal(bossOutcome(205, "hardcore").won, false);
  });
});
