import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { buildHealth } from "./health";

describe("buildHealth", () => {
  it("reports a reachable database with its migration count", () => {
    const { status, body } = buildHealth({ ok: true, migrations: 1 });
    assert.equal(status, 200);
    assert.deepEqual(body, { ok: true, db: "up", schema: "loot_drop", migrations: 1 });
  });

  it("keeps a missing migrations table distinct from zero migrations", () => {
    assert.equal(buildHealth({ ok: true, migrations: null }).body.migrations, null);
    assert.equal(buildHealth({ ok: true, migrations: 0 }).body.migrations, 0);
  });

  it("answers 503 when DATABASE_URL is missing", () => {
    const { status, body } = buildHealth({ ok: false, reason: "not_configured" });
    assert.equal(status, 503);
    assert.equal(body.db, "not_configured");
    assert.equal(body.ok, false);
  });

  it("answers 503 without error details when the database is unreachable", () => {
    const { status, body } = buildHealth({ ok: false, reason: "unreachable" });
    assert.equal(status, 503);
    assert.deepEqual(Object.keys(body).sort(), ["db", "migrations", "ok", "schema"]);
    assert.equal(body.db, "down");
  });
});
