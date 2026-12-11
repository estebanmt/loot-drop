import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { generateCandidates, valueKeysOf, type NeighbourPuzzle } from "./generator";
import { category } from "./test-fixtures";
import { neighboursFor, planUpcoming, replaceableIds, topCandidate, type ExistingPuzzle } from "./upcoming";

let nextId = 1;
const puzzle = (over: Partial<ExistingPuzzle> & Pick<ExistingPuzzle, "date" | "status">): ExistingPuzzle => ({
  id: nextId++,
  mode: "normal",
  source: "generator",
  score: null,
  hasRuns: false,
  categoryKeys: [`platform:p${nextId}`],
  ...over,
});

describe("replaceableIds", () => {
  it("replaces only the generator's unplayed candidates, never approved or locked puzzles", () => {
    const day = [
      puzzle({ date: "2026-12-20", status: "locked", source: "sample", hasRuns: true }),
      puzzle({ date: "2026-12-20", status: "approved" }),
      puzzle({ date: "2026-12-20", status: "candidate" }),
      puzzle({ date: "2026-12-20", status: "candidate", hasRuns: true }),
      puzzle({ date: "2026-12-20", status: "candidate", source: "sample" }),
    ];
    assert.deepEqual(replaceableIds(day), [day[2].id]);
  });
});

describe("planUpcoming", () => {
  const generateOne = (keys: string[]) => () => [{ categoryKeys: keys }];

  it("leaves chosen puzzles alone and keeps the stored candidates when nothing new is found", () => {
    const locked = puzzle({ date: "2026-12-20", status: "locked", source: "sample" });
    const old = puzzle({ date: "2026-12-20", status: "candidate", score: 80 });
    const otherDay = puzzle({ date: "2026-12-21", status: "candidate", score: 70 });
    const [plan] = planUpcoming(["2026-12-20"], ["normal"], [locked, old, otherDay], generateOne(["genre:a"]));
    assert.equal(plan.chosen?.id, locked.id);
    assert.deepEqual(plan.replaceIds, [old.id]);

    const [none] = planUpcoming(["2026-12-20"], ["normal"], [locked, old], () => []);
    assert.deepEqual(none.replaceIds, []);
  });

  it("plans in date order, each day's cooldown seeing the earlier days' top candidates", () => {
    const seen: Record<string, NeighbourPuzzle[]> = {};
    const plans = planUpcoming(["2026-12-21", "2026-12-20"], ["normal"], [], (date, _mode, neighbours) => {
      seen[date] = neighbours;
      return [{ categoryKeys: [`top:${date}`] }, { categoryKeys: [`second:${date}`] }];
    });
    assert.deepEqual(plans.map((p) => p.date), ["2026-12-20", "2026-12-21"]);
    assert.deepEqual(seen["2026-12-20"], []);
    assert.deepEqual(seen["2026-12-21"], [{ date: "2026-12-20", categoryKeys: ["top:2026-12-20"] }]);
  });

  it("with the real generator, no category of a day's top candidate comes back the next day", () => {
    const keys = [
      ...["a", "b", "c", "d", "e", "f"].map((s) => `platform:${s}`),
      ...["a", "b", "c", "d", "e", "f"].map((s) => `developer:${s}`),
      ...["a", "b", "c", "d", "e", "f"].map((s) => `franchise:${s}`),
      ...["a", "b", "c", "d", "e", "f"].map((s) => `genre:${s}`),
      ...["a", "b", "c", "d", "e", "f"].map((s) => `range:${s}`),
      ...["a", "b", "c", "d", "e", "f"].map((s) => `publisher:${s}`),
      ...["a", "b", "c", "d", "e", "f"].map((s) => `exclusive:${s}`),
      ...["a", "b", "c", "d", "e", "f"].map((s) => `keyword:${s}`),
      ...["a", "b", "c", "d", "e", "f"].map((s) => `engine:${s}`),
    ];
    const pool = keys.map((key, i) => category(key, i * 20, i * 20 + 20, valueKeysOf(key)[0].split(":")[0]));
    const plans = planUpcoming(["2026-12-20", "2026-12-21"], ["normal"], [], (date, mode, neighbours) =>
      generateCandidates(pool, mode, date, neighbours).candidates.map((c) => ({ categoryKeys: c.categories.map((k) => k.key) })),
    );
    const [day1, day2] = plans;
    assert.ok(day1.candidates.length && day2.candidates.length);
    for (const c of day2.candidates) {
      for (const k of c.categoryKeys) assert.ok(!day1.candidates[0].categoryKeys.includes(k), `${k} two days running`);
    }
  });
});

describe("neighboursFor", () => {
  it("uses the chosen puzzle of a day, else (earlier days only) its top candidate", () => {
    const existing = [
      puzzle({ date: "2026-12-18", status: "candidate", score: 60, categoryKeys: ["low"] }),
      puzzle({ date: "2026-12-18", status: "candidate", score: 90, categoryKeys: ["best"] }),
      puzzle({ date: "2026-12-19", status: "candidate", score: 99, categoryKeys: ["candidate"] }),
      puzzle({ date: "2026-12-19", status: "approved", categoryKeys: ["chosen"] }),
      puzzle({ date: "2026-12-21", status: "candidate", score: 99, categoryKeys: ["later candidate"] }),
      puzzle({ date: "2026-12-22", status: "locked", categoryKeys: ["later chosen"] }),
      puzzle({ date: "2026-12-22", status: "locked", mode: "hardcore", categoryKeys: ["other mode"] }),
      puzzle({ date: "2026-12-20", status: "locked", categoryKeys: ["the day itself"] }),
      puzzle({ date: "2025-01-01", status: "locked", categoryKeys: ["too far"] }),
    ];
    const planned = new Map([["2026-12-18", [{ categoryKeys: ["planned"] }]]]);
    assert.deepEqual(
      neighboursFor("2026-12-20", "normal", existing, new Map()).map((n) => n.categoryKeys[0]),
      ["best", "chosen", "later chosen"],
    );
    assert.deepEqual(
      neighboursFor("2026-12-20", "normal", existing, planned).map((n) => n.categoryKeys[0]),
      ["planned", "chosen", "later chosen"],
    );
    assert.equal(topCandidate(existing.filter((p) => p.date === "2026-12-18"))?.categoryKeys[0], "best");
  });
});
