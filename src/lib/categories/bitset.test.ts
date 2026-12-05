import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { Bitset } from "./bitset";

describe("Bitset", () => {
  it("adds, counts, intersects and iterates in order across word boundaries", () => {
    const a = Bitset.of(100, [0, 31, 32, 63, 64, 99]);
    const b = Bitset.of(100, [31, 32, 50, 99]);
    assert.equal(a.count(), 6);
    assert.ok(a.has(63) && !a.has(62));
    assert.deepEqual([...a.and(b)], [31, 32, 99]);
    assert.equal(a.andCount(b), 3);
  });

  it("fingerprints equal sets equally and different sets differently", () => {
    assert.equal(Bitset.of(64, [1, 40]).fingerprint(), Bitset.of(64, [40, 1]).fingerprint());
    assert.notEqual(Bitset.of(64, [1, 40]).fingerprint(), Bitset.of(64, [1, 41]).fingerprint());
  });
});
