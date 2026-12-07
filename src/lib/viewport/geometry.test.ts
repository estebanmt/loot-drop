import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { keyboardOpen, pixelScale, viewportBox } from "./geometry";

describe("viewportBox", () => {
  it("covers nothing without a visual viewport", () => {
    assert.deepEqual(viewportBox({ width: 390, height: 844 }, null), { width: 390, height: 844, offsetTop: 0, keyboard: 0 });
  });
  it("measures the keyboard from the visual viewport, also when iOS pans the page", () => {
    const box = viewportBox({ width: 390, height: 844 }, { width: 390, height: 508, offsetTop: 0 });
    assert.equal(box.keyboard, 336);
    assert.equal(keyboardOpen(box, 844), true);
    const panned = viewportBox({ width: 390, height: 844 }, { width: 390, height: 508, offsetTop: 120 });
    assert.equal(panned.keyboard, 216);
    assert.equal(panned.offsetTop, 120);
  });
  it("doesn't call a collapsing browser bar a keyboard", () => {
    const box = viewportBox({ width: 390, height: 844 }, { width: 390, height: 790, offsetTop: 0 });
    assert.equal(keyboardOpen(box, 844), false);
  });
});

describe("pixelScale", () => {
  const scene = { width: 112, height: 70 };
  it("contains at the largest whole number that fits", () => {
    assert.equal(pixelScale({ width: 390, height: 400 }, scene, "contain"), 3);
    assert.equal(pixelScale({ width: 390, height: 150 }, scene, "contain"), 2);
    assert.equal(pixelScale({ width: 1200, height: 700 }, scene, "contain"), 10);
  });
  it("covers at the smallest whole number that fills", () => {
    assert.equal(pixelScale({ width: 390, height: 844 }, scene, "cover"), 13);
    assert.equal(pixelScale({ width: 390, height: 200 }, scene, "cover"), 4);
  });
  it("spans the width whatever the height", () => {
    assert.equal(pixelScale({ width: 390, height: 844 }, scene, "width"), 4);
    assert.equal(pixelScale({ width: 1200, height: 300 }, scene, "width"), 11);
  });
  it("never goes below the minimum", () => {
    assert.equal(pixelScale({ width: 50, height: 30 }, scene, "contain"), 1);
    assert.equal(pixelScale({ width: 0, height: 0 }, scene, "contain", 2), 2);
  });
});
