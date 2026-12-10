import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { DEFAULT_LOCALE, IGDB_CREDIT, dataCreditText, siteUrl } from "./site";

describe("site constants", () => {
  it("defaults to Chilean Spanish", () => {
    assert.equal(DEFAULT_LOCALE, "es-CL");
  });

  it("credits IGDB with a link", () => {
    assert.equal(dataCreditText("Datos de juegos:"), "Datos de juegos: IGDB");
    assert.match(IGDB_CREDIT.url, /^https:\/\/www\.igdb\.com/);
  });
});

describe("siteUrl", () => {
  it("prefers NEXT_PUBLIC_SITE_URL, then Vercel's production address, then the local server", () => {
    assert.equal(siteUrl({ NEXT_PUBLIC_SITE_URL: "https://lootdrop.example/", VERCEL_PROJECT_PRODUCTION_URL: "x.vercel.app" }), "https://lootdrop.example");
    assert.equal(siteUrl({ VERCEL_PROJECT_PRODUCTION_URL: "loot-drop-wheat.vercel.app" }), "https://loot-drop-wheat.vercel.app");
    assert.equal(siteUrl({}), "http://localhost:3000");
    assert.equal(siteUrl({ PORT: "3200" }), "http://localhost:3200");
  });
});
