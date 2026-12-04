import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { DEFAULT_LOCALE, IGDB_CREDIT, dataCreditText } from "./site";

describe("site constants", () => {
  it("defaults to Chilean Spanish", () => {
    assert.equal(DEFAULT_LOCALE, "es-CL");
  });

  it("credits IGDB with a link", () => {
    assert.equal(dataCreditText("Datos de juegos:"), "Datos de juegos: IGDB");
    assert.match(IGDB_CREDIT.url, /^https:\/\/www\.igdb\.com/);
  });
});
