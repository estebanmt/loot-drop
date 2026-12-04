import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { diffRows, sameFields } from "./diff";

type Row = { id: number; name: string; played: number | null; at?: Date | null };
const key = (r: Row) => String(r.id);
const same = sameFields<Row>(["id", "name", "played", "at"]);

describe("diffRows", () => {
  it("writes nothing when stored rows already match", () => {
    const rows: Row[] = [{ id: 1, name: "A", played: 0.5 }];
    assert.deepEqual(diffRows(rows, [{ ...rows[0] }], key, same), { insert: [], update: [], remove: [] });
  });

  it("splits new, changed and removed rows", () => {
    const existing: Row[] = [
      { id: 1, name: "A", played: 1 },
      { id: 2, name: "B", played: 1 },
    ];
    const desired: Row[] = [
      { id: 2, name: "B2", played: 1 },
      { id: 3, name: "C", played: null },
    ];
    const diff = diffRows(existing, desired, key, same);
    assert.deepEqual(diff.insert.map((r) => r.id), [3]);
    assert.deepEqual(diff.update.map((r) => r.id), [2]);
    assert.deepEqual(diff.remove.map((r) => r.id), [1]);
  });

  it("keeps the first of duplicate desired rows", () => {
    const diff = diffRows<Row>([], [{ id: 1, name: "first", played: null }, { id: 1, name: "second", played: null }], key, same);
    assert.deepEqual(diff.insert.map((r) => r.name), ["first"]);
  });
});

describe("sameFields", () => {
  it("tolerates float4 round-trips of popularity values", () => {
    assert.ok(same({ id: 1, name: "A", played: 0.0038583565 }, { id: 1, name: "A", played: 0.003858356550335884 }));
    assert.ok(!same({ id: 1, name: "A", played: 0.0038 }, { id: 1, name: "A", played: 0.0039 }));
  });

  it("compares dates by time and null against null", () => {
    const t = new Date("2026-01-01T00:00:00Z");
    assert.ok(same({ id: 1, name: "A", played: null, at: t }, { id: 1, name: "A", played: null, at: new Date(t) }));
    assert.ok(!same({ id: 1, name: "A", played: null, at: t }, { id: 1, name: "A", played: null, at: null }));
    assert.ok(!same({ id: 1, name: "A", played: null }, { id: 1, name: "A", played: 0 }));
  });
});
