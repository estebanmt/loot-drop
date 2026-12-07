import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { GAME_CONFIG } from "@/config/game";

import { enterPlan, planMs, resolvePlan } from "./transition";

const MAX = GAME_CONFIG.transitions.maxRoomToRoomMs;

describe("room-to-room plan", () => {
  for (const outcome of ["correct", "miss"] as const) {
    for (const reduced of [false, true]) {
      it(`${outcome}${reduced ? " (reduced motion)" : ""} stays within ${MAX} ms and ends in the next room`, () => {
        const plan = resolvePlan(outcome, false, reduced);
        assert.ok(planMs(plan) <= MAX, `${planMs(plan)} ms`);
        assert.equal(plan.at(-1)!.phase, reduced ? "fadeIn" : "walkIn");
      });
    }
  }

  it("shows the loot before leaving and opens the chest only on a correct answer", () => {
    const phases = resolvePlan("correct", false, false).map((s) => s.phase);
    assert.deepEqual(phases, ["walkToChest", "chestOpen", "reveal", "walkOut", "fadeOut", "walkIn"]);
    assert.deepEqual(resolvePlan("miss", false, false).map((s) => s.phase), ["miss", "walkOut", "fadeOut", "walkIn"]);
  });

  it("stops after the outcome in the last room", () => {
    assert.deepEqual(resolvePlan("correct", true, false).map((s) => s.phase), ["walkToChest", "chestOpen", "reveal"]);
    assert.deepEqual(resolvePlan("miss", true, false).map((s) => s.phase), ["miss"]);
  });

  it("doesn't walk with reduced motion: only holds and fades take time", () => {
    for (const step of [...resolvePlan("correct", false, true), ...enterPlan(true)]) {
      if (["walkToChest", "chestOpen", "walkOut", "walkIn"].includes(step.phase)) assert.equal(step.ms, 0, step.phase);
    }
    assert.ok(planMs(resolvePlan("correct", false, true)) < planMs(resolvePlan("correct", false, false)));
  });

  it("enters a room by walking in, or fading in with reduced motion", () => {
    assert.deepEqual(enterPlan(false), [{ phase: "walkIn", ms: GAME_CONFIG.transitions.walkInMs }]);
    assert.deepEqual(enterPlan(true), [{ phase: "fadeIn", ms: GAME_CONFIG.transitions.fadeMs }]);
  });
});
