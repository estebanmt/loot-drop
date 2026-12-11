import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { enqueueRegeneration, FINISHED_VISIBLE_MS, regenerationJobs } from "./regeneration-queue";

const deferred = () => {
  let resolve!: (days: number) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<number>((res, rej) => ((resolve = res), (reject = rej)));
  return { promise, resolve, reject };
};
const tick = () => new Promise((r) => setTimeout(r, 0));
const mine = (from: string) => regenerationJobs().filter((j) => j.from === from);

describe("background regeneration queue", () => {
  it("runs one regeneration at a time per mode, and modes side by side", async () => {
    const first = deferred();
    const second = deferred();
    const other = deferred();
    const started: string[] = [];
    const a = enqueueRegeneration({ mode: "normal", from: "2031-01-02", to: "2031-01-08" }, () => (started.push("a"), first.promise));
    const b = enqueueRegeneration({ mode: "normal", from: "2031-01-03", to: "2031-01-08" }, () => (started.push("b"), second.promise));
    const c = enqueueRegeneration({ mode: "hardcore", from: "2031-01-04", to: "2031-01-08" }, () => (started.push("c"), other.promise));
    await tick();
    assert.deepEqual(started, ["a", "c"]);
    assert.equal(mine("2031-01-02")[0].state, "running");
    assert.equal(mine("2031-01-03")[0].state, "queued");

    first.resolve(6);
    await a;
    await tick();
    assert.deepEqual(started, ["a", "c", "b"]);
    assert.deepEqual([mine("2031-01-02")[0].state, mine("2031-01-02")[0].days], ["done", 6]);

    second.resolve(5);
    other.resolve(4);
    await Promise.all([b, c]);
    assert.equal(mine("2031-01-03")[0].state, "done");
  });

  it("keeps a failure on its job without blocking the next one", async () => {
    const failing = deferred();
    const failed = enqueueRegeneration({ mode: "normal", from: "2031-02-02", to: "2031-02-08" }, () => failing.promise);
    const next = enqueueRegeneration({ mode: "normal", from: "2031-02-03", to: "2031-02-08" }, async () => 2);
    const original = console.error;
    console.error = () => {};
    try {
      failing.reject(new Error("database went away"));
      await failed; // settles, never rejects
      await next;
    } finally {
      console.error = original;
    }
    assert.deepEqual([mine("2031-02-02")[0].state, mine("2031-02-02")[0].error], ["failed", "database went away"]);
    assert.deepEqual([mine("2031-02-03")[0].state, mine("2031-02-03")[0].days], ["done", 2]);
  });

  it("forgets finished jobs after a while, never running ones", async () => {
    let clock = 1_000_000;
    const hold = deferred();
    const done = enqueueRegeneration({ mode: "hardcore", from: "2031-03-02", to: "2031-03-08" }, async () => 1, () => clock);
    await done;
    const running = enqueueRegeneration({ mode: "hardcore", from: "2031-03-03", to: "2031-03-08" }, () => hold.promise, () => clock);
    await tick();
    assert.equal(regenerationJobs(clock + FINISHED_VISIBLE_MS - 1).filter((j) => j.from === "2031-03-02").length, 1);
    clock += FINISHED_VISIBLE_MS;
    const later = regenerationJobs(clock);
    assert.equal(later.filter((j) => j.from === "2031-03-02").length, 0);
    assert.equal(later.find((j) => j.from === "2031-03-03")?.state, "running");
    hold.resolve(1);
    await running;
  });
});
