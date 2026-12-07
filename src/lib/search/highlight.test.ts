import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { highlightParts } from "./highlight";

const marked = (name: string, q: string) =>
  highlightParts(name, q)
    .map((p) => (p.match ? `[${p.text}]` : p.text))
    .join("");

describe("highlightParts", () => {
  it("marks the typed text, ignoring case", () => {
    assert.equal(marked("The Legend of Zelda", "zel"), "The Legend of [Zel]da");
  });
  it("marks each word of the query and every occurrence", () => {
    assert.equal(marked("Zelda: Ocarina of Time", "zelda oca"), "[Zelda]: [Oca]rina of Time");
    assert.equal(marked("Mega Man Mega", "mega"), "[Mega] Man [Mega]");
  });
  it("ignores accents both ways", () => {
    assert.equal(marked("Pokémon Red", "pokemon"), "[Pokémon] Red");
    assert.equal(marked("Pokemon Red", "pokémon"), "[Pokemon] Red");
  });
  it("leaves the name alone when nothing matches or the query is empty", () => {
    assert.deepEqual(highlightParts("Halo", "zelda"), [{ text: "Halo", match: false }]);
    assert.deepEqual(highlightParts("Halo", "  "), [{ text: "Halo", match: false }]);
  });
});
