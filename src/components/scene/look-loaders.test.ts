import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { dictionary } from "@/i18n";
import { EXTRA_LOOK_IDS, LOOK_IDS } from "@/lib/character/looks";
import { LOCALES } from "@/lib/site";

import { LOOK_DATA } from "./look-data";
import { LOOK_LOADERS } from "./look-loaders";
import { EXTRA_LOOKS } from "./looks";

describe("every character is wired up (step 28)", () => {
  it("each other look has a loader that loads its own art", async () => {
    assert.deepEqual(Object.keys(LOOK_LOADERS).sort(), [...EXTRA_LOOK_IDS].sort());
    for (const id of EXTRA_LOOK_IDS) assert.deepEqual(await LOOK_LOADERS[id](), LOOK_DATA[id], id);
  });
  it("EXTRA_LOOKS follows LOOK_IDS' order", () => {
    assert.deepEqual(EXTRA_LOOKS.map((l) => l.id), LOOK_IDS.slice(1));
  });
  it("each character has a name and a line in both languages, names unique per language", () => {
    for (const locale of LOCALES) {
      const looks = dictionary(locale).character.looks;
      assert.deepEqual(Object.keys(looks).sort(), [...LOOK_IDS].sort(), locale);
      for (const id of LOOK_IDS) {
        assert.ok(looks[id].name.trim().length > 0 && looks[id].line.trim().length > 0, `${locale} ${id}`);
      }
      assert.equal(new Set(LOOK_IDS.map((id) => looks[id].name)).size, LOOK_IDS.length, locale);
    }
  });
});
