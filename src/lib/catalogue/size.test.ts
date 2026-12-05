import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { checkSizeGuard, MB, toTableSizes, type TableSize } from "./size";

const options = { maxSchemaMb: 250, minRowsForEstimate: 10_000, fallbackRowBytes: 200 };

const current: TableSize[] = [
  { name: "games", rows: 40_000, bytes: 40 * MB }, // measurable: ~1,049 bytes per row
  { name: "game_aliases", rows: 3_000, bytes: 3 * MB }, // too small to measure: fallback
  { name: "app_meta", rows: 0, bytes: 16_384 },
];

describe("checkSizeGuard", () => {
  it("allows a run that writes nothing", () => {
    const result = checkSizeGuard(current, { games: { insert: 0, update: 0 } }, options);
    assert.ok(result.ok);
    assert.equal(result.growthBytes, 0);
    assert.equal(result.projectedBytes, 43 * MB + 16_384);
    assert.deepEqual(result.tables, []);
  });

  it("measures bytes per row on large tables and falls back on small or new ones", () => {
    const result = checkSizeGuard(
      current,
      {
        games: { insert: 1_000, update: 1_000 },
        game_aliases: { insert: 5_000, update: 0 },
        game_age_ratings: { insert: 100, update: 0 }, // a new, empty table
      },
      options,
    );
    const byTable = new Map(result.tables.map((t) => [t.table, t]));
    assert.equal(byTable.get("games")?.bytesPerRow, (40 * MB) / 40_000);
    assert.equal(byTable.get("games")?.growthBytes, 2_000 * ((40 * MB) / 40_000), "updates count as growth");
    assert.equal(byTable.get("game_aliases")?.bytesPerRow, 200);
    assert.equal(byTable.get("game_age_ratings")?.growthBytes, 100 * 200);
    assert.equal(result.tables[0].table, "games", "largest growth first");
  });

  it("frees nothing for removed rows", () => {
    const writes = { games: { insert: 0, update: 0, remove: 30_000 } };
    const result = checkSizeGuard(current, writes, options);
    assert.equal(result.projectedBytes, result.currentBytes);
  });

  it("aborts when the projection passes the limit, and allows exactly the limit", () => {
    const perRow = (40 * MB) / 40_000;
    const room = 250 * MB - checkSizeGuard(current, {}, options).currentBytes;
    const fits = Math.floor(room / perRow);
    assert.ok(checkSizeGuard(current, { games: { insert: fits, update: 0 } }, options).ok);
    const over = checkSizeGuard(current, { games: { insert: fits + 1, update: 0 } }, options);
    assert.ok(!over.ok);
    assert.ok(over.projectedBytes > over.limitBytes);
    assert.equal(over.limitBytes, 250 * MB);
  });

  it("projects a first full load from a small sample with the fallback", () => {
    const sample: TableSize[] = [{ name: "games", rows: 720, bytes: 811_008 }];
    const result = checkSizeGuard(sample, { games: { insert: 37_000, update: 720 } }, options);
    assert.equal(result.growthBytes, 37_720 * 200);
    assert.ok(result.ok);
  });
});

describe("toTableSizes", () => {
  it("turns Postgres bigint strings into numbers", () => {
    assert.deepEqual(toTableSizes([{ name: "games", rows: "720", bytes: "811008" }]), [
      { name: "games", rows: 720, bytes: 811_008 },
    ]);
  });
});
