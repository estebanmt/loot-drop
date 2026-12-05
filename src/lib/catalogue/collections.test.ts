import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { buildCatalogue } from "./build";
import { filterCollectionLinks } from "./collections";
import { ctx, game, port } from "./test-fixtures";

describe("filterCollectionLinks", () => {
  it("drops collections with fewer distinct catalogue games than the minimum", () => {
    const links = [
      [1, 39],
      [2, 39],
      [3, 500], // a lone member: the rest of the collection is outside the catalogue
    ] as const;
    assert.deepEqual(filterCollectionLinks(links, 2), [
      [1, 39],
      [2, 39],
    ]);
    assert.deepEqual(filterCollectionLinks(links, 1), links);
  });

  it("counts a game once even when it is linked twice", () => {
    assert.deepEqual(
      filterCollectionLinks(
        [
          [1, 7],
          [1, 7],
        ],
        2,
      ),
      [],
    );
  });
});

describe("buildCatalogue collections", () => {
  const build = (candidates: ReturnType<typeof game>[], versions: ReturnType<typeof game>[] = []) =>
    buildCatalogue({ candidates, versions, ctx, allowedKeywordIds: new Set(), played: new Map(), minCollectionGames: 2 });

  it("keeps only links from catalogue games, and collections that reach the minimum", () => {
    const ff7 = game({ id: 1, total_rating_count: 50, collections: [39, 9007] });
    const ff8 = game({ id: 2, total_rating_count: 50, collections: [39] });
    const fanHack = game({ id: 3, total_rating_count: 0, collections: [9007] }); // not in the catalogue
    const out = build([ff7, ff8, fanHack]);
    assert.deepEqual(out.games.map((g) => g.id), [1, 2]);
    assert.deepEqual(out.collections, [
      [1, 39],
      [2, 39],
    ]);
  });

  it("uses the game's own collections, not its folded versions'", () => {
    const a = game({ id: 1, total_rating_count: 50 });
    const b = game({ id: 2, total_rating_count: 50 });
    const out = build([a, b], [port(1, { collections: [77] }), port(2, { collections: [77] })]);
    assert.deepEqual(out.collections, []);
  });
});
