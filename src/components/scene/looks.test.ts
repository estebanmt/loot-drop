import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { SLOTS } from "@/lib/items/names";
import { TIERS } from "@/lib/rarity/tiers";

import { ADVENTURER_FRAMES, SLOT_LETTERS, type FramePose } from "./adventurer-frames";
import type { Loadout } from "./boss-fight";
import { LOOK_DATA } from "./look-data";
import { EXTRA_LOOKS, lookPalette, REGULAR_LOOK } from "./looks";

/**
 * The adventurer looks (PLAN.md step 28) drop into the game's layout unchanged: the regular adventurer's frame
 * sizes, offsets and hand pixels, the same slot letters, and a colour for every letter. The full checks, with
 * warnings, are `scripts/adventurer-art/validate.ts`.
 */

const hands = (rows: readonly string[]) => rows.flatMap((r, y) => [...r].flatMap((c, x) => (c === "g" || c === "G" ? [`${x},${y}`] : [])));

describe("adventurer looks", () => {
  it("EXTRA_LOOKS lists exactly the looks in look-data, with their names", () => {
    assert.deepEqual(EXTRA_LOOKS.map((l) => l.id).sort(), Object.keys(LOOK_DATA).sort());
    for (const { id, name } of EXTRA_LOOKS) assert.equal(LOOK_DATA[id].name, name, id);
  });

  for (const { id } of EXTRA_LOOKS) {
    const look = LOOK_DATA[id];
    it(`${id}: same frames, offsets and hand pixels as the regular adventurer`, () => {
      for (const [pose, ref] of Object.entries(ADVENTURER_FRAMES) as [FramePose, (typeof ADVENTURER_FRAMES)[FramePose]][]) {
        const f = look.frames[pose];
        assert.ok(f, `${id} ${pose}`);
        assert.equal(f.dx, ref.dx, `${id} ${pose} dx`);
        assert.equal(f.dy, ref.dy, `${id} ${pose} dy`);
        assert.equal(f.rows.length, ref.rows.length, `${id} ${pose} height`);
        for (const [i, row] of f.rows.entries()) assert.equal(row.length, ref.rows[0].length, `${id} ${pose} row ${i}`);
        assert.deepEqual(hands(f.rows), hands(ref.rows), `${id} ${pose} hands`);
      }
    });

    it(`${id}: same slot letters, and every letter coloured with no loot and with each full loadout`, () => {
      for (const [slot, letters] of Object.entries(SLOT_LETTERS)) {
        for (const [letter, { tier }] of Object.entries(letters)) assert.equal(look.slotLetters[slot as keyof typeof SLOT_LETTERS][letter]?.tier, tier, `${id} ${slot}.${letter}`);
      }
      const loadouts = [{}, ...TIERS.map((t) => Object.fromEntries(SLOTS.map((s) => [s, t])) as Loadout)];
      for (const loadout of loadouts) {
        const palette = lookPalette(look, loadout);
        for (const [pose, { rows }] of Object.entries(look.frames)) {
          for (const ch of new Set(rows.join(""))) if (ch !== ".") assert.ok(palette[ch], `${id} ${pose}: "${ch}"`);
        }
      }
    });
  }

  it("the regular look is the game's adventurer", () => {
    assert.equal(REGULAR_LOOK.frames, ADVENTURER_FRAMES);
  });
});
