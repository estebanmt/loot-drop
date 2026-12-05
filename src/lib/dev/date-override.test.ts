import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { datePlayable, DateNotAllowedError, resolvePuzzleDate } from "./date-override";

const now = new Date("2026-12-05T15:00:00Z");

describe("resolvePuzzleDate", () => {
  it("defaults to today in every environment", () => {
    assert.equal(resolvePuzzleDate(null, { now, nodeEnv: "production" }), "2026-12-05");
    assert.equal(resolvePuzzleDate("", { now, nodeEnv: "development" }), "2026-12-05");
  });

  it("allows any valid date under npm run dev", () => {
    assert.equal(resolvePuzzleDate("2000-01-01", { now, nodeEnv: "development" }), "2000-01-01");
  });

  it("is disabled in production: only today's date is accepted", () => {
    assert.equal(resolvePuzzleDate("2026-12-05", { now, nodeEnv: "production" }), "2026-12-05");
    assert.throws(() => resolvePuzzleDate("2000-01-01", { now, nodeEnv: "production" }), DateNotAllowedError);
    assert.throws(() => resolvePuzzleDate("2026-12-06", { now, nodeEnv: "test" }), DateNotAllowedError);
  });

  it("refuses malformed dates everywhere", () => {
    assert.throws(() => resolvePuzzleDate("2026-13-01", { now, nodeEnv: "development" }), DateNotAllowedError);
    assert.throws(() => resolvePuzzleDate("yesterday", { now, nodeEnv: "development" }), DateNotAllowedError);
  });
});

describe("datePlayable", () => {
  it("only lets today's run go on in production", () => {
    assert.equal(datePlayable("2026-12-05", { now, nodeEnv: "production" }), true);
    assert.equal(datePlayable("2026-12-04", { now, nodeEnv: "production" }), false);
    assert.equal(datePlayable("2026-12-04", { now, nodeEnv: "development" }), true);
  });
});
