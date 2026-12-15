import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { GameMode } from "@/config/game";
import { slotForRoom } from "@/lib/items/names";
import type { Tier } from "@/lib/rarity/tiers";
import type { RoomStatus, RunView } from "@/lib/runs/views";
import { bossOutcome, bossRequirement } from "@/lib/scoring/boss";
import { gsForTier, totalGs } from "@/lib/scoring/gs";

import { firstOpenMode, flagOf, loadModeDays, lootCount, modeDayOf, slotStates, type ModeDay } from "./mode-day";
import { memoryStore, saveCachedRun } from "./storage";

/**
 * A run as the server would send it: `resolved` rooms have a result (a tier or null for an empty slot), the next
 * room is `open` (or `pending`, not started yet), the rest are pending. Seven resolved rooms make a finished run.
 */
function run(mode: GameMode, resolved: (Tier | null)[], next: "open" | "pending" = "open", date = "2026-12-16"): RunView {
  const finished = resolved.length === 7;
  const gs = totalGs(resolved);
  return {
    runId: "11111111-1111-4111-8111-111111111111",
    date,
    mode,
    look: "adventurer",
    puzzleNumber: 16,
    currentRoom: finished ? null : resolved.length + 1,
    totalGs: gs,
    finished,
    ...(finished ? { boss: bossOutcome(gs, mode, date) } : {}),
    rooms: Array.from({ length: 7 }, (_, i) => {
      const room = i + 1;
      const base = { room, slot: slotForRoom(room) };
      if (i < resolved.length) {
        const tier = resolved[i];
        return tier ? { ...base, status: "correct" as RoomStatus, tier, gs: gsForTier(tier) } : { ...base, status: "wrong" as RoomStatus, gs: 0 };
      }
      return { ...base, status: (i === resolved.length ? next : "pending") as RoomStatus, gs: 0 };
    }),
    serverNow: "2026-12-16T12:00:00.000Z",
  };
}

const WIN: (Tier | null)[] = ["legendary", "epic", "rare", "rare", "uncommon", "common", "legendary"];
const LOSS: (Tier | null)[] = ["common", null, null, "common", null, "uncommon", null];

describe("modeDayOf", () => {
  it("no run is a fresh day", () => {
    assert.deepEqual(modeDayOf(null, "normal"), { status: "fresh" });
    assert.deepEqual(modeDayOf(undefined, "hardcore"), { status: "fresh" });
  });

  it("a run whose first room never started is still a fresh day (the play page creates it on opening)", () => {
    assert.deepEqual(modeDayOf(run("normal", [], "pending"), "normal"), { status: "fresh" });
  });

  it("an open first room is in progress, room 1, nothing found yet", () => {
    assert.deepEqual(modeDayOf(run("normal", [], "open"), "normal"), { status: "playing", room: 1, tiers: [], gs: 0 });
  });

  it("in progress: the room being played, the rooms resolved so far (empty slots as null) and the GS", () => {
    const tiers: (Tier | null)[] = ["uncommon", null, "rare"];
    for (const next of ["open", "pending"] as const) {
      assert.deepEqual(modeDayOf(run("normal", tiers, next), "normal"), { status: "playing", room: 4, tiers, gs: totalGs(tiers) });
    }
  });

  it("finished: the seven tiers, GS, the mode's requirement and the boss's outcome", () => {
    const won = modeDayOf(run("normal", WIN), "normal");
    assert.deepEqual(won, { status: "done", tiers: WIN, gs: totalGs(WIN), requirement: bossRequirement("normal", "2026-12-16"), won: true });
    const lost = modeDayOf(run("hardcore", LOSS), "hardcore");
    assert.deepEqual(lost, { status: "done", tiers: LOSS, gs: totalGs(LOSS), requirement: bossRequirement("hardcore", "2026-12-16"), won: false });
  });

  it("a finished run without the boss in its view takes the outcome from the scoring", () => {
    const { boss: _boss, ...noBoss } = run("normal", WIN);
    void _boss;
    const day = modeDayOf(noBoss, "normal");
    assert.equal(day.status === "done" && day.won, bossOutcome(totalGs(WIN), "normal", "2026-12-16").won);
  });
});

describe("the home's view of a day", () => {
  const fresh: ModeDay = { status: "fresh" };
  const playing = modeDayOf(run("normal", ["rare", null, "epic"]), "normal");
  const won = modeDayOf(run("normal", WIN), "normal");
  const lost = modeDayOf(run("hardcore", LOSS), "hardcore");

  it("selects the first mode not finished today, Normal when both are", () => {
    assert.equal(firstOpenMode({ normal: fresh, hardcore: fresh }), "normal");
    assert.equal(firstOpenMode({ normal: playing, hardcore: fresh }), "normal");
    assert.equal(firstOpenMode({ normal: won, hardcore: fresh }), "hardcore");
    assert.equal(firstOpenMode({ normal: fresh, hardcore: lost }), "normal");
    assert.equal(firstOpenMode({ normal: won, hardcore: lost }), "normal");
  });

  it("counts today's loot (n/7)", () => {
    assert.equal(lootCount(fresh), 0);
    assert.equal(lootCount(playing), 2);
    assert.equal(lootCount(won), 7);
    assert.equal(lootCount(lost), 3);
  });

  it("flies the banner until the mode is finished, then gold for a win and black for a loss", () => {
    assert.equal(flagOf(fresh), "banner");
    assert.equal(flagOf(playing), "banner");
    assert.equal(flagOf(won), "won");
    assert.equal(flagOf(lost), "lost");
  });

  it("draws the slots: resolved, the current room, then rooms not reached", () => {
    assert.deepEqual(slotStates(fresh).map((s) => s.kind), Array(7).fill("pending"));
    assert.deepEqual(slotStates(playing), [
      { kind: "tier", tier: "rare" },
      { kind: "tier", tier: null },
      { kind: "tier", tier: "epic" },
      { kind: "current" },
      { kind: "pending" },
      { kind: "pending" },
      { kind: "pending" },
    ]);
    assert.deepEqual(slotStates(lost).map((s) => (s.kind === "tier" ? s.tier : s.kind)), LOSS);
  });
});

describe("loadModeDays", () => {
  it("reads both modes for the day from the run cache, ignoring other days", () => {
    const store = memoryStore();
    saveCachedRun(store, run("normal", WIN), "2026-12-16", "normal");
    saveCachedRun(store, run("hardcore", ["rare"], "open", "2026-12-15"), "2026-12-15", "hardcore");
    const days = loadModeDays(store, "2026-12-16");
    assert.equal(days.normal.status, "done");
    assert.equal(days.hardcore.status, "fresh");
    assert.equal(loadModeDays(store, "2026-12-15").hardcore.status, "playing");
  });

  it("treats a corrupted cache entry as a fresh day", () => {
    const store = memoryStore();
    store.setItem("loot-drop:run:2026-12-16:normal", "{not json");
    assert.deepEqual(loadModeDays(store, "2026-12-16").normal, { status: "fresh" });
  });
});
