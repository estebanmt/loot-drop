import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { RoomOutcome } from "@/lib/scoring/gs";

import { buildShareText } from "./share-text";

// The spec's example run: GS 205.
const example: RoomOutcome[] = ["common", "rare", "rare", "uncommon", "common", "epic", null];
const site = "lootdrop.example";

describe("buildShareText", () => {
  it("matches the spec's Normal win, in English", () => {
    assert.equal(
      buildShareText({ puzzleNumber: 142, mode: "normal", rooms: example, locale: "en", site }),
      ["Loot Drop #142 · Normal", "⬜🟦🟦🟩⬜🟪⬛", "GS 205 · Boss defeated ⚔️", "lootdrop.example"].join("\n"),
    );
  });

  it("says the same in Chilean Spanish", () => {
    assert.equal(
      buildShareText({ puzzleNumber: 142, mode: "normal", rooms: example, locale: "es-CL", site }),
      ["Loot Drop #142 · Normal", "⬜🟦🟦🟩⬜🟪⬛", "GS 205 · Jefe derrotado ⚔️", "lootdrop.example"].join("\n"),
    );
  });

  it("reports a loss with the skull: the same run is short of Hardcore's 250", () => {
    assert.equal(
      buildShareText({ puzzleNumber: 7, mode: "hardcore", rooms: example, locale: "en", site }),
      ["Loot Drop #7 · Hardcore", "⬜🟦🟦🟩⬜🟪⬛", "GS 205 · Defeated by the boss 💀", "lootdrop.example"].join("\n"),
    );
    assert.equal(
      buildShareText({ puzzleNumber: 7, mode: "hardcore", rooms: example, locale: "es-CL", site }),
      ["Loot Drop #7 · Hardcore", "⬜🟦🟦🟩⬜🟪⬛", "GS 205 · Derrotado por el jefe 💀", "lootdrop.example"].join("\n"),
    );
  });

  it("draws every tier and empty slots", () => {
    const rooms: RoomOutcome[] = ["legendary", "epic", "rare", "uncommon", "common", null, null];
    const [, squares, result] = buildShareText({ puzzleNumber: 1, mode: "normal", rooms, locale: "en", site }).split("\n");
    assert.equal(squares, "🟧🟪🟦🟩⬜⬛⬛");
    assert.equal(result, "GS 250 · Boss defeated ⚔️");
  });

  it("shows the site without protocol or trailing slash", () => {
    const text = buildShareText({ puzzleNumber: 1, mode: "normal", rooms: example, locale: "en", site: "https://loot-drop-wheat.vercel.app/" });
    assert.equal(text.split("\n")[3], "loot-drop-wheat.vercel.app");
  });

  it("refuses an unfinished run", () => {
    assert.throws(() => buildShareText({ puzzleNumber: 1, mode: "normal", rooms: ["common"], locale: "en", site }));
  });
});
