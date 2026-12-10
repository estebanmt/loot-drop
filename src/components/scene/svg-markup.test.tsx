import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { CAMP, CampSceneSvg } from "./camp";
import { LOGO_SIZE, LogoSprite } from "./logo";
import { REGULAR_LOOK } from "./looks";
import { Sprite } from "./sprite";
import { svgMarkup } from "./svg-markup";

describe("svgMarkup", () => {
  it("writes SVG attributes as SVG spells them and resolves function components", () => {
    const markup = svgMarkup(
      <svg viewBox="0 0 2 1" shapeRendering="crispEdges" className="a" aria-label={'Fire & "ice"'}>
        <Sprite rows={["ab"]} palette={{ a: "#ff0000", b: "" }} />
        {false}
        {null}
      </svg>,
    );
    assert.equal(
      markup,
      '<svg viewBox="0 0 2 1" shape-rendering="crispEdges" class="a" aria-label="Fire &amp; &quot;ice&quot;"><g shape-rendering="crispEdges"><rect x="0" y="0" width="1" height="1" fill="#ff0000"></rect></g></svg>',
    );
  });

  it("draws the camp scene (the Open Graph image) without React's renderer", () => {
    const markup = svgMarkup(<CampSceneSvg uid="og" pixel={8} hardcore={false} reduced look={REGULAR_LOOK} label="camp" road="bend" />);
    assert.match(markup, new RegExp(`^<svg viewBox="0 0 ${CAMP.width} ${CAMP.height}" width="${CAMP.width * 8}" height="${CAMP.height * 8}"`));
    assert.match(markup, /xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
    assert.match(markup, /<radialGradient id="og-halo"/);
    assert.match(markup, /stop-color=/);
    // Reduced: no animation classes or transitions, so a still picture shows one frame.
    assert.doesNotMatch(markup, /class=|transition/);
    assert.ok((markup.match(/<rect /g) ?? []).length > 200);
  });

  it("draws the logo", () => {
    const markup = svgMarkup(<LogoSprite pixel={2} />);
    assert.match(markup, new RegExp(`width="${LOGO_SIZE.width * 2}" height="${LOGO_SIZE.height * 2}"`));
  });
});
