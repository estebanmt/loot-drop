import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { DAILY_BOSSES } from "@/components/scene/bosses";
import { GAME_CONFIG, GAME_MODES } from "@/config/game";
import { bossOutcome } from "@/lib/scoring/boss";
import { totalGs } from "@/lib/scoring/gs";

import { homeSample, SAMPLE_IDS, slotStates } from "./samples";

/** The home lab's sample days (PLAN.md step 20) follow the game's rules, so the homes show states a real day could have. */
describe("home lab samples", () => {
  it("covers a fresh day, one mode won, both finished (a win and a loss) and a run in progress", () => {
    assert.deepEqual(
      GAME_MODES.map((m) => homeSample("fresh").modes[m].status),
      ["fresh", "fresh"],
    );
    const one = homeSample("one-done").modes;
    assert.equal(one.normal.status, "done");
    assert.equal(one.normal.status === "done" && one.normal.won, true);
    assert.equal(one.hardcore.status, "fresh");
    const both = homeSample("both-done").modes;
    assert.equal(both.normal.status === "done" && both.normal.won, true);
    assert.equal(both.hardcore.status === "done" && both.hardcore.won, false);
    assert.equal(homeSample("playing").modes.normal.status, "playing");
  });

  for (const id of SAMPLE_IDS) {
    it(`${id}: GS, outcomes and rooms agree with the scoring`, () => {
      const s = homeSample(id);
      assert.equal(s.puzzleNumber, 10);
      assert.ok((DAILY_BOSSES as readonly string[]).includes(s.boss));
      for (const mode of GAME_MODES) {
        const day = s.modes[mode];
        const slots = slotStates(day);
        assert.equal(slots.length, GAME_CONFIG.rooms);
        if (day.status === "fresh") assert.ok(slots.every((x) => x.kind === "pending"));
        if (day.status === "done") {
          assert.equal(day.tiers.length, GAME_CONFIG.rooms);
          assert.equal(day.gs, totalGs(day.tiers));
          const outcome = bossOutcome(day.gs, mode, s.date);
          assert.equal(day.won, outcome.won);
          assert.equal(day.requirement, outcome.requirement);
          assert.ok(slots.every((x) => x.kind === "tier"));
        }
        if (day.status === "playing") {
          assert.equal(day.room, day.tiers.length + 1);
          assert.equal(day.gs, totalGs(day.tiers));
          assert.equal(slots.filter((x) => x.kind === "current").length, 1);
          assert.equal(slots[day.room - 1].kind, "current");
        }
      }
    });
  }
});
