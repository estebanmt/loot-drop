import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { GAME_CONFIG } from "@/config/game";
import { TIERS, type Tier } from "@/lib/rarity/tiers";

import { enterPlan, extraHoldMs, planMs, resolvePlan, roomToRoomLimitMs } from "./transition";

const T = GAME_CONFIG.transitions;
const OUTCOMES: (Tier | null)[] = [...TIERS, null];
const name = (tier: Tier | null) => tier ?? "miss";

describe("room-to-room plan", () => {
  for (const tier of OUTCOMES) {
    for (const reduced of [false, true]) {
      it(`${name(tier)}${reduced ? " (reduced motion)" : ""} stays within its limit and ends in the next room`, () => {
        const plan = resolvePlan(tier, false, reduced);
        assert.ok(planMs(plan) <= roomToRoomLimitMs(tier), `${planMs(plan)} ms > ${roomToRoomLimitMs(tier)} ms`);
        assert.equal(plan.at(-1)!.phase, reduced ? "fadeIn" : "walkIn");
      });
    }
  }

  it("the limit is maxRoomToRoomMs plus the tier's extra hold: Epic +250 ms, Legendary +500 ms (L3)", () => {
    assert.equal(roomToRoomLimitMs(null), T.maxRoomToRoomMs);
    for (const tier of ["common", "uncommon", "rare"] as const) assert.equal(roomToRoomLimitMs(tier), T.maxRoomToRoomMs);
    assert.equal(roomToRoomLimitMs("epic"), T.maxRoomToRoomMs + 250);
    assert.equal(roomToRoomLimitMs("legendary"), T.maxRoomToRoomMs + 500);
  });

  it("Epic and Legendary loot holds longer, by exactly their extra time", () => {
    const hold = (tier: Tier) => resolvePlan(tier, false, false).find((s) => s.phase === "reveal")!.ms;
    assert.equal(hold("rare"), T.revealHoldMs);
    assert.equal(hold("epic"), T.revealHoldMs + extraHoldMs("epic"));
    assert.equal(hold("legendary"), T.revealHoldMs + extraHoldMs("legendary"));
    assert.equal(planMs(resolvePlan("legendary", false, false)) - planMs(resolvePlan("rare", false, false)), extraHoldMs("legendary"));
  });

  it("walks to the chest and tries it in every outcome; only the hold differs", () => {
    assert.deepEqual(resolvePlan("rare", false, false).map((s) => s.phase), ["walkToChest", "chestOpen", "reveal", "walkOut", "fadeOut", "walkIn"]);
    assert.deepEqual(resolvePlan(null, false, false).map((s) => s.phase), ["walkToChest", "chestOpen", "miss", "walkOut", "fadeOut", "walkIn"]);
  });

  it("stops after the outcome in the last room", () => {
    assert.deepEqual(resolvePlan("common", true, false).map((s) => s.phase), ["walkToChest", "chestOpen", "reveal"]);
    assert.deepEqual(resolvePlan(null, true, false).map((s) => s.phase), ["walkToChest", "chestOpen", "miss"]);
  });

  it("doesn't walk with reduced motion: only holds and fades take time", () => {
    for (const tier of OUTCOMES) {
      for (const step of [...resolvePlan(tier, false, true), ...enterPlan(true)]) {
        if (["walkToChest", "chestOpen", "walkOut", "walkIn"].includes(step.phase)) assert.equal(step.ms, 0, `${name(tier)} ${step.phase}`);
      }
      assert.ok(planMs(resolvePlan(tier, false, true)) < planMs(resolvePlan(tier, false, false)));
    }
  });

  it("enters a room by walking in, or fading in with reduced motion", () => {
    assert.deepEqual(enterPlan(false), [{ phase: "walkIn", ms: T.walkInMs }]);
    assert.deepEqual(enterPlan(true), [{ phase: "fadeIn", ms: T.fadeMs }]);
  });
});
