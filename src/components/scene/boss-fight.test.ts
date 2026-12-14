import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { GAME_CONFIG, GAME_MODES } from "@/config/game";
import { SLOTS, type Slot } from "@/lib/items/names";
import { TIERS, type Tier } from "@/lib/rarity/tiers";
import { bossOutcome } from "@/lib/scoring/boss";
import { gsForTier } from "@/lib/scoring/gs";

import { bossEnterPlan, bossFightPlan, healthAt, loadoutFromRooms, loadoutGs, type Loadout } from "./boss-fight";

/** The boss fight (PLAN.md step 17, DECISIONS L4): the animation always ends as the server decided. */

const B = GAME_CONFIG.boss;
const CHOICES: (Tier | null)[] = [null, ...TIERS];

/** Every loadout seven slots can hold (6^7). */
function* everyLoadout(): Generator<Loadout> {
  const n = CHOICES.length;
  for (let code = 0; code < n ** SLOTS.length; code++) {
    let c = code;
    const l = {} as Record<Slot, Tier | null>;
    for (const slot of SLOTS) {
      l[slot] = CHOICES[c % n];
      c = Math.floor(c / n);
    }
    yield l;
  }
}

const empty = loadoutFromRooms([]);
const all = (tier: Tier) => loadoutFromRooms(SLOTS.map((slot) => ({ slot, tier })));

describe("boss fight: the outcome is the server's", () => {
  it("for every loadout in both modes and every dated requirement: the boss falls on the strike that empties its health exactly when bossOutcome says the run is won", () => {
    const cases = GAME_CONFIG.bossRequirements.flatMap(({ from }) => GAME_MODES.map((mode) => ({ from, mode })));
    for (const { from, mode } of cases) {
      for (const loadout of everyLoadout()) {
        const server = bossOutcome(loadoutGs(loadout), mode, from);
        const plan = bossFightPlan({ loadout, health: server.requirement, won: server.won });
        assert.equal(plan.won, server.won);
        const last = plan.strikes.at(-1)!;
        if (last.left === 0 !== server.won) assert.fail(`${mode} ${JSON.stringify(loadout)}: health left ${last.left}, server won ${server.won}`);
        if (plan.strikes.some((s, i) => s.damage !== gsForTier(loadout[SLOTS[i]]))) assert.fail("real results: each strike deals its item's GS");
        if (plan.total < B.minFightMs || plan.total > B.maxFightMs) assert.fail(`${plan.total} ms is outside 2–4 s`);
        if (!(plan.hitAt < plan.labelAt && plan.labelAt < plan.total)) assert.fail("hit, then the label, then the end");
        if ((plan.counterAt === null) !== server.won) assert.fail("the boss hits back only when it survives");
      }
    }
  });

  it("stops at the killing strike, in room order", () => {
    const plan = bossFightPlan({ loadout: all("legendary"), health: 150, won: true });
    assert.deepEqual(
      plan.strikes.map((s) => [s.slot, s.left]),
      [
        ["weapon", 50],
        ["offHand", 0],
      ],
    );
    assert.equal(plan.total, B.minFightMs, "a quick win still lasts the minimum");
  });

  it("a loss plays all seven strikes, then the boss's counter", () => {
    const plan = bossFightPlan({ loadout: all("common"), health: 150, won: false });
    assert.equal(plan.strikes.length, SLOTS.length);
    assert.equal(plan.strikes.at(-1)!.left, 80);
    assert.equal(plan.counterAt, plan.strikes.at(-1)!.at + B.strikeEveryMs + B.counterGapMs);
    assert.equal(plan.hitAt, plan.counterAt! + B.counterHitMs);
  });
});

describe("boss fight: dev force against the gear", () => {
  it("a forced win with no loot: the last strike finishes the boss", () => {
    const plan = bossFightPlan({ loadout: empty, health: 250, won: true });
    assert.equal(plan.strikes.length, SLOTS.length);
    assert.equal(plan.strikes.at(-1)!.left, 0);
    assert.equal(plan.strikes.at(-1)!.damage, 250);
  });

  it("a forced loss with the best gear: the boss holds on with 1 health", () => {
    const plan = bossFightPlan({ loadout: all("legendary"), health: 150, won: false });
    assert.equal(plan.strikes.length, SLOTS.length);
    assert.equal(plan.strikes.at(-1)!.left, 1);
    assert.ok(plan.strikes.every((s) => s.damage >= 0));
  });
});

describe("boss fight: timing", () => {
  it("health drains after each impact and ends where the last strike left it", () => {
    const plan = bossFightPlan({ loadout: all("rare"), health: 250, won: true });
    let previous = Infinity;
    for (let t = 0; t <= plan.total; t += 10) {
      const hp = healthAt(plan, t);
      assert.ok(hp <= previous + 1e-9, `health rises at ${t} ms`);
      previous = hp;
    }
    assert.equal(healthAt(plan, plan.total), 0);
    assert.equal(healthAt(plan, 0), 250);
  });

  it("reduced motion: the standoff, a fade to the outcome, 2.2 s", () => {
    const plan = bossFightPlan({ loadout: all("uncommon"), health: 150, won: true, reduced: true });
    assert.deepEqual([plan.hitAt, plan.labelAt, plan.total], [B.reducedSwitchMs, B.reducedLabelMs, B.reducedTotalMs]);
    assert.equal(healthAt(plan, 0), 150);
    assert.equal(healthAt(plan, plan.total), 0);
  });

  it("from room 7 into the boss room: walk out, fade, walk in, a pause, fight (fades only with reduced motion)", () => {
    assert.deepEqual(
      bossEnterPlan(false, 2500).map((s) => s.phase),
      ["walkOut", "fadeOut", "walkIn", "standoff", "fight"],
    );
    assert.deepEqual(
      bossEnterPlan(true, 2200).map((s) => s.phase),
      ["fadeOut", "fadeIn", "standoff", "fight"],
    );
    for (const reduced of [false, true]) {
      const standoff = bossEnterPlan(reduced, 2500).find((s) => s.phase === "standoff");
      assert.equal(standoff?.ms, B.standoffMs, "a 1 s pause before the first strike");
    }
    assert.equal(B.standoffMs, 1000);
    assert.equal(bossEnterPlan(false, 2500).at(-1)!.ms, 2500);
  });

  it("the loadout worn is each room's tier in its slot", () => {
    const l = loadoutFromRooms([
      { slot: "weapon", tier: "epic" },
      { slot: "helm", tier: null },
      { slot: "boots" },
    ]);
    assert.equal(l.weapon, "epic");
    assert.equal(l.helm, null);
    assert.equal(l.boots, null);
    assert.equal(loadoutGs(l), 70);
  });
});
