import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { GAME_CONFIG, modeConfig, type GameMode } from "@/config/game";
import { lockRoom } from "@/lib/puzzles/lock";
import { bossOutcome } from "@/lib/scoring/boss";

import { PLAYER_MODELS, parseMix, type PlayerModel } from "./models";
import { defaultRules, playRun, simRoom, simulate, toSimPuzzle, type SimPuzzle } from "./simulate";
import { seededRandom } from "@/lib/categories/sample";

/** A player who knows every game, never errs and answers in 2 s; `aim` decides which game they name. */
const oracle = (aim: number, overrides: Partial<PlayerModel> = {}): PlayerModel => ({
  id: "oracle",
  description: "test",
  knowledge: -10,
  knowledgeSd: 0,
  spread: 0.01,
  aim,
  retryAim: aim,
  mistake: { normal: 0, hardcore: 0 },
  mistakeObscure: 0,
  thinkSeconds: 1,
  thinkSigma: 0,
  typingSeconds: { normal: 1, hardcore: 1 },
  blankGuess: 0,
  ...overrides,
});

const TINY_DATE = "2026-12-20";

/**
 * A tiny hand-made puzzle: every room holds four games of popularity 0.9, 0.6, 0.3 and 0.1. With Normal's shares
 * (20/10/10/30/30) they are Common (0 % before), Epic (47 %), Legendary (79 %) and Legendary (95 %).
 */
function tinyPuzzle(mode: GameMode): SimPuzzle {
  const room = { popularity: [0.9, 0.6, 0.3, 0.1] };
  return toSimPuzzle({ label: "tiny", date: TINY_DATE, mode, rank: 1, rooms: Array.from({ length: 7 }, () => room) }, modeConfig(mode).tierShares);
}

const playOnce = (model: PlayerModel, mode: GameMode, seed = 1) => playRun(tinyPuzzle(mode), 0, model, defaultRules(mode, TINY_DATE), seededRandom(seed));

describe("tuning simulator", () => {
  it("freezes rooms as the lock does", () => {
    const ids = [5, 9, 2, 7, 11, 3];
    const popularity = new Map([
      [5, 0.9],
      [9, 0.5],
      [2, 0.5],
      [7, 0.2],
      [11, 0.05],
    ]);
    for (const mode of ["normal", "hardcore"] as const) {
      const locked = lockRoom(ids, popularity, mode);
      const room = simRoom(ids, popularity, modeConfig(mode).tierShares);
      assert.deepEqual(room.popularity, locked.popularity);
      // A room rebuilt from the cached popularity alone tiers the same.
      const cached = toSimPuzzle({ label: "", date: "", mode, rank: 1, rooms: [{ popularity: locked.popularity }] }, modeConfig(mode).tierShares);
      assert.deepEqual(cached.rooms[0].tiers, room.tiers);
      const fromCutoffs = toSimPuzzle({ label: "", date: "", mode, rank: 1, rooms: [{ popularity: locked.popularity, cutoffs: locked.cutoffs }] }, modeConfig(mode).tierShares);
      assert.deepEqual(fromCutoffs.rooms[0].tiers, room.tiers);
    }
  });

  it("gives the same runs for the same seed, and others for another seed", () => {
    const puzzles = [tinyPuzzle("normal"), tinyPuzzle("normal")];
    const a = simulate({ puzzles, models: PLAYER_MODELS, runs: 200, seed: 7, rules: defaultRules("normal", TINY_DATE) });
    const b = simulate({ puzzles, models: PLAYER_MODELS, runs: 200, seed: 7, rules: defaultRules("normal", TINY_DATE) });
    const c = simulate({ puzzles, models: PLAYER_MODELS, runs: 200, seed: 8, rules: defaultRules("normal", TINY_DATE) });
    assert.deepEqual(a, b);
    assert.notDeepEqual(a, c);
    assert.equal(a.length, 200 * PLAYER_MODELS.length);
    // A model's runs don't depend on which other models run with it.
    const alone = simulate({ puzzles, models: [PLAYER_MODELS[1]], runs: 200, seed: 7, rules: defaultRules("normal", TINY_DATE) });
    assert.deepEqual(alone, a.filter((r) => r.model === PLAYER_MODELS[1].id));
    // Runs spread evenly over the puzzles.
    assert.equal(a.filter((r) => r.puzzle === 0).length, a.filter((r) => r.puzzle === 1).length);
  });

  it("a player who always names the most popular game gets Common in every room", () => {
    for (const mode of ["normal", "hardcore"] as const) {
      const run = playOnce(oracle(Infinity), mode);
      assert.deepEqual(
        run.rooms.map((r) => r.outcome),
        Array(7).fill("common"),
      );
      assert.equal(run.gs, 7 * GAME_CONFIG.gearScore.common);
      assert.equal(run.won, bossOutcome(run.gs, mode, TINY_DATE).won);
    }
  });

  it("a player who always names the least popular game gets the rarest tier", () => {
    const run = playOnce(oracle(-Infinity), "normal");
    assert.deepEqual(
      run.rooms.map((r) => r.outcome),
      Array(7).fill("legendary"),
    );
    assert.equal(run.gs, 700);
    assert.equal(run.won, true);
  });

  it("a player slower than the timer times out everywhere", () => {
    for (const mode of ["normal", "hardcore"] as const) {
      const run = playOnce(oracle(0, { thinkSeconds: modeConfig(mode).roomTimerSeconds }), mode);
      assert.ok(run.rooms.every((r) => r.outcome === "timeout"));
      assert.equal(run.gs, 0);
      assert.equal(run.won, false);
    }
    // A 25 s answer (1 s typing, 19 × 1.25 s thinking with four games known) fits Normal's 30 s, not Hardcore's 15 s.
    const twenty = oracle(Infinity, { thinkSeconds: 19 });
    assert.ok(playOnce(twenty, "normal").rooms.every((r) => r.outcome === "common"));
    assert.ok(playOnce(twenty, "hardcore").rooms.every((r) => r.outcome === "timeout"));
  });

  it("Normal allows one retry, Hardcore none", () => {
    const alwaysWrong = oracle(Infinity, { mistake: { normal: 1, hardcore: 1 } });
    assert.ok(playOnce(alwaysWrong, "normal").rooms.every((r) => r.outcome === "wrong" && r.wrongGuesses === 2));
    assert.ok(playOnce(alwaysWrong, "hardcore").rooms.every((r) => r.outcome === "wrong" && r.wrongGuesses === 1));

    const coinFlip = oracle(Infinity, { mistake: { normal: 0.5, hardcore: 0.5 } });
    const normal = simulate({ puzzles: [tinyPuzzle("normal")], models: [coinFlip], runs: 100, seed: 3, rules: defaultRules("normal", TINY_DATE) }).flatMap((r) => r.rooms);
    const hardcore = simulate({ puzzles: [tinyPuzzle("hardcore")], models: [coinFlip], runs: 100, seed: 3, rules: defaultRules("hardcore", TINY_DATE) }).flatMap((r) => r.rooms);
    assert.ok(normal.some((r) => r.outcome === "common" && r.wrongGuesses === 1), "Normal: right on the retry");
    assert.ok(hardcore.every((r) => r.wrongGuesses === 0 || r.outcome === "wrong"), "Hardcore: one wrong guess ends the room");
    // About 1 in 4 Normal rooms miss twice, 1 in 2 Hardcore rooms once.
    const rate = (list: typeof normal) => list.filter((r) => r.outcome === "wrong").length / list.length;
    assert.ok(Math.abs(rate(normal) - 0.25) < 0.06, `Normal ${rate(normal)}`);
    assert.ok(Math.abs(rate(hardcore) - 0.5) < 0.06, `Hardcore ${rate(hardcore)}`);
  });

  it("a player who knows no game guesses wildly or lets the timer run out", () => {
    const clueless = oracle(0, { knowledge: 10 });
    assert.ok(playOnce({ ...clueless, blankGuess: 0 }, "normal").rooms.every((r) => r.outcome === "timeout" && r.known === 0));
    assert.ok(playOnce({ ...clueless, blankGuess: 1 }, "normal").rooms.every((r) => r.outcome === "wrong" && r.wrongGuesses === 2));
  });

  it("the default models play as their names say", () => {
    const puzzles = [tinyPuzzle("normal")];
    const runs = simulate({ puzzles, models: PLAYER_MODELS, runs: 400, seed: 1, rules: defaultRules("normal", TINY_DATE) });
    const meanGs = (id: string) => {
      const mine = runs.filter((r) => r.model === id);
      return mine.reduce((sum, r) => sum + r.gs, 0) / mine.length;
    };
    const timeouts = (id: string) => runs.filter((r) => r.model === id).flatMap((r) => r.rooms).filter((r) => r.outcome === "timeout").length;
    assert.ok(meanGs("casual") < meanGs("mixed") && meanGs("mixed") < meanGs("hunter"));
    assert.ok(timeouts("slow") > timeouts("mixed"));
  });

  it("parses a mix of models", () => {
    assert.deepEqual(parseMix("casual=50, mixed=50"), { casual: 50, mixed: 50 });
    assert.throws(() => parseMix("nobody=10"), /Unknown player model/);
    assert.throws(() => parseMix("casual=0"), /at least one/);
    assert.throws(() => parseMix("casual=-1"), /Bad share/);
  });

  it("refuses a simulation without puzzles of the mode", () => {
    assert.throws(() => simulate({ puzzles: [tinyPuzzle("normal")], models: PLAYER_MODELS, runs: 1, seed: 1, rules: defaultRules("hardcore", TINY_DATE) }));
  });
});
