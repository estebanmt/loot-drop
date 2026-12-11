import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { emptyDays, overrideNow } from "./daily";

describe("emptyDays (the top-up fills only days without any puzzle)", () => {
  it("lists the days and modes with nothing stored", () => {
    const stored = [
      { date: "2026-12-17", mode: "normal" as const },
      { date: "2026-12-17", mode: "hardcore" as const },
      { date: "2026-12-18", mode: "normal" as const },
    ];
    assert.deepEqual(emptyDays(stored, "2026-12-17", "2026-12-19"), [
      { date: "2026-12-18", mode: "hardcore" },
      { date: "2026-12-19", mode: "normal" },
      { date: "2026-12-19", mode: "hardcore" },
    ]);
  });

  it("is empty when every day has something, or the range is empty", () => {
    assert.deepEqual(emptyDays([{ date: "2026-12-18", mode: "normal" }, { date: "2026-12-18", mode: "hardcore" }], "2026-12-18", "2026-12-18"), []);
    assert.deepEqual(emptyDays([], "2026-12-19", "2026-12-18"), []);
  });

  it("never lists the browser tests' date", () => {
    assert.deepEqual(emptyDays([], "2000-01-01", "2000-01-01"), []);
  });
});

describe("overrideNow (dev only: run the job as on another night)", () => {
  const realNow = new Date("2026-12-11T15:00:00Z");

  it("stands for 22:00 UTC of that day", () => {
    assert.deepEqual(overrideNow("2026-12-15", realNow), { now: new Date("2026-12-15T22:00:00Z") });
    assert.deepEqual(overrideNow("2026-12-11", realNow), { now: new Date("2026-12-11T22:00:00Z") });
  });

  it("refuses past days (the browser tests' date among them) and bad dates", () => {
    assert.ok("error" in overrideNow("2026-12-10", realNow));
    assert.ok("error" in overrideNow("1999-12-31", realNow));
    assert.ok("error" in overrideNow("2026-13-01", realNow));
  });
});
