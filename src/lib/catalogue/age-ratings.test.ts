import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { mapAgeRatings, ratingRank, type AgeRatingCategory } from "./age-ratings";
import { buildCatalogue } from "./build";
import { ctx, game, port } from "./test-fixtures";

// Recorded from IGDB's `age_rating_categories` (organization resolved to its name), plus two other boards.
const categories = new Map<number, AgeRatingCategory>([
  [1, { organization: "ESRB", rating: "RP" }],
  [3, { organization: "ESRB", rating: "E" }],
  [5, { organization: "ESRB", rating: "T" }],
  [6, { organization: "ESRB", rating: "M" }],
  [10, { organization: "PEGI", rating: "12" }],
  [12, { organization: "PEGI", rating: "18" }],
  [15, { organization: "CERO", rating: "C" }],
  [17, { organization: "CERO", rating: "Z" }],
  [22, { organization: "USK", rating: "18" }],
  [35, { organization: "ACB", rating: "M" }],
]);
const ratings = (...ids: number[]) => ids.map((id) => ({ id: id * 100, rating_category: id }));

describe("mapAgeRatings", () => {
  it("keeps ESRB, PEGI and CERO and drops other boards", () => {
    const g = game({ id: 1, age_ratings: ratings(6, 12, 17, 22, 35) });
    assert.deepEqual(mapAgeRatings(g, [], categories), [
      { gameId: 1, organization: "ESRB", rating: "M" },
      { gameId: 1, organization: "PEGI", rating: "18" },
      { gameId: 1, organization: "CERO", rating: "Z" },
    ]);
  });

  it("drops ESRB 'rating pending', unknown categories and entries without a category", () => {
    const g = game({ id: 1, age_ratings: [...ratings(1, 999), { id: 5 }] });
    assert.deepEqual(mapAgeRatings(g, [], categories), []);
  });

  it("resolves several ratings from one board to the strictest", () => {
    const g = game({ id: 1, age_ratings: ratings(5, 3, 6, 10) });
    assert.deepEqual(mapAgeRatings(g, [], categories), [
      { gameId: 1, organization: "ESRB", rating: "M" },
      { gameId: 1, organization: "PEGI", rating: "12" },
    ]);
  });

  it("prefers the game's own rating and fills missing boards from folded versions", () => {
    // Final Fantasy VII: the Japanese original has no ratings; its international edition has them all.
    const g = game({ id: 1, age_ratings: ratings(5) });
    const edition = port(1, { age_ratings: ratings(6, 10, 15) });
    assert.deepEqual(mapAgeRatings(g, [edition], categories), [
      { gameId: 1, organization: "ESRB", rating: "T" },
      { gameId: 1, organization: "PEGI", rating: "12" },
      { gameId: 1, organization: "CERO", rating: "C" },
    ]);
  });

  it("orders each board's scale from least to most restrictive", () => {
    assert.ok(ratingRank("ESRB", "E10+") > ratingRank("ESRB", "E"));
    assert.ok(ratingRank("PEGI", "16") > ratingRank("PEGI", "7"));
    assert.ok(ratingRank("CERO", "Z") > ratingRank("CERO", "A"));
    assert.equal(ratingRank("ESRB", "RP"), -1);
  });

  it("is wired into buildCatalogue", () => {
    const out = buildCatalogue({
      candidates: [game({ id: 1, total_rating_count: 10, age_ratings: ratings(6) })],
      versions: [],
      ctx,
      allowedKeywordIds: new Set(),
      played: new Map(),
      ageRatingCategories: categories,
    });
    assert.deepEqual(out.ageRatings, [{ gameId: 1, organization: "ESRB", rating: "M" }]);
  });
});
