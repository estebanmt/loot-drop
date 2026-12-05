import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { regionMask } from "@/lib/catalogue/release-dates";

import { buildFacetValues } from "./facets";
import { CatalogueIndex } from "./membership";
import { company, COMPANY, game, link, PLATFORM, snapshot } from "./test-fixtures";

const ids = (index: CatalogueIndex, set: Iterable<number>) => [...set].map((i) => index.snapshot.games[i].id);
const JP = regionMask([5]);
const NA = regionMask([2]);

describe("version scope per facet", () => {
  const snap = snapshot({
    games: [
      game(1, "Original (N64, ported to PC by a version)", "1997-06-01"),
      game(2, "Listed on N64 by mistake (no date)", "1999-01-01"),
      game(3, "PC only", "2003-03-01"),
    ],
    platformLinks: [
      link(1, PLATFORM.n64, "1997-06-01"),
      link(1, PLATFORM.pc, "2001-10-01", { viaVersion: true }),
      link(2, PLATFORM.n64, null),
      link(2, PLATFORM.ps1, "1999-01-01"),
      link(3, PLATFORM.pc, "2003-03-01"),
    ],
    companyLinks: [
      company(1, COMPANY.nintendo, { developer: true, publisher: true }),
      // A port's developer is stored as porting (developer false), its publisher counts.
      company(1, COMPANY.portHouse, { publisher: false, viaVersion: true }),
      company(1, COMPANY.sonyEurope, { publisher: true, viaVersion: true }),
      company(3, COMPANY.nintendo, { developer: true, viaVersion: true }),
    ],
  });
  const index = new CatalogueIndex(snap);

  it("platforms count folded versions' releases, and only dated links", () => {
    assert.deepEqual(ids(index, index.onPlatforms(new Set([PLATFORM.pc]))), [1, 3]);
    assert.deepEqual(ids(index, index.onPlatforms(new Set([PLATFORM.n64]))), [1]);
  });

  it("platform + year uses the platform's release year, the release year facet the game's own", () => {
    assert.deepEqual(ids(index, index.onPlatformsInYear(new Set([PLATFORM.pc]), 2001)), [1]);
    assert.deepEqual(ids(index, index.releasedBetween(2001, 2001)), []);
    assert.deepEqual(ids(index, index.releasedBetween(1997, 1997)), [1]);
  });

  it("developer counts the game's own developers only; publisher counts versions too", () => {
    assert.deepEqual(ids(index, index.byCompanies(new Set([COMPANY.nintendo]), "developer")), [1]);
    assert.deepEqual(ids(index, index.byCompanies(new Set([COMPANY.portHouse]), "developer")), []);
    assert.deepEqual(ids(index, index.byCompanies(new Set([COMPANY.sonyEurope]), "publisher")), [1]);
  });
});

describe("platform-derived facets", () => {
  it("launch titles: within the window of a regional launch, and not much older than the platform", () => {
    const snap = snapshot({
      games: [
        game(1, "Launch game", "1996-06-23"),
        game(2, "US launch game", "1996-09-30"),
        game(3, "Three weeks late", "1996-07-14"),
        game(4, "Old game re-released at launch", "1990-11-21"),
      ],
      platformLinks: [
        link(1, PLATFORM.n64, "1996-06-23"),
        link(2, PLATFORM.n64, "1996-09-30"),
        link(3, PLATFORM.n64, "1996-07-14"),
        link(4, PLATFORM.n64, "1996-06-23"),
      ],
    });
    const index = new CatalogueIndex(snap);
    const launches = new Map([[PLATFORM.n64 as number, ["1996-06-23", "1996-09-29"]]]);
    assert.deepEqual(ids(index, index.launchTitles(launches, 14, 365)), [1, 2]);
  });

  it("released only in a region: every dated release in that region, and region data on all of them", () => {
    const snap = snapshot({
      games: [game(1, "Japan only", "1995-01-01"), game(2, "Japan and US", "1995-01-01"), game(3, "No region data", "1995-01-01")],
      platformLinks: [
        link(1, PLATFORM.ps1, "1995-01-01", { regions: JP }),
        link(1, PLATFORM.n64, null),
        link(2, PLATFORM.ps1, "1995-01-01", { regions: JP }),
        link(2, PLATFORM.n64, "1996-01-01", { regions: NA }),
        link(3, PLATFORM.ps1, "1995-01-01", { regions: 0 }),
      ],
    });
    const index = new CatalogueIndex(snap);
    assert.deepEqual(ids(index, index.regionsOnly(JP)), [1]);
  });

  it("exclusives and platform counts treat regional variants as one platform and ignore VR headsets", () => {
    const snap = snapshot({
      games: [
        game(1, "NES and Famicom", "1986-01-01"),
        game(2, "PS1 with a VR mode", "1998-01-01"),
        game(3, "NES and PC", "1990-01-01"),
      ],
      platformLinks: [
        link(1, PLATFORM.nes, "1986-01-01"),
        link(1, PLATFORM.famicom, "1985-01-01"),
        link(2, PLATFORM.ps1, "1998-01-01"),
        link(2, PLATFORM.psvr, "1998-01-01"),
        link(3, PLATFORM.nes, "1990-01-01"),
        link(3, PLATFORM.pc, "1990-01-01"),
      ],
    });
    const values = buildFacetValues(snap, { minGames: 1, asOf: "2026-12-05" });
    const members = (key: string) => {
      const v = values.find((x) => x.key === key);
      return v ? [...v.members].map((i) => snap.games[i].id) : [];
    };
    assert.deepEqual(members("exclusive:nes"), [1]);
    assert.deepEqual(members("exclusive:ps1"), [2]);
    assert.deepEqual(members("platform:nes"), [1, 3]);
  });
});

describe("buildFacetValues", () => {
  it("drops values with fewer games than the minimum", () => {
    const snap = snapshot({
      games: [game(1, "A", "1997-01-01"), game(2, "B", "1997-01-01")],
      platformLinks: [link(1, PLATFORM.n64, "1997-01-01"), link(2, PLATFORM.n64, "1997-01-01"), link(2, PLATFORM.pc, "1997-01-01")],
    });
    const keys = buildFacetValues(snap, { minGames: 2, asOf: "2026-12-05" }).map((v) => v.key);
    assert.ok(keys.includes("platform:n64"));
    assert.ok(!keys.includes("platform:pc"));
    assert.ok(keys.includes("year:1997") && keys.includes("decade:1990"));
  });
});
