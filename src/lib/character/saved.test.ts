import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { memoryStore } from "@/lib/plays/storage";

import { DEFAULT_LOOK, EXTRA_LOOK_IDS, isLookId, LOOK_IDS, stepLook, toLookId } from "./looks";
import { LOOK_KEY, loadSavedLook, saveLook } from "./saved";

describe("character ids", () => {
  it("the regular adventurer comes first, then the others, each once", () => {
    assert.equal(LOOK_IDS[0], DEFAULT_LOOK);
    assert.deepEqual([...EXTRA_LOOK_IDS], LOOK_IDS.slice(1));
    assert.equal(new Set(LOOK_IDS).size, LOOK_IDS.length);
  });
  it("ids fit the runs.look column (varchar 32) and are plain lowercase", () => {
    for (const id of LOOK_IDS) assert.match(id, /^[a-z][a-z0-9-]{0,31}$/);
  });
  it("anything unknown is the regular adventurer", () => {
    for (const v of [undefined, null, "", "Rogue", "wizard", 3, {}, ["rogue"]]) {
      assert.equal(isLookId(v), false);
      assert.equal(toLookId(v), DEFAULT_LOOK);
    }
    for (const id of LOOK_IDS) assert.equal(toLookId(id), id);
  });
  it("stepping wraps around both ways", () => {
    assert.equal(stepLook(DEFAULT_LOOK, -1), LOOK_IDS.at(-1));
    assert.equal(stepLook(LOOK_IDS.at(-1)!, 1), DEFAULT_LOOK);
    let id = DEFAULT_LOOK as (typeof LOOK_IDS)[number];
    for (let i = 0; i < LOOK_IDS.length; i++) id = stepLook(id, 1);
    assert.equal(id, DEFAULT_LOOK);
  });
});

describe("saved choice", () => {
  it("a first visit is the regular adventurer", () => {
    assert.equal(loadSavedLook(memoryStore()), DEFAULT_LOOK);
  });
  it("is kept (as across a reload: the same storage read again)", () => {
    const store = memoryStore();
    for (const id of LOOK_IDS) {
      saveLook(store, id);
      assert.equal(loadSavedLook(store), id);
      assert.equal(store.getItem(LOOK_KEY), id);
    }
  });
  it("an unknown or malformed value falls back to the regular adventurer", () => {
    const store = memoryStore();
    for (const raw of ["wizard", "", "ROGUE", '"rogue"', "{}", "x".repeat(1000)]) {
      store.setItem(LOOK_KEY, raw);
      assert.equal(loadSavedLook(store), DEFAULT_LOOK, raw);
    }
  });
  it("blocked storage reads as the regular adventurer and saving doesn't throw", () => {
    const broken = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("full");
      },
      removeItem: () => {},
    };
    assert.equal(loadSavedLook(broken), DEFAULT_LOOK);
    assert.doesNotThrow(() => saveLook(broken, "rogue"));
  });
});
