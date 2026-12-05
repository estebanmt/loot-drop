import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { itemName, slotForRoom, SLOTS, tierLabel } from "./names";

describe("slots", () => {
  it("maps rooms 1–7 to Weapon … Trinket", () => {
    assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map(slotForRoom), [...SLOTS]);
    assert.equal(slotForRoom(6), "boots");
    assert.throws(() => slotForRoom(0));
    assert.throws(() => slotForRoom(8));
  });
});

describe("itemName in English", () => {
  it("reads {Tier} {Slot} of {Game}", () => {
    assert.equal(itemName("legendary", "boots", "Okami", "en"), "Legendary Boots of Okami");
    assert.equal(itemName("rare", "helm", "Fatal Frame II", "en"), "Rare Helm of Fatal Frame II");
    assert.equal(itemName("uncommon", "offHand", "Ico", "en"), "Uncommon Off-hand of Ico");
    assert.equal(itemName("common", "chestArmour", " Doom ", "en"), "Common Chest Armour of Doom");
  });
});

describe("itemName in Chilean Spanish", () => {
  it("puts the adjective after the noun and agrees in gender and number", () => {
    // Feminine plural, from the plan's example.
    assert.equal(itemName("legendary", "boots", "Okami", "es-CL"), "Botas Legendarias de Okami");
    // Masculine singular and plural.
    assert.equal(itemName("rare", "helm", "Fatal Frame II", "es-CL"), "Yelmo Raro de Fatal Frame II");
    assert.equal(itemName("epic", "gloves", "Doom", "es-CL"), "Guantes Épicos de Doom");
    // Feminine singular.
    assert.equal(itemName("epic", "weapon", "Halo", "es-CL"), "Arma Épica de Halo");
    assert.equal(itemName("rare", "chestArmour", "Halo", "es-CL"), "Armadura Rara de Halo");
    assert.equal(itemName("legendary", "trinket", "Ico", "es-CL"), "Amuleto Legendario de Ico");
  });

  it("only changes 'común' with number", () => {
    assert.equal(itemName("common", "weapon", "Tetris", "es-CL"), "Arma Común de Tetris");
    assert.equal(itemName("common", "offHand", "Tetris", "es-CL"), "Escudo Común de Tetris");
    assert.equal(itemName("common", "boots", "Tetris", "es-CL"), "Botas Comunes de Tetris");
    assert.equal(itemName("uncommon", "gloves", "Tetris", "es-CL"), "Guantes Poco Comunes de Tetris");
    assert.equal(itemName("uncommon", "helm", "Tetris", "es-CL"), "Yelmo Poco Común de Tetris");
  });
});

describe("tierLabel", () => {
  it("names tiers in both languages", () => {
    assert.equal(tierLabel("uncommon", "en"), "Uncommon");
    assert.equal(tierLabel("uncommon", "es-CL"), "Poco Común");
    assert.equal(tierLabel("legendary", "es-CL"), "Legendario");
  });
});
