import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { buildHealth, dayLocks } from "./health";

const today = { date: "2026-12-21", locked: { normal: true, hardcore: true } };
const tomorrow = { date: "2026-12-22", locked: { normal: true, hardcore: false } };

describe("buildHealth", () => {
  it("reports a reachable database with its migration count and the day locks", () => {
    const { status, body } = buildHealth({ ok: true, migrations: 1, today, tomorrow });
    assert.equal(status, 200);
    assert.deepEqual(body, { ok: true, db: "up", schema: "loot_drop", migrations: 1, puzzles: { today, tomorrow } });
  });

  it("keeps a missing migrations table distinct from zero migrations", () => {
    assert.equal(buildHealth({ ok: true, migrations: null, today, tomorrow }).body.migrations, null);
    assert.equal(buildHealth({ ok: true, migrations: 0, today, tomorrow }).body.migrations, 0);
  });

  it("answers 503 when DATABASE_URL is missing", () => {
    const { status, body } = buildHealth({ ok: false, reason: "not_configured" });
    assert.equal(status, 503);
    assert.equal(body.db, "not_configured");
    assert.equal(body.ok, false);
    assert.equal(body.puzzles, null);
  });

  it("answers 503 without error details when the database is unreachable", () => {
    const { status, body } = buildHealth({ ok: false, reason: "unreachable" });
    assert.equal(status, 503);
    assert.deepEqual(Object.keys(body).sort(), ["db", "migrations", "ok", "puzzles", "schema"]);
    assert.equal(body.db, "down");
  });
});

describe("dayLocks", () => {
  it("marks each mode locked only with a locked row on that date", () => {
    const rows = [
      { date: "2026-12-21", mode: "normal" },
      { date: "2026-12-21", mode: "hardcore" },
      { date: "2026-12-22", mode: "normal" },
    ];
    assert.deepEqual(dayLocks("2026-12-21", rows), { date: "2026-12-21", locked: { normal: true, hardcore: true } });
    assert.deepEqual(dayLocks("2026-12-22", rows), { date: "2026-12-22", locked: { normal: true, hardcore: false } });
    assert.deepEqual(dayLocks("2026-12-23", rows), { date: "2026-12-23", locked: { normal: false, hardcore: false } });
  });
});
