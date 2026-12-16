import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { GAME_CONFIG } from "@/config/game";
import { SLOTS } from "@/lib/items/names";
import { TIERS } from "@/lib/rarity/tiers";
import { bossOutcome } from "@/lib/scoring/boss";
import { gsForTier } from "@/lib/scoring/gs";

import { SAMPLE_DATE, SAMPLE_IDS, sample, shareTextOf } from "./samples";

/** The result lab's samples (PLAN.md step 18) follow the game's rules, so the layouts show what a real run could. */
describe("result lab samples", () => {
  for (const id of SAMPLE_IDS) {
    describe(id, () => {
      const r = sample(id);

      it("has the mode and outcome its name says, by the server's check", () => {
        assert.equal(r.mode, id.split("-")[0]);
        assert.equal(r.won, id.endsWith("win"));
        assert.deepEqual(bossOutcome(r.gs, r.mode, SAMPLE_DATE), { won: r.won, gs: r.gs, requirement: r.requirement, margin: r.margin });
      });

      it("has seven rooms in slot order whose GS adds up", () => {
        assert.equal(r.rooms.length, GAME_CONFIG.rooms);
        assert.deepEqual(
          r.rooms.map((x) => x.slot),
          [...SLOTS],
        );
        for (const room of r.rooms) assert.equal(room.gs, gsForTier(room.tier));
        assert.equal(
          r.rooms.reduce((n, x) => n + x.gs, 0),
          r.gs,
        );
        for (const slot of SLOTS) assert.equal(r.loadout[slot], r.rooms.find((x) => x.slot === slot)!.tier);
      });

      it("fills each room the way its status says", () => {
        for (const room of r.rooms) {
          if (room.status === "correct") {
            assert.ok(room.tier && room.itemName && room.answer, `room ${room.room}`);
            assert.ok(room.itemName["es-CL"].includes(room.answer.name) && room.itemName.en.includes(room.answer.name));
          } else {
            assert.equal(room.tier, null);
            assert.equal(room.itemName, null);
            assert.equal(room.answer, null);
            assert.equal(room.misses.length > 0, room.status === "wrong", `room ${room.room}`);
          }
        }
        assert.ok(r.rooms.some((x) => x.status === "wrong") && r.rooms.some((x) => x.status === "timeout"), "both failures appear");
      });

      it("uses one id per game, so the player's answer matches its entry in the reveal", () => {
        for (const room of r.rooms) {
          const listed = [...room.reveal.common, ...room.reveal.rarest].find((g) => g.name === room.answer?.name);
          if (listed) assert.equal(listed.gameId, room.answer!.gameId);
        }
      });

      it("reveals 3 most common and 3 rarest answers per room", () => {
        for (const room of r.rooms) {
          assert.equal(room.reveal.common.length, 3);
          assert.equal(room.reveal.rarest.length, 3);
          assert.ok(room.category["es-CL"] && room.category.en);
        }
      });

      it("shares a text that agrees with the result", () => {
        const [, squares, line] = shareTextOf(r, "es-CL").split("\n");
        assert.equal([...squares].length, GAME_CONFIG.rooms);
        assert.ok(line.startsWith(`Aura ${r.gs} · ${r.won ? "Jefe derrotado" : "Derrotado por el jefe"}`));
      });
    });
  }

  it("shows every tier in the wins", () => {
    for (const id of ["normal-win", "hardcore-win"] as const) {
      const tiers = new Set(sample(id).rooms.map((x) => x.tier));
      for (const tier of TIERS) assert.ok(tiers.has(tier), `${id}: ${tier}`);
    }
  });
});
