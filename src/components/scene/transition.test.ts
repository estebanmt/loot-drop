import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { GAME_CONFIG } from "@/config/game";
import { TIERS, type Tier } from "@/lib/rarity/tiers";

import { advanceLimitMs, advancePlan, enterPlan, extraHoldMs, outcomeLimitMs, outcomePlan, planMs } from "./transition";

const T = GAME_CONFIG.transitions;
const OUTCOMES: (Tier | null)[] = [...TIERS, null];
const name = (tier: Tier | null) => tier ?? "miss";

describe("between rooms: the outcome, up to the wait", () => {
  for (const tier of OUTCOMES) {
    for (const reduced of [false, true]) {
      it(`${name(tier)}${reduced ? " (reduced motion)" : ""} stays within its limit`, () => {
        const plan = outcomePlan(tier, reduced);
        assert.ok(planMs(plan) <= outcomeLimitMs(tier), `${planMs(plan)} ms > ${outcomeLimitMs(tier)} ms`);
      });
    }
  }

  it("the limit is maxOutcomeMs plus the tier's extra hold: Epic +250 ms, Legendary +500 ms (L3)", () => {
    assert.equal(outcomeLimitMs(null), T.maxOutcomeMs);
    for (const tier of ["common", "uncommon", "rare"] as const) assert.equal(outcomeLimitMs(tier), T.maxOutcomeMs);
    assert.equal(outcomeLimitMs("epic"), T.maxOutcomeMs + 250);
    assert.equal(outcomeLimitMs("legendary"), T.maxOutcomeMs + 500);
  });

  it("keeps the reveal's timings (D41): 350 ms walk, 250 ms at the lid, 900 ms hold (+ the tier's extra), 700 ms miss", () => {
    assert.deepEqual(outcomePlan("rare", false), [
      { phase: "walkToChest", ms: 350 },
      { phase: "chestOpen", ms: 250 },
      { phase: "reveal", ms: 900 },
    ]);
    assert.deepEqual(outcomePlan(null, false).map((s) => [s.phase, s.ms]), [
      ["walkToChest", 350],
      ["chestOpen", 250],
      ["miss", 700],
    ]);
    const hold = (tier: Tier) => outcomePlan(tier, false).find((s) => s.phase === "reveal")!.ms;
    assert.equal(hold("epic"), T.revealHoldMs + extraHoldMs("epic"));
    assert.equal(hold("legendary"), T.revealHoldMs + extraHoldMs("legendary"));
  });

  it("with reduced motion only the hold takes time", () => {
    for (const tier of OUTCOMES) {
      const plan = outcomePlan(tier, true);
      assert.equal(plan[0].ms + plan[1].ms, 0, name(tier));
      assert.ok(planMs(plan) < planMs(outcomePlan(tier, false)));
    }
  });
});

describe("between rooms: the way on, after the tap", () => {
  it("walks out through the door, fades, and walks into the next room, within its limit", () => {
    assert.deepEqual(advancePlan(false), [
      { phase: "walkOut", ms: T.walkOutMs },
      { phase: "fadeOut", ms: T.fadeMs },
      { phase: "walkIn", ms: T.walkInMs },
    ]);
    assert.ok(planMs(advancePlan(false)) <= advanceLimitMs());
  });

  it("with reduced motion it fades out and in only", () => {
    assert.deepEqual(advancePlan(true), [
      { phase: "walkOut", ms: 0 },
      { phase: "fadeOut", ms: T.fadeMs },
      { phase: "fadeIn", ms: T.fadeMs },
    ]);
    assert.ok(planMs(advancePlan(true)) <= advanceLimitMs());
  });

  it("the two halves together take what one room change took before the wait (D37's 2.5 s budget)", () => {
    for (const tier of OUTCOMES) assert.ok(planMs(outcomePlan(tier, false)) + planMs(advancePlan(false)) <= 2500 + extraHoldMs(tier), name(tier));
  });

  it("enters a room by walking in, or fading in with reduced motion", () => {
    assert.deepEqual(enterPlan(false), [{ phase: "walkIn", ms: T.walkInMs }]);
    assert.deepEqual(enterPlan(true), [{ phase: "fadeIn", ms: T.fadeMs }]);
  });
});
