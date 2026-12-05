import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createMemoryLimiter } from "./memory";

describe("createMemoryLimiter", () => {
  it("allows `limit` hits per window and key, then refuses until the next window", () => {
    const limiter = createMemoryLimiter({ limit: 2, windowSeconds: 10 });
    const t = 1_000_000;
    assert.equal(limiter.hit("a", t), true);
    assert.equal(limiter.hit("a", t + 1), true);
    assert.equal(limiter.hit("a", t + 2), false);
    assert.equal(limiter.hit("b", t + 3), true, "other keys are counted apart");
    assert.equal(limiter.hit("a", t + 10_000), true, "a new window starts over");
  });
});
