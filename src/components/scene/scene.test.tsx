import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { renderToStaticMarkup } from "react-dom/server";

import { SLOTS } from "@/lib/items/names";
import { TIERS } from "@/lib/rarity/tiers";

import { Adventurer, ADVENTURER_FRAMES, ADVENTURER_SIZE } from "./adventurer";
import { Banner, bannerLayout } from "./banner";
import { BOSS_ROWS, BOSS_SIZE, BossPlaceholder } from "./boss-placeholder";
import { Chest, CHEST_ROWS, CHEST_SIZE } from "./chest";
import { Door, DOOR_ROWS, DOOR_SIZE } from "./door";
import { ITEM_ROWS, ITEM_SIZE, ItemIcon, itemPalette } from "./item-icon";
import { RoomBackground } from "./room-background";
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
  for (const [pose, rows] of Object.entries(ADVENTURER_FRAMES)) sized(`adventurer ${pose}`, rows, ADVENTURER_SIZE.width, ADVENTURER_SIZE.height);
  for (const [state, rows] of Object.entries(CHEST_ROWS)) sized(`chest ${state}`, rows, CHEST_SIZE.width, CHEST_SIZE.height);
  for (const [state, rows] of Object.entries(DOOR_ROWS)) sized(`door ${state}`, rows, DOOR_SIZE.width, DOOR_SIZE.height);
  sized("boss", BOSS_ROWS, BOSS_SIZE.width, BOSS_SIZE.height);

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
    assertImage(renderToStaticMarkup(<BossPlaceholder label="Boss" />), "Boss");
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
