import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { buildCatalogue, collectAliases, unknownRootsToFetch } from "./build";
import { ctx, game, N64, PC, port, PS4, release } from "./test-fixtures";

const build = (candidates: ReturnType<typeof game>[], versions: ReturnType<typeof game>[] = []) =>
  buildCatalogue({ candidates, versions, ctx, allowedKeywordIds: new Set([500]), played: new Map([[1, 0.002]]) });

describe("buildCatalogue", () => {
  it("maps a game row with its tier, release date and popularity", () => {
    const out = build([game({ id: 1, name: " Super Game 64 ", release_dates: [release(N64, 1998)], total_rating: 81.5 })]);
    assert.equal(out.games.length, 1);
    const [row] = out.games;
    assert.equal(row.name, "Super Game 64");
    assert.equal(row.tier, "complete");
    assert.equal(row.gameType, "main_game");
    assert.equal(row.firstReleaseDate, "1998-02-20");
    assert.equal(row.releaseYear, 1998);
    assert.equal(row.played, 0.002);
    assert.equal(row.totalRating, 81.5);
    assert.deepEqual(out.report.rejected, {});
  });

  it("folds ports: platforms and names go to the original, flagged as via a version", () => {
    const original = game({ id: 1, name: "Final Fantasy VII", platforms: [7], total_rating_count: 100 });
    const pcPort = port(1, { id: 2, name: "Final Fantasy VII (PC)", platforms: [PC, 7] });
    const out = build([original], [pcPort]);
    assert.deepEqual(
      out.platforms.map((p) => [p.platformId, p.viaVersion]),
      [
        [7, false],
        [PC, true],
      ],
    );
    assert.deepEqual(out.aliases, [{ gameId: 1, name: "Final Fantasy VII (PC)", source: "version" }]);
    assert.equal(out.report.foldedVersions, 1);
  });

  it("adds folded versions' ratings and popularity to their game (the Final Fantasy VII case)", () => {
    // IGDB: the famous FF7 (427) is an expanded edition of the Japanese original (393025).
    const original = game({ id: 393025, name: "Final Fantasy VII", total_rating_count: 11, total_rating: 90 });
    const international = game({
      id: 427,
      name: "Final Fantasy VII",
      game_type: 10,
      parent_game: 393025,
      total_rating_count: 1643,
      total_rating: 88,
    });
    const out = buildCatalogue({
      candidates: [original],
      versions: [international],
      ctx,
      allowedKeywordIds: new Set(),
      played: new Map([
        [393025, 0.0001],
        [427, 0.0031],
      ]),
    });
    const [row] = out.games;
    assert.equal(row.id, 393025);
    assert.equal(row.totalRatingCount, 1654);
    assert.ok(Math.abs(row.played! - 0.0032) < 1e-12);
    assert.ok(row.totalRating! > 88 && row.totalRating! < 88.1, "weighted toward the edition with more ratings");
    assert.deepEqual(out.versionIds, [427]);
  });

  it("lets versions' ratings carry an original into the light tier", () => {
    const original = game({ id: 1, total_rating_count: 1 });
    const edition = game({ id: 2, version_parent: 1, total_rating_count: 5 });
    assert.equal(build([original], [edition]).games[0]?.tier, "light");
  });

  it("keeps remakes as separate games linked to their original", () => {
    const original = game({ id: 1, total_rating_count: 100 });
    const remake = game({ id: 2, game_type: 8, parent_game: 1, platforms: [PS4], total_rating_count: 50 });
    const out = build([original, remake]);
    assert.deepEqual(
      out.games.map((g) => [g.id, g.gameType, g.parentGameId]),
      [
        [1, "main_game", null],
        [2, "remake", 1],
      ],
    );
  });

  it("links a remake to the game its IGDB parent folds into", () => {
    const original = game({ id: 393025, total_rating_count: 11 });
    const international = game({ id: 427, game_type: 10, parent_game: 393025 });
    const remake = game({ id: 11169, game_type: 8, parent_game: 427, total_rating_count: 513 });
    const out = build([original, remake], [international]);
    assert.equal(out.games.find((g) => g.id === 11169)?.parentGameId, 393025);
  });

  it("merges company roles; a port's developer counts as a porting studio", () => {
    const original = game({
      id: 1,
      total_rating_count: 10,
      involved_companies: [
        { id: 1, company: 10, developer: true },
        { id: 2, company: 11, publisher: true },
      ],
    });
    const p = port(1, { involved_companies: [{ id: 3, company: 12, developer: true }, { id: 4, company: 11, publisher: true }] });
    const out = build([original], [p]);
    const byCompany = new Map(out.companies.map((c) => [c.companyId, c]));
    assert.deepEqual(byCompany.get(10), { gameId: 1, companyId: 10, developer: true, publisher: false, porting: false, viaVersion: false });
    assert.equal(byCompany.get(11)?.viaVersion, false, "seen on the game itself too");
    assert.deepEqual(byCompany.get(12), { gameId: 1, companyId: 12, developer: false, publisher: false, porting: true, viaVersion: true });
  });

  it("keeps only curated keywords and merges franchise fields", () => {
    const out = build([game({ id: 1, total_rating_count: 5, keywords: [500, 501], franchise: 7, franchises: [7, 8] })]);
    assert.deepEqual(out.keywords, [[1, 500]]);
    assert.deepEqual(out.franchises, [
      [1, 7],
      [1, 8],
    ]);
  });

  it("counts rejections by reason", () => {
    const out = build([game({ cover: undefined }), game({ game_type: 1 }), game({ total_rating_count: 1 })]);
    assert.equal(out.games.length, 0);
    assert.deepEqual(out.report.rejected, { no_cover: 1, game_type: 1, below_threshold: 1 });
  });
});

describe("collectAliases", () => {
  it("dedupes case-insensitively and skips the main name", () => {
    const g = game({
      id: 1,
      name: "Breath of the Wild",
      alternative_names: [{ id: 1, name: "BotW" }, { id: 2, name: "botw" }, { id: 3, name: "breath of the wild" }],
      game_localizations: [{ id: 4, name: "ゼルダの伝説 ブレス オブ ザ ワイルド" }],
    });
    assert.deepEqual(
      collectAliases(g, []).map((a) => [a.name, a.source]),
      [
        ["BotW", "alternative_name"],
        ["ゼルダの伝説 ブレス オブ ザ ワイルド", "localization"],
      ],
    );
  });
});

describe("collectAliases file names", () => {
  it("skips executables and disc images", () => {
    const g = game({ id: 1, name: "Resident Evil 2", alternative_names: [{ id: 1, name: "re2.exe" }, { id: 2, name: "RE2" }] });
    const p = port(1, { name: "FF7_Launcher.EXE" });
    assert.deepEqual(collectAliases(g, [p]).map((x) => x.name), ["RE2"]);
  });
});

describe("unknownRootsToFetch", () => {
  it("asks for unfetched originals of official complete-tier ports or of rated versions", () => {
    const officialPort = port(77, { release_dates: [release(N64, 1999)] });
    const ratedEdition = game({ version_parent: 66, total_rating_count: 40 });
    const pcPort = port(88, { release_dates: [release(PC, 1999)] });
    assert.deepEqual(unknownRootsToFetch([], [officialPort, ratedEdition, pcPort], ctx), [66, 77]);
  });

  it("doesn't ask for originals that were already fetched", () => {
    const original = game({ id: 77 });
    const officialPort = port(77, { release_dates: [release(N64, 1999)] });
    assert.deepEqual(unknownRootsToFetch([original], [officialPort], ctx), []);
  });
});
