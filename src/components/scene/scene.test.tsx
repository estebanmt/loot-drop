import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { renderToStaticMarkup } from "react-dom/server";

import { SLOTS } from "@/lib/items/names";
import { TIERS } from "@/lib/rarity/tiers";

import { Adventurer } from "./adventurer";
import { ADVENTURER_FRAMES, ADVENTURER_SIZE, frameBounds, GEAR, GEAR_AT } from "./adventurer-frames";
import { Banner, bannerLayout } from "./banner";
import { bossBox, BossPortrait } from "./boss";
import { loadoutFromRooms, type Loadout } from "./boss-fight";
import { KNOCKBACK, STAND_X, strikeX } from "./boss-fight-frame";
import { BOSS_DESIGN_IDS, BOSS_DESIGNS, bossSize } from "./bosses";
import { Chest, CHEST_ROWS, CHEST_SIZE } from "./chest";
import { Door, DOOR_ROWS, DOOR_SIZE } from "./door";
import { gearPalette, wornPalette } from "./fighter";
import { ITEM_ROWS, ITEM_SIZE, ItemIcon, itemPalette } from "./item-icon";
import { revealLayers } from "./reveal";
import { FLOOR_Y, RoomBackground, SCENE } from "./room-background";
import { CHEST, DOOR, SCENE_X } from "./room-layout";
import { onAnswer, OPEN_ROOM, type AnswerEvent, type ChestPlay } from "./sequence";
import { balancedTwoLines, wrapBanner } from "./text";

/** Render checks for the pixel-art kit (PLAN.md step 11): no crashes, an accessible name, real pixels. */

const rects = (html: string) => (html.match(/<rect /g) ?? []).length;

function assertImage(html: string, label: string) {
  assert.match(html, /role="img"/);
  assert.ok(html.includes(`aria-label="${label}"`), `aria-label "${label}" in ${html.slice(0, 120)}…`);
  assert.ok(rects(html) > 0, "draws pixels");
}

describe("sprite data", () => {
  const sized = (name: string, rows: readonly string[], width: number, height: number) =>
    it(`${name} is ${width} × ${height}`, () => {
      assert.equal(rows.length, height);
      for (const [i, row] of rows.entries()) assert.equal(row.length, width, `${name} row ${i}`);
    });
  for (const slot of SLOTS) sized(`item ${slot}`, ITEM_ROWS[slot], ITEM_SIZE, ITEM_SIZE);
  for (const [state, rows] of Object.entries(CHEST_ROWS)) sized(`chest ${state}`, rows, CHEST_SIZE.width, CHEST_SIZE.height);
  for (const [state, rows] of Object.entries(DOOR_ROWS)) sized(`door ${state}`, rows, DOOR_SIZE.width, DOOR_SIZE.height);
  for (const id of BOSS_DESIGN_IDS) sized(`boss ${id}`, BOSS_DESIGNS[id].rows, bossSize(id).width, bossSize(id).height);

  it("every adventurer frame is rectangular and stands on the floor of the 13 × 21 box", () => {
    for (const [pose, { rows, dy }] of Object.entries(ADVENTURER_FRAMES)) {
      const width = rows[0].length;
      for (const [i, row] of rows.entries()) assert.equal(row.length, width, `adventurer ${pose} row ${i}`);
      assert.equal(dy + rows.length, ADVENTURER_SIZE.height, `adventurer ${pose}: dy + height`);
    }
  });

  it("every adventurer and gear letter has a colour with no loot and with a full loadout", () => {
    const full = Object.fromEntries(SLOTS.map((slot) => [slot, "legendary"])) as Loadout;
    for (const [name, loadout] of [["empty", loadoutFromRooms([])], ["full", full]] as const) {
      const body = wornPalette(loadout);
      for (const [pose, { rows }] of Object.entries(ADVENTURER_FRAMES)) {
        for (const ch of new Set(rows.join(""))) if (ch !== ".") assert.ok(body[ch], `${pose}: "${ch}" (${name})`);
      }
    }
    for (const tier of TIERS) {
      const palette = gearPalette(tier);
      for (const [sprite, rows] of Object.entries(GEAR)) {
        for (const ch of new Set(rows.join(""))) if (ch !== ".") assert.ok(palette[ch], `${sprite}: "${ch}" (${tier})`);
      }
    }
  });

  it("the adventurer enters off screen and kneels just short of the chest", () => {
    const right = frameBounds(Object.values(ADVENTURER_FRAMES)).x1;
    assert.ok(SCENE_X.entry + right <= 0, "the widest frame starts off screen");
    assert.ok(SCENE_X.entry + GEAR_AT.walk.sword![0] + GEAR[GEAR_AT.walk.sword![2] === "up" ? "swordUp" : "swordRight"][0].length <= 0, "so does the boss room's sword");
    assert.equal(SCENE_X.chest + frameBounds([ADVENTURER_FRAMES.reach]).x1, CHEST.x - 1, "hands 1 px short of the chest");
    // The door's frame is 2 px thick on every side but the floor.
    const walk = frameBounds([ADVENTURER_FRAMES.idle, ADVENTURER_FRAMES.walk]);
    assert.ok(SCENE_X.door + walk.x0 >= DOOR.x + 2 && SCENE_X.door + walk.x1 <= DOOR.x + DOOR_SIZE.width - 2, "walks inside the doorway's width");
    assert.ok(FLOOR_Y - ADVENTURER_SIZE.height > DOOR.y + 2, "and under its top");
    assert.ok(DOOR.x + DOOR_SIZE.width <= SCENE.width, "the door is inside the room");
  });

  it("every boss letter has a colour, every boss has eyes and fits in the boss room", () => {
    for (const id of BOSS_DESIGN_IDS) {
      const { rows, palette } = BOSS_DESIGNS[id];
      for (const ch of new Set(rows.join(""))) if (ch !== ".") assert.ok((palette as Record<string, string>)[ch], `${id}: "${ch}"`);
      assert.ok(rows.join("").includes("e") && rows.join("").includes("E"), `${id}: eyes (e, E) flare when it wins`);
      const box = bossBox(id);
      assert.ok(box.x >= 0 && box.x + box.width < SCENE.width, `${id} inside the room's width`);
      // The health bar and its number sit 6–9 pixels above the boss; the adventurer steps up to strike it, and its
      // blow knocks him back with his shield still in the room.
      assert.ok(box.y - 9 >= 0, `${id}: room for the health bar above it`);
      assert.ok(strikeX(box.x) > STAND_X, `${id}: room to step up to it`);
      assert.ok(strikeX(box.x) - KNOCKBACK + GEAR_AT.fallen.shield![0] >= 0, `${id}: room to fall`);
      assert.ok(box.width < 64, `${id}: narrower than 64 (the crumble's pixel index)`);
    }
  });

  it("every item letter has a colour in every tier and in the empty slot", () => {
    for (const tier of [...TIERS, null]) {
      const palette = itemPalette(tier);
      for (const slot of SLOTS) {
        for (const ch of new Set(ITEM_ROWS[slot].join(""))) {
          if (ch !== ".") assert.ok(palette[ch], `${slot}: "${ch}" in ${tier ?? "empty"}`);
        }
      }
    }
  });
});

describe("ItemIcon", () => {
  for (const slot of SLOTS) {
    for (const tier of TIERS) {
      it(`${tier} ${slot}`, () => {
        const html = renderToStaticMarkup(<ItemIcon slot={slot} tier={tier} glow label={`${tier} ${slot}`} />);
        assertImage(html, `${tier} ${slot}`);
        assert.match(html, /<filter /, "glow filter");
      });
    }
    it(`empty ${slot}`, () => {
      const html = renderToStaticMarkup(<ItemIcon slot={slot} tier={null} glow label={`empty ${slot}`} />);
      assertImage(html, `empty ${slot}`);
      assert.doesNotMatch(html, /<filter /, "no glow on an empty slot");
    });
  }

  it("tier changes the colours, Legendary adds sparkles", () => {
    const common = renderToStaticMarkup(<ItemIcon slot="weapon" tier="common" label="a" />);
    const legendary = renderToStaticMarkup(<ItemIcon slot="weapon" tier="legendary" label="b" />);
    assert.notEqual(common.replace(/aria-label="."/, ""), legendary.replace(/aria-label="."/, ""));
    assert.ok(rects(legendary) > rects(common));
    assert.match(legendary, /scene-twinkle/);
  });

  it("sizes by whole screen pixels per sprite pixel", () => {
    assert.match(renderToStaticMarkup(<ItemIcon slot="helm" tier="rare" pixel={4} label="x" />), /width="40" height="40"/);
  });
});

describe("other assets", () => {
  it("adventurer in every pose", () => {
    for (const pose of ["idle", "walk", "reach"] as const) {
      const html = renderToStaticMarkup(<Adventurer pose={pose} label={`Adventurer ${pose}`} />);
      assertImage(html, `Adventurer ${pose}`);
    }
    assert.match(renderToStaticMarkup(<Adventurer pose="walk" label="w" />), /scene-frame-b/);
    assert.doesNotMatch(renderToStaticMarkup(<Adventurer pose="walk" animated={false} label="w" />), /scene-frame/);
  });

  it("chest closed, open, and open in every tier", () => {
    assertImage(renderToStaticMarkup(<Chest state="closed" label="Closed chest" />), "Closed chest");
    assertImage(renderToStaticMarkup(<Chest state="open" label="Open chest" />), "Open chest");
    for (const tier of TIERS) assertImage(renderToStaticMarkup(<Chest state="open" tier={tier} label={`Chest ${tier}`} />), `Chest ${tier}`);
  });

  it("room, door, banner and boss", () => {
    assertImage(renderToStaticMarkup(<RoomBackground label="Room" ambient="#f97316" />), "Room");
    assertImage(renderToStaticMarkup(<Door label="Door" />), "Door");
    assertImage(renderToStaticMarkup(<Door open label="Open door" />), "Open door");
    for (const id of BOSS_DESIGN_IDS) assertImage(renderToStaticMarkup(<BossPortrait design={id} label={`Boss ${id}`} />), `Boss ${id}`);
    const banner = renderToStaticMarkup(<Banner text="Juegos de Nintendo 64" />);
    assertImage(banner, "Juegos de Nintendo 64");
    assert.match(banner, />Juegos de Nintendo 64</);
  });
});

describe("banner text", () => {
  it("keeps short names on one line and balances long ones over two", () => {
    assert.deepEqual(bannerLayout("Juegos de Nintendo 64").lines, ["Juegos de Nintendo 64"]);
    assert.deepEqual(bannerLayout("Metroidvanias lanzados en los 2010").lines, ["Metroidvanias", "lanzados en los 2010"]);
    assert.deepEqual(bannerLayout("Juegos cooperativos de disparos lanzados entre 2005 y 2009").lines, [
      "Juegos cooperativos de disparos",
      "lanzados entre 2005 y 2009",
    ]);
  });
  it("adds an ellipsis only when two lines can't hold the name", () => {
    const lines = wrapBanner("a ".repeat(60).trim(), 20);
    assert.equal(lines.length, 2);
    assert.ok(lines[1].endsWith("…"));
    assert.equal(balancedTwoLines("Solo"), null);
  });
});

describe("chest reveal (step 15, DECISIONS L3 set E)", () => {
  const render = (play: ChestPlay, reduced = false) => {
    const event: AnswerEvent = play.kind === "loot" ? { type: "correct", tier: play.tier } : play.kind === "locked" ? { type: "wrong", retryAllowed: false } : { type: "timeout" };
    const s = onAnswer(OPEN_ROOM, event, { last: false, reduced });
    assert.equal(s.status, "playing");
    if (s.status !== "playing") throw new Error("not playing");
    const l = revealLayers({ play, slot: "helm", t: s.timeline, reduced, ids: { item: "i", chest: "c" } });
    return renderToStaticMarkup(
      <svg>
        {l.defs}
        {l.back}
        {l.chest}
        {l.front}
        {l.item}
        {l.overlay}
      </svg>,
    );
  };
  const count = (html: string, cls: string) => (html.match(new RegExp(`class="${cls}"`, "g")) ?? []).length;
  const rays = (html: string) => (html.match(/<polygon /g) ?? []).length;

  it("Common opens to a puff of dust: no rays, no sparks, no spin", () => {
    const html = render({ kind: "loot", tier: "common" });
    assert.match(html, /data-reveal="puff"/);
    assert.equal(rays(html), 0);
    assert.equal(count(html, "reveal-spark"), 0);
    assert.match(html, /reveal-pop/);
  });

  it("rays grow with the tier; the item spins from Rare; sparks from Epic (24, then 36); a flash on Legendary", () => {
    const expected = { uncommon: [6, 0, false], rare: [8, 0, true], epic: [10, 24, true], legendary: [14, 36, true] } as const;
    for (const [tier, [rayCount, sparks, spin]] of Object.entries(expected)) {
      const html = render({ kind: "loot", tier: tier as keyof typeof expected });
      assert.equal(rays(html), rayCount, `${tier} rays`);
      assert.equal(count(html, "reveal-spark"), sparks, `${tier} sparks`);
      assert.equal(/reveal-spin-rise/.test(html), spin, `${tier} spin`);
      assert.equal(/data-reveal="flash"/.test(html), tier === "legendary", `${tier} flash`);
      assert.match(html, /data-reveal-anchor/, "the box the flight to the slot starts from");
    }
  });

  it("a wrong answer rattles the locked chest under a padlock; a timeout opens it dark, to dust and moths", () => {
    const locked = render({ kind: "locked" });
    assert.match(locked, /reveal-rattle/);
    assert.match(locked, /data-reveal="padlock"/);
    assert.doesNotMatch(locked, /data-reveal-anchor/, "no item");
    const dust = render({ kind: "dust" });
    assert.match(dust, /data-reveal="dust"/);
    assert.equal(count(dust, "reveal-moth"), 2);
    assert.doesNotMatch(dust, /reveal-rattle/);
  });

  it("reduced motion: fades only (no rays, sparks, spin, rattle or flash)", () => {
    for (const play of [...TIERS.map((tier) => ({ kind: "loot", tier }) as ChestPlay), { kind: "locked" } as ChestPlay, { kind: "dust" } as ChestPlay]) {
      const html = render(play, true);
      assert.equal(rays(html), 0);
      for (const cls of ["reveal-spark", "reveal-spin", "reveal-rattle", "reveal-flash", "reveal-dust", "reveal-moth", "reveal-pop"]) {
        assert.ok(!html.includes(cls), `${JSON.stringify(play)}: ${cls}`);
      }
      assert.match(html, /reveal-fade-in/);
    }
  });
});
