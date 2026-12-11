import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { snapshotAsOf } from "./snapshot";
import { GENRE, PLATFORM, company, COMPANY, game, link, snapshot } from "./test-fixtures";

describe("snapshotAsOf", () => {
  const full = snapshot({
    games: [game(1, "Old", "1996-06-23"), game(2, "Next week", "2026-12-24")],
    platformLinks: [
      link(1, PLATFORM.n64, "1996-06-23"),
      link(1, PLATFORM.switch, "2026-12-22"), // a re-release after the cut
      link(2, PLATFORM.switch, "2026-12-24"),
    ],
    companyLinks: [company(1, COMPANY.nintendo, { developer: true }), company(2, COMPANY.nintendo, { publisher: true })],
    links: { ...snapshot().links, genres: [[1, GENRE.rpg], [2, GENRE.shooter]] },
    ageRatings: [{ gameId: 2, organization: "ESRB", rating: "E" }],
  });

  it("drops games released after the date, and their links (D17)", () => {
    const cut = snapshotAsOf(full, "2026-12-20");
    assert.deepEqual(cut.games.map((g) => g.name), ["Old"]);
    assert.deepEqual(cut.companyLinks.map((l) => l.gameId), [1]);
    assert.deepEqual(cut.links.genres, [[1, GENRE.rpg]]);
    assert.deepEqual(cut.ageRatings, []);
  });

  it("keeps a platform released on later without its date, as the database read does", () => {
    const cut = snapshotAsOf(full, "2026-12-20");
    assert.deepEqual(
      cut.platformLinks.map((l) => [l.platformId, l.firstReleaseDate]),
      [
        [PLATFORM.n64, "1996-06-23"],
        [PLATFORM.switch, null],
      ],
    );
    // On or after every date, nothing changes.
    assert.deepEqual(snapshotAsOf(full, "2026-12-24"), full);
  });
});
