import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { describeError, runSteps } from "./steps";

describe("runSteps", () => {
  it("runs every step in order, and a failing one doesn't stop or hide the others", async () => {
    const order: string[] = [];
    const results = await runSteps([
      { name: "a", run: async () => (order.push("a"), { done: 1 }) },
      {
        name: "b",
        run: async () => {
          order.push("b");
          throw new Error("query failed", { cause: new Error("connection timeout") });
        },
      },
      { name: "c", run: async () => (order.push("c"), 3) },
    ]);
    assert.deepEqual(order, ["a", "b", "c"]);
    assert.deepEqual(
      results.map((r) => [r.name, r.ok]),
      [
        ["a", true],
        ["b", false],
        ["c", true],
      ],
    );
    assert.deepEqual(results[0].result, { done: 1 });
    assert.equal(results[1].error, "query failed ← connection timeout");
    assert.equal(results[2].result, 3);
  });

  it("marks a step failed when it reports errors, keeping its results", async () => {
    const [r] = await runSteps([{ name: "lock", run: async () => ({ days: [{ ok: 1 }], errors: ["2026-12-12 hardcore: nothing to lock"] }) }]);
    assert.equal(r.ok, false);
    assert.deepEqual(r.result, { days: [{ ok: 1 }], errors: ["2026-12-12 hardcore: nothing to lock"] });
    const [fine] = await runSteps([{ name: "x", run: async () => ({ errors: [] }) }]);
    assert.equal(fine.ok, true);
  });

  it("times each step", async () => {
    let t = 0;
    const [r] = await runSteps([{ name: "x", run: async () => void (t += 40) }], () => t);
    assert.equal(r.ms, 40);
  });
});

describe("describeError", () => {
  it("keeps first lines and skips repeated causes", () => {
    const inner = new Error("timeout\nstack…");
    assert.equal(describeError(new Error("Failed query: select…", { cause: inner })), "Failed query: select… ← timeout");
    assert.equal(describeError("plain"), "plain");
  });
});
