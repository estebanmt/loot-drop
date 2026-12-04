import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { groupVersionsByRoot, resolveRoot, versionEdges } from "./fold";
import { game, port } from "./test-fixtures";

describe("versionEdges", () => {
  it("uses a version's own parent_game or version_parent", () => {
    const original = game({ id: 1 });
    const p = port(1, { id: 2 });
    const edition = game({ id: 3, version_parent: 1 });
    assert.deepEqual([...versionEdges([original, p, edition])].sort(), [
      [2, 1],
      [3, 1],
    ]);
  });

  it("falls back to the original's ports and expanded_games arrays", () => {
    const original = game({ id: 1, ports: [2], expanded_games: [3] });
    const p = port(0, { id: 2, parent_game: undefined });
    const expanded = game({ id: 3, game_type: 10 });
    const edges = versionEdges([original, p, expanded]);
    assert.equal(edges.get(2), 1);
    assert.equal(edges.get(3), 1);
  });

  it("prefers the version's own pointer over another game's array", () => {
    const a = game({ id: 1, ports: [3] });
    const b = game({ id: 2 });
    const p = port(2, { id: 3 });
    assert.equal(versionEdges([a, b, p]).get(3), 2);
  });

  it("never folds remakes or remasters", () => {
    const original = game({ id: 1 });
    const remake = game({ id: 2, game_type: 8, parent_game: 1 });
    const remaster = game({ id: 3, game_type: 9, parent_game: 1 });
    assert.equal(versionEdges([original, remake, remaster]).size, 0);
  });
});

describe("resolveRoot", () => {
  it("follows chains of versions to the first real game", () => {
    // PC port (4) → International edition (3) → original (1)
    const edges = new Map([
      [4, 3],
      [3, 1],
    ]);
    assert.equal(resolveRoot(4, edges, new Set([3, 4])), 1);
  });

  it("returns an unfetched parent so it can be fetched", () => {
    assert.equal(resolveRoot(2, new Map([[2, 99]]), new Set([2])), 99);
  });

  it("drops orphans and cycles", () => {
    assert.equal(resolveRoot(2, new Map(), new Set([2])), undefined);
    const cycle = new Map([
      [2, 3],
      [3, 2],
    ]);
    assert.equal(resolveRoot(2, cycle, new Set([2, 3])), undefined);
  });
});

describe("groupVersionsByRoot", () => {
  it("groups versions under the game they fold into", () => {
    const original = game({ id: 1 });
    const p1 = port(1, { id: 2 });
    const p2 = port(2, { id: 3 }); // port of a port
    const byRoot = groupVersionsByRoot([p1, p2], [original]);
    assert.deepEqual(
      byRoot.get(1)?.map((v) => v.id).sort(),
      [2, 3],
    );
  });
});
