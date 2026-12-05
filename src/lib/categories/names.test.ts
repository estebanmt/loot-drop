import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { ageRatingPhrases } from "./facets";
import { GAME_MODE_PHRASES, GENRE_PHRASES, KEYWORD_GROUPS, THEME_PHRASES } from "./catalogue-seed";
import {
  capitalize,
  composeName,
  decadeLabel,
  decadePhrases,
  developerPhrases,
  platformGroupPhrases,
  platformPhrases,
  rangePhrases,
  seriesPhrases,
  yearPhrases,
  type Phrases,
} from "./names";

const keyword = (slug: string) => KEYWORD_GROUPS.find((k) => k.slug === slug)!.phrases;
const name = (...parts: (Phrases | [Phrases, "head" | "modifier" | "qualifier"])[]) =>
  composeName(parts.map((p) => (Array.isArray(p) ? { phrases: p[0], form: p[1] } : { phrases: p })));

const n64 = platformPhrases({ en: "Nintendo 64", es: "Nintendo 64", article: true });
const saturn = platformPhrases({ en: "Sega Saturn", es: "Sega Saturn", article: true });
const pc = platformPhrases({ en: "PC", es: "PC", article: false });
const handhelds = platformGroupPhrases({ en: "handhelds", es: "consolas portátiles" });

describe("category names: the spec's examples", () => {
  it("names one-facet Normal categories", () => {
    assert.deepEqual(name(n64), { en: "Nintendo 64 games", "es-CL": "Juegos de Nintendo 64" });
    assert.deepEqual(name(developerPhrases("FromSoftware")), {
      en: "Games developed by FromSoftware",
      "es-CL": "Juegos desarrollados por FromSoftware",
    });
    assert.deepEqual(name(THEME_PHRASES.horror, decadePhrases(2000)), {
      en: "Horror games released in the 2000s",
      "es-CL": "Juegos de terror lanzados en los 2000",
    });
  });

  it("names combined Hardcore categories", () => {
    assert.deepEqual(name(keyword("jrpg"), saturn), {
      en: "JRPGs released on the Sega Saturn",
      "es-CL": "RPG japoneses lanzados en Sega Saturn",
    });
    assert.deepEqual(name(GAME_MODE_PHRASES["co-operative"], GENRE_PHRASES.shooter, rangePhrases(2005, 2009)), {
      en: "Co-op shooters released 2005–2009",
      "es-CL": "Shooters cooperativos lanzados entre 2005 y 2009",
    });
    assert.deepEqual(name(seriesPhrases("Castlevania"), handhelds), {
      en: "Castlevania games released on handhelds",
      "es-CL": "Juegos de Castlevania lanzados en consolas portátiles",
    });
  });
});

describe("category names: grammar", () => {
  it("uses the English article for consoles only", () => {
    assert.equal(name(GENRE_PHRASES.shooter, n64).en, "Shooters released on the Nintendo 64");
    assert.equal(name(GENRE_PHRASES.shooter, pc).en, "Shooters released on PC");
  });

  it("makes Spanish parts agree with a feminine head", () => {
    assert.equal(name(GENRE_PHRASES["visual-novel"], saturn)["es-CL"], "Novelas visuales lanzadas en Sega Saturn");
    assert.equal(
      name(GAME_MODE_PHRASES["co-operative"], GENRE_PHRASES["point-and-click"])["es-CL"],
      "Aventuras point-and-click cooperativas",
    );
    assert.equal(name(THEME_PHRASES.historical, GENRE_PHRASES.racing)["es-CL"], "Juegos de carreras históricos");
  });

  it("puts English modifiers before the head and Spanish ones after it", () => {
    assert.deepEqual(name(THEME_PHRASES.horror, GENRE_PHRASES["role-playing-rpg"]), {
      en: "Horror RPGs",
      "es-CL": "RPG de terror",
    });
    assert.deepEqual(name(keyword("zombies"), GENRE_PHRASES.platform), {
      en: "Zombie platformers",
      "es-CL": "Juegos de plataformas de zombis",
    });
  });

  it("names decades the Chilean way in Spanish and with an s in English", () => {
    assert.deepEqual(decadeLabel(1990), { en: "the 1990s", es: "los 90" });
    assert.deepEqual(decadeLabel(1980), { en: "the 1980s", es: "los 80" });
    assert.deepEqual(decadeLabel(2000), { en: "the 2000s", es: "los 2000" });
    assert.deepEqual(decadeLabel(2010), { en: "the 2010s", es: "los 2010" });
  });

  it("shortens a time qualifier after a participle (developed, published, made)", () => {
    assert.deepEqual(name(developerPhrases("Konami"), decadePhrases(1990)), {
      en: "Games developed by Konami in the 1990s",
      "es-CL": "Juegos desarrollados por Konami en los 90",
    });
    // …but not after other qualifiers.
    assert.equal(
      name(keyword("female-protagonist"), yearPhrases(1998)).en,
      "Games with a female protagonist released in 1998",
    );
  });

  it("names a platform before the noun only when a template asks", () => {
    assert.deepEqual(name([n64, "modifier"], developerPhrases("Rare")), {
      en: "Nintendo 64 games developed by Rare",
      "es-CL": "Juegos de Nintendo 64 desarrollados por Rare",
    });
    assert.deepEqual(name(keyword("space"), n64), {
      en: "Space games released on the Nintendo 64",
      "es-CL": "Juegos espaciales lanzados en Nintendo 64",
    });
  });

  it("names age ratings by board", () => {
    assert.equal(name(ageRatingPhrases("ESRB", "M")).en, "Games rated M by the ESRB");
    assert.equal(name(ageRatingPhrases("PEGI", "18"))["es-CL"], "Juegos con clasificación PEGI 18");
  });

  it("capitalises the first letter, except names like iOS", () => {
    assert.equal(capitalize("juegos"), "Juegos");
    assert.equal(capitalize("iOS games"), "iOS games");
    assert.equal(name(platformPhrases({ en: "iOS", es: "iOS", article: false })).en, "iOS games");
  });

  it("refuses a name with two heads", () => {
    assert.throws(() => name(GENRE_PHRASES.shooter, keyword("jrpg")), /two heads/);
  });
});
