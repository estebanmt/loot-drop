import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { GAME_CONFIG, modeConfig } from "@/config/game";
import { assignTiers, type TierCutoffs } from "@/lib/rarity/tiers";

import {
  AdminError,
  approvalPlan,
  cooldownClashes,
  effectiveChanged,
  effectivePuzzle,
  refusal,
  reportDecision,
  validateRoomName,
  type AdminPuzzle,
  type PuzzleAction,
} from "./rules";

const TODAY = "2026-12-11";
const puzzle = (over: Partial<AdminPuzzle> = {}): AdminPuzzle => ({
  id: 1,
  date: "2026-12-13",
  mode: "normal",
  status: "candidate",
  source: "generator",
  score: 50,
  hasRuns: false,
  ...over,
});
const allowed = (action: PuzzleAction, p: AdminPuzzle, today = TODAY) => refusal(action, p, today) === null;

describe("refusal: what each action may touch", () => {
  it("leaves past days and the browser tests' date alone", () => {
    for (const action of ["approve", "unapprove", "reroll", "rename", "discard"] as const) {
      assert.equal(allowed(action, puzzle({ date: "2000-01-01", status: "locked", source: "sample" })), false, action);
      assert.equal(allowed(action, puzzle({ date: "2026-12-10" })), false, action);
    }
  });

  it("approves only candidates, from today on", () => {
    assert.equal(allowed("approve", puzzle()), true);
    assert.equal(allowed("approve", puzzle({ date: TODAY })), true);
    assert.equal(allowed("approve", puzzle({ status: "approved" })), false);
    assert.equal(allowed("approve", puzzle({ status: "locked" })), false);
  });

  it("sends back only approved puzzles that aren't locked", () => {
    assert.equal(allowed("unapprove", puzzle({ status: "approved" })), true);
    assert.equal(allowed("unapprove", puzzle({ status: "locked" })), false);
    assert.equal(allowed("unapprove", puzzle()), false);
  });

  it("rerolls candidates and approved puzzles, never locked ones (D30)", () => {
    assert.equal(allowed("reroll", puzzle()), true);
    assert.equal(allowed("reroll", puzzle({ status: "approved" })), true);
    assert.equal(allowed("reroll", puzzle({ status: "locked" })), false);
    assert.equal(allowed("reroll", puzzle({ status: "locked", date: TODAY })), false);
  });

  it("renames any puzzle from today on, locked ones included (D30)", () => {
    assert.equal(allowed("rename", puzzle({ status: "locked", date: TODAY, hasRuns: true })), true);
    assert.equal(allowed("rename", puzzle({ status: "approved" })), true);
  });

  it("discards only unplayed locked samples of later days", () => {
    const sample = puzzle({ status: "locked", source: "sample" });
    assert.equal(allowed("discard", sample), true);
    assert.equal(allowed("discard", { ...sample, hasRuns: true }), false, "played");
    assert.equal(allowed("discard", { ...sample, date: TODAY }), false, "today is being played");
    assert.equal(allowed("discard", { ...sample, source: "generator" }), false, "a locked generator puzzle");
    assert.equal(allowed("discard", { ...sample, status: "approved" }), false);
    assert.equal(allowed("discard", puzzle()), false);
  });
});

describe("approvalPlan", () => {
  it("swaps the day's approved puzzle back to the candidates", () => {
    const target = puzzle({ id: 2 });
    assert.deepEqual(approvalPlan(target, [puzzle({ id: 1, status: "approved" }), target], TODAY), { unapprove: 1 });
    assert.deepEqual(approvalPlan(target, [puzzle({ id: 1 }), target], TODAY), { unapprove: null });
  });

  it("refuses a day that has a locked puzzle, and says when it can be discarded", () => {
    const target = puzzle({ id: 2 });
    const sample = puzzle({ id: 1, status: "locked", source: "sample" });
    assert.throws(() => approvalPlan(target, [sample, target], TODAY), (e: AdminError) => e.code === "day_locked" && /Discard it first/.test(e.message));
    assert.throws(
      () => approvalPlan(target, [{ ...sample, hasRuns: true }, target], TODAY),
      (e: AdminError) => e.code === "day_locked" && !/Discard/.test(e.message),
    );
  });

  it("refuses what isn't a candidate", () => {
    const approved = puzzle({ status: "approved" });
    assert.throws(() => approvalPlan(approved, [approved], TODAY), (e: AdminError) => e.code === "cannot_approve");
  });
});

describe("effectivePuzzle and effectiveChanged", () => {
  it("is the chosen puzzle, else the top candidate", () => {
    const a = puzzle({ id: 1, score: 40 });
    const b = puzzle({ id: 2, score: 60 });
    assert.equal(effectivePuzzle([a, b])?.id, 2);
    assert.equal(effectivePuzzle([{ ...a, status: "approved" }, b])?.id, 1);
    assert.equal(effectivePuzzle([]), null);
  });

  it("changes only when the categories do", () => {
    assert.equal(effectiveChanged(["a", "b"], ["a", "b"]), false);
    assert.equal(effectiveChanged(["a", "b"], ["a", "c"]), true);
    assert.equal(effectiveChanged(["a", "b"], ["b", "a"]), true);
    assert.equal(effectiveChanged(null, ["a"]), true);
    assert.equal(effectiveChanged(null, null), false);
  });
});

describe("validateRoomName", () => {
  const others = ["Juegos de Nintendo 64", "Juegos de Capcom"];
  const ok = (raw: unknown) => {
    const r = validateRoomName(raw, others);
    assert.ok("name" in r, JSON.stringify(r));
    return r.name;
  };
  const bad = (raw: unknown, pattern: RegExp) => {
    const r = validateRoomName(raw, others);
    assert.ok("error" in r && pattern.test(r.error), JSON.stringify(r));
  };

  it("trims and collapses spaces, and keeps accents and punctuation", () => {
    assert.equal(ok("  Juegos   de\tterror  lanzados en los 2000 "), "Juegos de terror lanzados en los 2000");
    assert.equal(ok("Juegos con “Dark” en el título"), "Juegos con “Dark” en el título");
    assert.equal(ok("Beat 'em ups de los 90"), "Beat 'em ups de los 90");
    assert.equal(ok("Juegos de Pokémon".normalize("NFD")), "Juegos de Pokémon".normalize("NFC"));
  });

  it("refuses names too short, too long, without letters, or with invisible characters", () => {
    const { minLength, maxLength } = GAME_CONFIG.admin.roomName;
    bad("ab".slice(0, minLength - 1), /at least/);
    bad("   ", /at least/);
    bad("x".repeat(maxLength + 1), /at most/);
    assert.equal(ok("x".repeat(maxLength)).length, maxLength);
    bad("1990 – 1994", /letter/);
    bad("Juegos​ de Sega", /invisible/);
    bad("Juegos\u0007 de Sega", /invisible/);
    bad(undefined, /missing/);
    bad(42, /missing/);
  });

  it("refuses another room's name (any case)", () => {
    bad("juegos de capcom", /already/);
    assert.equal(ok("Juegos de Capcom de los 90"), "Juegos de Capcom de los 90");
  });
});

describe("reportDecision", () => {
  const cutoffs: TierCutoffs = { common: 0.8, uncommon: 0.6, rare: 0.4, epic: 0.2 };
  const locked = { id: 5, status: "locked" as const, date: "2026-12-09" };
  const room = { validGameIds: [10, 20, 30], cutoffs, accepted: [40] };
  const game = (id: number, firstReleaseDate = "2001-05-01") => ({ id, name: `Game ${id}`, firstReleaseDate });

  it("gives the tier the stored cutoffs give the game's popularity (D13)", () => {
    const tier = (popularity: number | undefined) => {
      const d = reportDecision({ puzzle: locked, room, game: game(99), popularity });
      assert.equal(d.action, "accept");
      return d.action === "accept" ? d.tier : null;
    };
    assert.equal(tier(0.95), "common");
    assert.equal(tier(0.8), "common", "a cutoff is the lowest popularity of its tier");
    assert.equal(tier(0.7), "uncommon");
    assert.equal(tier(0.45), "rare");
    assert.equal(tier(0.3), "epic");
    assert.equal(tier(0.05), "legendary");
    assert.equal(tier(undefined), "legendary", "no popularity row counts as 0");
    assert.equal(tier(-1), "legendary");
  });

  it("matches the tier a room's own games get at that popularity", () => {
    const shares = modeConfig("normal").tierShares;
    const entries = Array.from({ length: 40 }, (_, i) => ({ id: i + 1, popularity: 1 / (i + 1) }));
    const { entries: tiered, cutoffs: real } = assignTiers(entries, shares);
    for (const e of tiered) {
      const d = reportDecision({ puzzle: locked, room: { validGameIds: [], cutoffs: real, accepted: [] }, game: game(1000), popularity: e.popularity });
      assert.equal(d.action === "accept" && d.tier, e.tier, `popularity ${e.popularity}`);
    }
  });

  it("only closes the reports of a game that is already valid", () => {
    assert.deepEqual(reportDecision({ puzzle: locked, room, game: game(20), popularity: 0.5 }), { action: "already_valid" });
    assert.deepEqual(reportDecision({ puzzle: locked, room, game: game(40), popularity: 0.5 }), { action: "already_valid" });
  });

  it("refuses unreleased games, unlocked puzzles, missing games and dates before launch", () => {
    const code = (fn: () => unknown) => {
      try {
        fn();
      } catch (e) {
        return (e as AdminError).code;
      }
      return null;
    };
    assert.equal(code(() => reportDecision({ puzzle: locked, room, game: game(99, "2026-12-10"), popularity: 1 })), "unreleased");
    assert.equal(code(() => reportDecision({ puzzle: locked, room, game: game(99, "2026-12-09"), popularity: 1 })), null, "released that day");
    assert.equal(code(() => reportDecision({ puzzle: { ...locked, status: "approved" }, room, game: game(99), popularity: 1 })), "not_locked");
    assert.equal(code(() => reportDecision({ puzzle: locked, room: { ...room, cutoffs: null }, game: game(99), popularity: 1 })), "not_locked");
    assert.equal(code(() => reportDecision({ puzzle: locked, room, game: undefined, popularity: 1 })), "unknown_game");
    assert.equal(code(() => reportDecision({ puzzle: { ...locked, date: "2000-01-01" }, room, game: game(99, "1999-01-01"), popularity: 1 })), "before_launch");
  });
});

describe("cooldownClashes", () => {
  it("names the nearby days a room clashes with", () => {
    const neighbours = [
      { date: "2026-12-12", categoryKeys: ["franchise:zelda", "platform:n64"] },
      { date: "2026-12-30", categoryKeys: ["developer:capcom"] },
    ];
    const clashes = cooldownClashes(["collection:zelda", "platform:n64+genre:rpg", "developer:capcom", "genre:puzzle"], "2026-12-13", "normal", neighbours);
    assert.deepEqual(clashes, [["2026-12-12"], ["2026-12-12"], [], []]);
  });
});
