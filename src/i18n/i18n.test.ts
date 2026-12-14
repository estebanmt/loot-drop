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

describe("localeFromCookies", () => {
  it("reads the language cookie among others, and falls back to es-CL", () => {
    assert.equal(localeFromCookies(`a=1; ${LOCALE_COOKIE}=en; b=2`), "en");
    assert.equal(localeFromCookies(`${LOCALE_COOKIE}=es-CL`), "es-CL");
    assert.equal(localeFromCookies(`${LOCALE_COOKIE}=fr`), "es-CL");
    assert.equal(localeFromCookies(""), "es-CL");
    assert.equal(localeFromCookies(`x${LOCALE_COOKIE}=en`), "es-CL");
  });
});
