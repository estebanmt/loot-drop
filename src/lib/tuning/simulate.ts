import { GAME_CONFIG, modeConfig, type GameMode, type TierShares } from "@/config/game";
import { seededRandom } from "@/lib/categories/sample";
import { assignTiers, tierForPopularity, type Tier, type TierCutoffs } from "@/lib/rarity/tiers";
import { judgeGuess } from "@/lib/runs/rules";
import { bossRequirement } from "@/lib/scoring/boss";

import type { PlayerModel } from "./models";

/**
 * The tuning simulator (PLAN.md step 25): simulated players play real puzzles room by room with the game's rules
 * (tiers from each room's cutoffs, GS per tier, Normal's retry, Hardcore's single guess, timeouts as empty slots, the
 * boss check). Pure and seeded: the same puzzles, models and seed give the same runs. Writes nothing anywhere.
 */

/** One room as the simulator sees it: each valid game's popularity and the tier it earns. */
export interface SimRoom {
  popularity: readonly number[];
  tiers: readonly Tier[];
}

export interface SimPuzzle {
  /** For the report: "2026-12-14 #2" (date and candidate rank) or a puzzle id. */
  label: string;
  date: string;
  mode: GameMode;
  rooms: readonly SimRoom[];
}

/**
 * A room as the lock would freeze it (`lockRoom`, D13): popularity from `popularityById` (0 when missing), cutoffs
 * from the tier walk with `shares`. With the mode's configured shares this is exactly `lockRoom`.
 */
export function simRoom(validGameIds: readonly number[], popularityById: ReadonlyMap<number, number>, shares: TierShares): SimRoom {
  const popularity = validGameIds.map((id) => popularityById.get(id) ?? 0);
  const { cutoffs } = assignTiers(
    validGameIds.map((id, i) => ({ id, popularity: popularity[i] })),
    shares,
  );
  return lockedSimRoom(popularity, cutoffs);
}

/** A locked room: its stored popularity snapshot and cutoffs, as players get it. */
export function lockedSimRoom(popularity: readonly number[], cutoffs: TierCutoffs): SimRoom {
  return { popularity, tiers: popularity.map((p) => tierForPopularity(p, cutoffs)) };
}

/**
 * A puzzle as loaded (and cached by the script): each room's valid games' popularity, plus the stored cutoffs of a
 * locked room. Rooms without cutoffs get them from the tier shares being simulated, as the lock would.
 */
export interface SourcePuzzle {
  label: string;
  date: string;
  mode: GameMode;
  /** The candidate's rank on its day (1 = the one the cron would approve); 1 for a locked puzzle. */
  rank: number;
  rooms: { popularity: number[]; cutoffs?: TierCutoffs }[];
}

export function toSimPuzzle(source: SourcePuzzle, shares: TierShares): SimPuzzle {
  return {
    label: source.label,
    date: source.date,
    mode: source.mode,
    rooms: source.rooms.map((room) =>
      room.cutoffs
        ? lockedSimRoom(room.popularity, room.cutoffs)
        : // Ties take one tier whatever their order (D25), so the index stands in for the game id.
          simRoom(
            room.popularity.map((_, i) => i),
            new Map(room.popularity.map((p, i) => [i, p])),
            shares,
          ),
    ),
  };
}

/** The numbers a simulation plays by: the mode's timer and attempts always come from the config. */
export interface SimRules {
  mode: GameMode;
  gearScore: Readonly<Record<Tier, number>>;
  requirement: number;
}

/** The game's rules for `mode`, with the boss requirement of puzzle day `date` (D73). */
export function defaultRules(mode: GameMode, date: string): SimRules {
  return { mode, gearScore: GAME_CONFIG.gearScore, requirement: bossRequirement(mode, date) };
}

/** How a room ended: the tier found, or an empty slot. */
export type SimOutcome = Tier | "wrong" | "timeout";

export interface SimRoomResult {
  outcome: SimOutcome;
  /** Wrong guesses made (Normal: up to 2). */
  wrongGuesses: number;
  /** Valid games the player knew. */
  known: number;
}

export interface SimRun {
  model: string;
  /** Index into the simulated puzzles. */
  puzzle: number;
  rooms: SimRoomResult[];
  gs: number;
  won: boolean;
}

// ─── Random helpers ──────────────────────────────────────────────────────────

type Random = () => number;

/** A standard normal draw (Box–Muller). */
export function normal(random: Random): number {
  const u = 1 - random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * random());
}

/** A seed for one mode and model (FNV-1a), so each model's runs don't depend on which other models run. */
export function simSeed(seed: number, mode: GameMode, modelId: string): number {
  let hash = 0x811c9dc5;
  for (const ch of `${seed}|${mode}|${modelId}`) hash = Math.imul(hash ^ ch.charCodeAt(0), 0x01000193);
  return hash >>> 0;
}

/** Probability that a player with `knowledge` knows a game of `popularity` (see `models.ts`). */
export const knowsProbability = (popularity: number, knowledge: number, spread: number) =>
  1 / (1 + Math.exp(-(popularity - knowledge) / spread));

/**
 * Index into `known` (game indices) picked with weight `p^aim`. `Infinity` takes the most popular game known and
 * `-Infinity` the least popular (how well a game is known grows with its popularity, and popularity still orders
 * games a player knows equally well).
 */
export function pick(known: readonly number[], p: readonly number[], popularity: readonly number[], aim: number, random: Random): number {
  if (aim === Infinity || aim === -Infinity) {
    let best = 0;
    for (let i = 1; i < known.length; i++) {
      const better = aim > 0 ? popularity[known[i]] > popularity[known[best]] : popularity[known[i]] < popularity[known[best]];
      if (better) best = i;
    }
    return best;
  }
  const logs = known.map((g) => aim * Math.log(Math.max(p[g], 1e-12)));
  const top = Math.max(...logs);
  const weights = logs.map((l) => Math.exp(l - top));
  let r = random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < weights.length; i++) if ((r -= weights[i]) < 0) return i;
  return weights.length - 1;
}

// ─── Playing ─────────────────────────────────────────────────────────────────

/**
 * One room: the player recalls the valid games they know, guesses (Normal may retry once), and the real rules judge
 * each guess (`judgeGuess`). A guess the player can't make within the room's timer is a timeout: the input closes at
 * the timer (the server's latency grace isn't thinking time).
 */
export function playRoom(room: SimRoom, model: PlayerModel, knowledge: number, mode: GameMode, random: Random): SimRoomResult {
  const p = room.popularity.map((pop) => knowsProbability(pop, knowledge, model.spread));
  const known: number[] = [];
  for (let g = 0; g < p.length; g++) if (random() < p[g]) known.push(g);

  const timerMs = modeConfig(mode).roomTimerSeconds * 1000;
  const thinkMedian = model.thinkSeconds * (1 + 1 / Math.max(1, known.length));
  let elapsedMs = 0;
  let wrongGuesses = 0;
  for (;;) {
    elapsedMs += (model.typingSeconds[mode] + thinkMedian * Math.exp(model.thinkSigma * normal(random))) * 1000;
    let valid = false;
    let game = -1;
    if (known.length) {
      game = known[pick(known, p, room.popularity, wrongGuesses ? model.retryAim : model.aim, random)];
      valid = random() >= model.mistake[mode] + model.mistakeObscure * (1 - p[game]);
    } else if (random() >= model.blankGuess) {
      return { outcome: "timeout", wrongGuesses, known: 0 };
    }
    if (elapsedMs > timerMs) return { outcome: "timeout", wrongGuesses, known: known.length };
    const judged = judgeGuess({ mode, startedAtMs: 0, nowMs: elapsedMs, wrongGuesses, valid });
    if (judged === "correct") return { outcome: room.tiers[game], wrongGuesses, known: known.length };
    if (judged !== "retry") return { outcome: judged, wrongGuesses: wrongGuesses + (judged === "wrong" ? 1 : 0), known: known.length };
    wrongGuesses++;
  }
}

export const gsOf = (outcome: SimOutcome, gearScore: SimRules["gearScore"]) =>
  outcome === "wrong" || outcome === "timeout" ? 0 : gearScore[outcome];

/** One run of a puzzle: a player of `model` (their knowledge drawn once) through every room, then the boss. */
export function playRun(puzzle: SimPuzzle, index: number, model: PlayerModel, rules: SimRules, random: Random): SimRun {
  const knowledge = model.knowledge + model.knowledgeSd * normal(random);
  const rooms = puzzle.rooms.map((room) => playRoom(room, model, knowledge, rules.mode, random));
  const gs = rooms.reduce((sum, r) => sum + gsOf(r.outcome, rules.gearScore), 0);
  // The boss check of `bossOutcome`, against the simulated requirement.
  return { model: model.id, puzzle: index, rooms, gs, won: gs >= rules.requirement };
}

/**
 * `runs` runs per model, spread evenly over the puzzles (run i plays puzzle i mod n), every model with its own
 * seeded stream.
 */
export function simulate({
  puzzles,
  models,
  runs,
  seed,
  rules,
}: {
  puzzles: readonly SimPuzzle[];
  models: readonly PlayerModel[];
  runs: number;
  seed: number;
  rules: SimRules;
}): SimRun[] {
  const mine = puzzles.filter((p) => p.mode === rules.mode);
  if (!mine.length) throw new Error(`No ${rules.mode} puzzles to simulate`);
  if (!Number.isInteger(runs) || runs < 1) throw new Error(`runs must be a whole number ≥ 1, got ${runs}`);
  const out: SimRun[] = [];
  for (const model of models) {
    const random = seededRandom(simSeed(seed, rules.mode, model.id));
    for (let i = 0; i < runs; i++) {
      const index = i % mine.length;
      out.push(playRun(mine[index], index, model, rules, random));
    }
  }
  return out;
}
