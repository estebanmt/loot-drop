import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { Bitset } from "./bitset";
import { GENRE_PHRASES, KEYWORD_GROUPS } from "./catalogue-seed";
import type { FacetValue } from "./facets";
import type { FacetKind } from "./membership";
import { platformPhrases, type Phrases } from "./names";
import { poolContext } from "./rules";
import { sampleCategories } from "./sample";
import { categoryWeight, generateCategories, TEMPLATES } from "./templates";

const ids = (mode: "normal" | "hardcore") => TEMPLATES.filter((t) => t.modes.includes(mode)).map((t) => t.id);

describe("templates", () => {
  it("Normal uses one facet, or a genre or theme with a decade", () => {
    for (const id of ids("normal")) {
      assert.ok(!id.includes("+") || id === "genre+decade" || id === "theme+decade", id);
    }
  });

  it("Hardcore allows the plan's pairs, the spec's triple and single niche facets", () => {
    const hardcore = ids("hardcore");
    for (const id of [
      "genre+platform",
      "theme+decade",
      "franchise+platformGroup",
      "developer+decade",
      "keyword+platform",
      "gameMode+genre+range",
      "developer",
      "platformYear",
    ]) {
      assert.ok(hardcore.includes(id), id);
    }
  });

  it("never pairs a platform with a release year or decade (platform + year is its own facet)", () => {
    for (const t of TEMPLATES) {
      const kinds = t.slots.map((s) => s.kind);
      assert.ok(!(kinds.includes("platform") && (kinds.includes("decade") || kinds.includes("year"))), t.id);
    }
  });

  it("uses title words in Normal only (D40)", () => {
    assert.ok(ids("normal").includes("titleWord"));
    assert.ok(!ids("hardcore").some((id) => id.split("+").includes("titleWord")));
  });

  it("has unique ids and kinds", () => {
    assert.equal(new Set(TEMPLATES.map((t) => t.id)).size, TEMPLATES.length);
  });
});

/** A facet value over a 1000-game catalogue holding games `from`…`to - 1`. */
const value = (kind: FacetKind, slug: string, phrases: Phrases, from: number, to: number): FacetValue => {
  const members = Bitset.of(1000, Array.from({ length: to - from }, (_, i) => from + i));
  return { key: `${kind}:${slug}`, kind, slug, label: slug, phrases, members, size: members.count() };
};

describe("generateCategories", () => {
  // Popularity falls with the index: games 0…299 are floor-eligible (top 30%), 0…74 the top quartile.
  const ctx = poolContext(Array.from({ length: 1000 }, (_, i) => 1 - i / 1000));
  const rpg = value("genre", "role-playing-rpg", GENRE_PHRASES["role-playing-rpg"], 0, 200);
  const jrpg = value("keyword", "jrpg", KEYWORD_GROUPS[0].phrases, 150, 260);
  const saturn = value("platform", "saturn", platformPhrases({ en: "Sega Saturn", es: "Sega Saturn", article: true }), 180, 600);
  const saturnTwin = value("platform", "saturn-twin", platformPhrases({ en: "Saturn", es: "Saturn", article: true }), 180, 600);

  it("keeps single facets that fit the mode and drops the others", () => {
    const normal = generateCategories([rpg, saturn], "normal", ctx).map((c) => c.key);
    assert.deepEqual(normal, ["genre:role-playing-rpg"]); // Saturn: 120 floor-eligible but none in the top quartile
    const hardcore = generateCategories([jrpg], "hardcore", ctx).map((c) => c.key);
    assert.deepEqual(hardcore, ["keyword:jrpg"]); // 110 games
  });

  it("combines allowed pairs, names them and measures their pools", () => {
    const categories = generateCategories([rpg, jrpg, saturn], "hardcore", ctx);
    const jrpgSaturn = categories.find((c) => c.key === "keyword:jrpg+platform:saturn")!;
    assert.equal(jrpgSaturn.names.en, "JRPGs released on the Sega Saturn");
    assert.deepEqual(jrpgSaturn.stats, { total: 80, eligible: 80, topQuartile: 0 });
    // genre + keyword with two heads is never built.
    assert.ok(!categories.some((c) => c.key.includes("genre:role-playing-rpg+keyword") || c.key.includes("keyword:jrpg+genre")));
  });

  it("leaves out the curation's templates and keys (D39)", () => {
    const none = { excludedTemplates: [], excludedKeys: [] };
    const all = generateCategories([rpg, jrpg, saturn], "hardcore", ctx, none).map((c) => c.key);
    assert.ok(all.includes("keyword:jrpg+platform:saturn") && all.includes("keyword:jrpg"));
    const curated = generateCategories([rpg, jrpg, saturn], "hardcore", ctx, {
      excludedTemplates: ["keyword+platform"],
      excludedKeys: ["keyword:jrpg"],
    }).map((c) => c.key);
    assert.deepEqual(curated, all.filter((k) => k !== "keyword:jrpg" && k !== "keyword:jrpg+platform:saturn"));
  });

  it("Normal's curation drops every platform + year category", () => {
    const ps2in2004 = value("platformYear", "ps2-2004", { qualifier: { en: "released on the PS2 in 2004", es: "lanzados en PS2 en 2004" } }, 0, 200);
    assert.deepEqual(generateCategories([ps2in2004], "normal", ctx).map((c) => c.key), []);
    assert.deepEqual(generateCategories([ps2in2004], "normal", ctx, { excludedTemplates: [], excludedKeys: [] }).map((c) => c.key), ["platformYear:ps2-2004"]);
  });

  it("keeps only the first of two categories with exactly the same games", () => {
    const keys = generateCategories([jrpg, saturn, saturnTwin], "hardcore", ctx).map((c) => c.key);
    assert.ok(keys.includes("keyword:jrpg+platform:saturn"));
    assert.ok(!keys.includes("keyword:jrpg+platform:saturn-twin"));
  });

  it("weights keyword and theme categories down, more in Normal", () => {
    assert.equal(categoryWeight({ values: [rpg] }, "normal"), 1);
    assert.equal(categoryWeight({ values: [jrpg] }, "normal"), 0.25);
    assert.equal(categoryWeight({ values: [jrpg, saturn] }, "hardcore"), 0.6);
  });

  it("samples reproducibly, without repeats", () => {
    const categories = generateCategories([rpg, jrpg, saturn], "hardcore", ctx);
    const a = sampleCategories(categories, "hardcore", 3, 42).map((c) => c.key);
    assert.deepEqual(sampleCategories(categories, "hardcore", 3, 42).map((c) => c.key), a);
    assert.equal(new Set(a).size, a.length);
  });
});
