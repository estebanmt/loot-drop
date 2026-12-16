import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { en } from "./en";
import { esCL } from "./es-CL";
import { format, LOCALE_COOKIE, localeFromCookies } from "./index";

/** Every string of a dictionary with its path ("run.room"). */
function strings(value: unknown, path = ""): [string, string][] {
  if (typeof value === "string") return [[path, value]];
  if (value && typeof value === "object") return Object.entries(value).flatMap(([k, v]) => strings(v, path ? `${path}.${k}` : k));
  return [];
}
const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("dictionaries (i18n review, step 26)", () => {
  const es = new Map(strings(esCL));
  const english = new Map(strings(en));
  it("have the same keys", () => {
    assert.deepEqual([...english.keys()].sort(), [...es.keys()].sort());
  });
  it("have no empty strings", () => {
    for (const [k, v] of [...es, ...english]) assert.notEqual(v.trim(), "", k);
  });
  it("use the same placeholders in both languages", () => {
    for (const [k, v] of es) assert.deepEqual(placeholders(english.get(k)!), placeholders(v), k);
  });
  it("leave no placeholder unfilled when given its values", () => {
    for (const [k, v] of es) {
      const values = Object.fromEntries(placeholders(v).map((p) => [p, "x"]));
      assert.doesNotMatch(format(v, values), /\{\w+\}/, k);
    }
  });
});

describe("Aura (step 30, D89): Gear Score's new name", () => {
  const all = [...strings(esCL), ...strings(en)];
  it("no string a player reads or hears still says GS or Gear Score", () => {
    for (const [k, v] of all) {
      assert.doesNotMatch(v, /\bGS\b/, k);
      assert.doesNotMatch(v, /gear score/i, k);
    }
  });
  it("every amount of it is named: each string with a {gs} says Aura", () => {
    // Except the phone's boss-room counter, which has no room for it (D89): "Aura" is right under it.
    const amounts = all.filter(([k, v]) => v.includes("{gs}") && k !== "run.bossNeedsShort");
    assert.ok(amounts.length >= 20, `${amounts.length} strings with {gs}`);
    for (const [k, v] of amounts) assert.match(v, /\bAura\b/, k);
  });
  it("reads as agreed (D89)", () => {
    assert.equal(format(esCL.run.itemAura, { gs: 100 }), "+100 Aura");
    assert.equal(format(esCL.result.overBy, { gs: 15 }), "Sobraron 15 de Aura");
    assert.equal(format(esCL.result.shortBy, { gs: 35 }), "Faltaron 35 de Aura");
    assert.equal(format(en.result.shortBy, { gs: 35 }), "35 Aura short");
    assert.equal(format(esCL.a11y.found, { item: "Escudo Legendario de Chrono Trigger", tier: "Legendario", gs: 100 }), "Escudo Legendario de Chrono Trigger: Legendario, más 100 de Aura.");
    assert.equal(format(en.a11y.boss, { outcome: en.result.won, gs: 215, requirement: 200 }), "Boss defeated. 215 Aura; the boss needed 200.");
  });
});

describe("localeFromCookies", () => {
  it("reads the language cookie among others, and falls back to es-CL", () => {
    assert.equal(localeFromCookies(`a=1; ${LOCALE_COOKIE}=en; b=2`), "en");
    assert.equal(localeFromCookies(`${LOCALE_COOKIE}=es-CL`), "es-CL");
    assert.equal(localeFromCookies(`${LOCALE_COOKIE}=fr`), "es-CL");
    assert.equal(localeFromCookies(""), "es-CL");
    assert.equal(localeFromCookies(`x${LOCALE_COOKIE}=en`), "es-CL");
  });
});
