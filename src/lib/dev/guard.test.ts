import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { devToolsEnabled } from "./guard";

describe("devToolsEnabled", () => {
  it("is only on under next dev", () => {
    assert.equal(devToolsEnabled("development"), true);
    assert.equal(devToolsEnabled("production"), false);
    assert.equal(devToolsEnabled("test"), false);
    assert.equal(devToolsEnabled(undefined), false);
  });
});
