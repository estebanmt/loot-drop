import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { GAME_CONFIG, GAME_MODES } from "@/config/game";
import { SLOTS } from "@/lib/items/names";
import { bossOutcome, latestBossRequirements } from "@/lib/scoring/boss";

import { fight, loadoutFor, MAX_GS, presets, snapGs } from "./fight";
import { clashFrames, ENCOUNTER_IDS, planOf, strikesPlan } from "./plans";

/** The boss lab's model (PLAN.md step 16): every fight lasts 2–4 s and its outcome is the server's. */

const sum = (gs: ReturnType<typeof loadoutFor>) => SLOTS.reduce((n, s) => n + (gs.loadout[s] ? GAME_CONFIG.gearScore[gs.loadout[s]] : 0), 0);
const EVERY_GS = Array.from({ length: MAX_GS / 5 + 1 }, (_, i) => snapGs(i * 5));

describe("boss lab: loadout", () => {
  it("adds up to the snapped Gear Score, one item or none per slot", () => {
    for (const gs of EVERY_GS) {
      const l = loadoutFor(gs);
      assert.equal(l.gs, gs);
      assert.equal(sum(l), gs, `GS ${gs}`);
      assert.deepEqual(Object.keys(l.loadout).sort(), [...SLOTS].sort());
    }
  });

  it("snaps to a total seven items can make", () => {
    assert.equal(snapGs(0), 0);
    assert.equal(snapGs(MAX_GS), MAX_GS);
    assert.equal(snapGs(5), 0, "ties go down");
    assert.equal(sum(loadoutFor(MAX_GS)), MAX_GS);
  });

  it("the quick picks sit on each side of the requirement", () => {
    for (const mode of GAME_MODES) {
      const [rout, nearLoss, nearWin, crush] = presets(mode).map((p) => fight(p.gs, mode));
      assert.deepEqual([rout.won, nearLoss.won, nearWin.won, crush.won], [false, false, true, true], mode);
      // GS moves in steps of 5, so against Hardcore's 50 (D74) the narrowest loss, 45, is exactly 0.8 close.
      assert.ok(nearLoss.closeness >= 0.8 && nearWin.closeness >= 0.8, `${mode}: near things`);
      assert.ok(rout.closeness < 0.3 && crush.closeness < 0.3, `${mode}: routs`);
    }
  });
});

describe("boss lab: every encounter", () => {
  it("lasts 2–4 s for every Gear Score, in both modes, with and without reduced motion (spec §10.1)", () => {
    for (const mode of GAME_MODES) {
      for (const gs of EVERY_GS) {
        const f = fight(gs, mode);
        for (const id of ENCOUNTER_IDS) {
          for (const reduced of [false, true]) {
            const p = planOf(id, f, reduced);
            assert.ok(p.total >= 2000 && p.total <= 4000, `${id} ${mode} GS ${gs}${reduced ? " reduced" : ""}: ${p.total} ms`);
            assert.ok(p.hitAt < p.labelAt && p.labelAt < p.total, `${id}: hit, then label, then the end`);
          }
        }
      }
    }
  });

  it("is won exactly when the server says so", () => {
    for (const mode of GAME_MODES) {
      for (const gs of EVERY_GS) assert.equal(fight(gs, mode).won, bossOutcome(gs, mode, latestBossRequirements().from).won);
    }
  });

  it("strike exchange: the boss falls on the strike that empties its health, or stands after seven", () => {
    for (const mode of GAME_MODES) {
      for (const gs of EVERY_GS) {
        const f = fight(gs, mode);
        const p = strikesPlan(f);
        const last = p.strikes.at(-1)!;
        assert.equal(last.left === 0, f.won, `${mode} GS ${gs}`);
        if (f.won) assert.equal(p.strikes.filter((s) => s.left === 0).length, 1, "stops at the killing strike");
        else assert.equal(p.strikes.length, SLOTS.length);
        assert.equal(p.counterAt === null, f.won, "the boss hits back only when it survives");
      }
    }
  });

  it("power clash: the beams end at the loser", () => {
    for (const mode of GAME_MODES) {
      for (const gs of EVERY_GS) {
        const f = fight(gs, mode);
        assert.equal(clashFrames(f).at(-1)![1], f.won ? 1 : -1);
      }
    }
  });
});
