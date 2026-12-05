import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { binarySearch } from "./service";

describe("binarySearch (valid-set lookup)", () => {
  it("finds the index in an ascending list, or -1", () => {
    const ids = [3, 8, 15, 1020, 7346];
    assert.equal(binarySearch(ids, 3), 0);
    assert.equal(binarySearch(ids, 1020), 3);
    assert.equal(binarySearch(ids, 7346), 4);
    assert.equal(binarySearch(ids, 9), -1);
    assert.equal(binarySearch([], 9), -1);
  });
});
