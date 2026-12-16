import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { RoomOutcome } from "@/lib/scoring/gs";

import { buildShareText } from "./share-text";

// The spec's example run: Aura 205.
const example: RoomOutcome[] = ["common", "rare", "rare", "uncommon", "common", "epic", null];
const site = "lootdrop.example";

describe("buildShareText", () => {
  it("matches the spec's Normal win, in English", () => {
    assert.equal(
      buildShareText({ puzzleNumber: 142, date: "2027-04-21", mode: "normal", rooms: example, locale: "en", site }),
      ["Loot Drop #142 · Normal", "⬜🟦🟦🟩⬜🟪⬛", "Aura 205 · Boss defeated ⚔️", "lootdrop.example"].join("\n"),
    );
  });

  it("says the same in Chilean Spanish", () => {
    assert.equal(
      buildShareText({ puzzleNumber: 142, date: "2027-04-21", mode: "normal", rooms: example, locale: "es-CL", site }),
      ["Loot Drop #142 · Normal", "⬜🟦🟦🟩⬜🟪⬛", "Aura 205 · Jefe derrotado ⚔️", "lootdrop.example"].join("\n"),
    );
  });

  it("reports a loss with the skull: the same run is short of Hardcore's 250 on its day", () => {
    assert.equal(
      buildShareText({ puzzleNumber: 7, date: "2026-12-07", mode: "hardcore", rooms: example, locale: "en", site }),
      ["Loot Drop #7 · Hardcore", "⬜🟦🟦🟩⬜🟪⬛", "Aura 205 · Defeated by the boss 💀", "lootdrop.example"].join("\n"),
    );
    assert.equal(
      buildShareText({ puzzleNumber: 7, date: "2026-12-07", mode: "hardcore", rooms: example, locale: "es-CL", site }),
      ["Loot Drop #7 · Hardcore", "⬜🟦🟦🟩⬜🟪⬛", "Aura 205 · Derrotado por el jefe 💀", "lootdrop.example"].join("\n"),
    );
  });

  it("judges by the puzzle's date (D73): from 15 December 2026 the same run beats Hardcore's 50", () => {
    const [, , result] = buildShareText({ puzzleNumber: 15, date: "2026-12-15", mode: "hardcore", rooms: example, locale: "en", site }).split("\n");
    assert.equal(result, "Aura 205 · Boss defeated ⚔️");
  });

  it("draws every tier and empty slots", () => {
    const rooms: RoomOutcome[] = ["legendary", "epic", "rare", "uncommon", "common", null, null];
    const [, squares, result] = buildShareText({ puzzleNumber: 1, date: "2026-12-01", mode: "normal", rooms, locale: "en", site }).split("\n");
    assert.equal(squares, "🟧🟪🟦🟩⬜⬛⬛");
    assert.equal(result, "Aura 250 · Boss defeated ⚔️");
  });

  it("shows the site without protocol or trailing slash", () => {
    const text = buildShareText({ puzzleNumber: 1, date: "2026-12-01", mode: "normal", rooms: example, locale: "en", site: "https://loot-drop-wheat.vercel.app/" });
    assert.equal(text.split("\n")[3], "loot-drop-wheat.vercel.app");
  });

  it("names the score Aura in both languages, wins and losses alike (step 30, D89)", () => {
    for (const locale of ["es-CL", "en"] as const) {
      for (const mode of ["normal", "hardcore"] as const) {
        const text = buildShareText({ puzzleNumber: 7, date: "2026-12-07", mode, rooms: example, locale, site });
        assert.doesNotMatch(text, /\bGS\b/, `${locale} ${mode}`);
        assert.match(text.split("\n")[2], /^Aura 205 · /, `${locale} ${mode}`);
        assert.equal(text.split("\n").length, 4, "four short lines");
      }
    }
  });

  it("refuses an unfinished run", () => {
    assert.throws(() => buildShareText({ puzzleNumber: 1, date: "2026-12-01", mode: "normal", rooms: ["common"], locale: "en", site }));
  });
});
