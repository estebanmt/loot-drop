import { GAME_CONFIG, type GameMode } from "@/config/game";
import { MAX_GS } from "@/lib/scoring/gs";
import { TIERS, type Tier } from "@/lib/rarity/tiers";

import type { PlayerModel } from "./models";
import type { SimOutcome, SimPuzzle, SimRules, SimRun } from "./simulate";

/**
 * The simulator's report (PLAN.md step 25), read like the tuning panel (`src/lib/admin/tuning.ts`): GS in the same
 * 50-point bins, the median, the win rate against the requirement; plus the requirement that would give each target
 * win rate and how often each tier drops. "The players" are the models weighted by the mix.
 */

export const TARGET_WIN_RATES = [0.3, 0.35, 0.4] as const;
export const OUTCOMES: readonly SimOutcome[] = [...TIERS, "wrong", "timeout"];

export interface Sample {
  gs: number;
  weight: number;
}

/**
 * The weighted `q`-quantile (0–1) of `values`: the first value whose cumulative weight passes `q` of the total, and
 * the mean of two neighbours when it lands exactly on the boundary between them, so with equal weights the median
 * is the tuning panel's `median` (the middle value, or the mean of the two middle ones).
 */
export function weightedQuantile(samples: readonly Sample[], q: number): number | null {
  const sorted = samples.filter((s) => s.weight > 0).sort((a, b) => a.gs - b.gs);
  if (!sorted.length) return null;
  const total = sorted.reduce((sum, s) => sum + s.weight, 0);
  const target = q * total;
  const eps = 1e-9 * total;
  let cumulative = 0;
  for (let i = 0; i < sorted.length; i++) {
    cumulative += sorted[i].weight;
    if (Math.abs(cumulative - target) <= eps && i + 1 < sorted.length && q > 0) return (sorted[i].gs + sorted[i + 1].gs) / 2;
    if (cumulative > target + eps || (q === 0 && cumulative > 0)) return sorted[i].gs;
  }
  return sorted[sorted.length - 1].gs;
}

/** Share (0–1) of the weight with GS at or above `requirement` (the boss check of `bossOutcome`). */
export function winRateAt(samples: readonly Sample[], requirement: number): number {
  let total = 0;
  let wins = 0;
  for (const s of samples) {
    total += s.weight;
    if (s.gs >= requirement) wins += s.weight;
  }
  return total ? wins / total : 0;
}

/**
 * The requirement (a multiple of `step`, 0 to the maximum GS) whose win rate comes closest to `target`; of two
 * equally close, the higher one. GS values are multiples of 5, so a step of 5 misses no distinct outcome.
 */
export function requirementFor(samples: readonly Sample[], target: number, step = 5): { requirement: number; winRate: number } {
  let best = { requirement: 0, winRate: winRateAt(samples, 0) };
  for (let requirement = step; requirement <= MAX_GS; requirement += step) {
    const winRate = winRateAt(samples, requirement);
    if (Math.abs(winRate - target) <= Math.abs(best.winRate - target) + 1e-12) best = { requirement, winRate };
  }
  return best;
}

/** Shares (0–1) of the weight in 50-point bins (`GAME_CONFIG.admin.gsBucket`) from 0 to the maximum GS. */
export function gsShares(samples: readonly Sample[], width: number = GAME_CONFIG.admin.gsBucket) {
  const n = Math.floor(MAX_GS / width) + 1;
  const bins = Array.from({ length: n }, (_, i) => ({ from: i * width, to: (i + 1) * width, share: 0 }));
  const total = samples.reduce((sum, s) => sum + s.weight, 0);
  for (const s of samples) bins[Math.min(n - 1, Math.floor(Math.max(0, s.gs) / width))].share += total ? s.weight / total : 0;
  return bins;
}

export interface GroupSummary {
  id: string;
  /** Share of "the players" (0–1); null for the mix itself. */
  share: number | null;
  runs: number;
  meanGs: number;
  p10: number;
  p25: number;
  medianGs: number;
  p75: number;
  p90: number;
  winRate: number;
  requirementFor: { target: number; requirement: number; winRate: number }[];
  bins: { from: number; to: number; share: number }[];
  /** Share (0–1) of rooms ending in each tier or empty slot. */
  outcomes: Record<SimOutcome, number>;
  /** Share of rooms with at least one wrong guess (Normal: before a retry too). */
  roomsWithWrongGuess: number;
  /** Share of rooms where the player knew none of the valid games. */
  roomsKnowingNone: number;
}

interface WeightedRun {
  run: SimRun;
  weight: number;
}

function summariseGroup(id: string, share: number | null, list: readonly WeightedRun[], requirement: number): GroupSummary {
  const samples = list.map((w) => ({ gs: w.run.gs, weight: w.weight }));
  const total = samples.reduce((sum, s) => sum + s.weight, 0);
  const outcomes = Object.fromEntries(OUTCOMES.map((o) => [o, 0])) as Record<SimOutcome, number>;
  let roomWeight = 0;
  let wrongWeight = 0;
  let noneWeight = 0;
  for (const { run, weight } of list) {
    for (const room of run.rooms) {
      outcomes[room.outcome] += weight;
      roomWeight += weight;
      if (room.wrongGuesses > 0) wrongWeight += weight;
      if (room.known === 0) noneWeight += weight;
    }
  }
  for (const o of OUTCOMES) outcomes[o] = roomWeight ? outcomes[o] / roomWeight : 0;
  const q = (x: number) => weightedQuantile(samples, x) ?? 0;
  return {
    id,
    share,
    runs: list.length,
    meanGs: total ? samples.reduce((sum, s) => sum + s.gs * s.weight, 0) / total : 0,
    p10: q(0.1),
    p25: q(0.25),
    medianGs: q(0.5),
    p75: q(0.75),
    p90: q(0.9),
    winRate: winRateAt(samples, requirement),
    requirementFor: TARGET_WIN_RATES.map((target) => ({ target, ...requirementFor(samples, target) })),
    bins: gsShares(samples),
    outcomes,
    roomsWithWrongGuess: roomWeight ? wrongWeight / roomWeight : 0,
    roomsKnowingNone: roomWeight ? noneWeight / roomWeight : 0,
  };
}

export interface Spread {
  min: number;
  p25: number;
  median: number;
  p75: number;
  max: number;
  /** Standard deviation of the per-puzzle values. */
  sd: number;
  /** Standard error of their mean: how much the overall figure moves with another set of puzzles this size. */
  se: number;
}

export function spreadOf(values: readonly number[]): Spread {
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  const mean = sorted.reduce((a, b) => a + b, 0) / n;
  const sd = n > 1 ? Math.sqrt(sorted.reduce((sum, v) => sum + (v - mean) ** 2, 0) / (n - 1)) : 0;
  const q = (x: number) => weightedQuantile(sorted.map((gs) => ({ gs, weight: 1 })), x) ?? 0;
  return { min: sorted[0], p25: q(0.25), median: q(0.5), p75: q(0.75), max: sorted[n - 1], sd, se: sd / Math.sqrt(n) };
}

export interface ModeReport {
  mode: GameMode;
  requirement: number;
  seed: number;
  puzzles: number;
  runsPerModel: number;
  /** Mix shares as given (normalised to 0–1). */
  mix: Record<string, number>;
  models: GroupSummary[];
  players: GroupSummary;
  /** "The players'" win rate per puzzle, at the current requirement and at the 35 % one. */
  puzzleWinRates: { atRequirement: Spread; atTarget: Spread & { requirement: number } };
  /** Mean share (0–1), by count, of a room's valid games in each tier: what the tier shares make of real rooms. */
  validTierShares: Record<Tier, number>;
  /** Median valid games per room. */
  medianValidGames: number;
}

/** Normalises the mix to shares of 1 over the models that ran (a model left out of the mix gets 0). */
export function normaliseMix(mix: Readonly<Record<string, number>>, models: readonly PlayerModel[]): Record<string, number> {
  const total = models.reduce((sum, m) => sum + (mix[m.id] ?? 0), 0);
  if (!(total > 0)) throw new Error("The mix gives every simulated model a share of 0");
  return Object.fromEntries(models.map((m) => [m.id, (mix[m.id] ?? 0) / total]));
}

export function buildModeReport({
  runs,
  puzzles,
  models,
  mix,
  rules,
  seed,
}: {
  runs: readonly SimRun[];
  puzzles: readonly SimPuzzle[];
  models: readonly PlayerModel[];
  mix: Readonly<Record<string, number>>;
  rules: SimRules;
  seed: number;
}): ModeReport {
  const shares = normaliseMix(mix, models);
  const byModel = new Map(models.map((m) => [m.id, runs.filter((r) => r.model === m.id)]));
  const weighted: WeightedRun[] = [];
  for (const m of models) {
    const list = byModel.get(m.id)!;
    for (const run of list) weighted.push({ run, weight: shares[m.id] / list.length });
  }
  const players = summariseGroup("players", null, weighted, rules.requirement);
  const target = players.requirementFor.find((r) => r.target === 0.35)!.requirement;

  const mine = puzzles.filter((p) => p.mode === rules.mode);
  const perPuzzle = (requirement: number) =>
    mine.map((_, index) => {
      let rate = 0;
      for (const m of models) {
        const list = byModel.get(m.id)!.filter((r) => r.puzzle === index);
        if (list.length) rate += shares[m.id] * winRateAt(list.map((r) => ({ gs: r.gs, weight: 1 })), requirement);
      }
      return rate;
    });

  const validTierShares = Object.fromEntries(TIERS.map((t) => [t, 0])) as Record<Tier, number>;
  const sizes: number[] = [];
  let roomCount = 0;
  for (const puzzle of mine) {
    for (const room of puzzle.rooms) {
      if (!room.tiers.length) continue;
      roomCount++;
      sizes.push(room.tiers.length);
      for (const tier of room.tiers) validTierShares[tier] += 1 / room.tiers.length;
    }
  }
  for (const t of TIERS) validTierShares[t] = roomCount ? validTierShares[t] / roomCount : 0;

  return {
    mode: rules.mode,
    requirement: rules.requirement,
    seed,
    puzzles: mine.length,
    runsPerModel: Math.max(...[...byModel.values()].map((l) => l.length)),
    mix: shares,
    models: models.map((m) => summariseGroup(m.id, shares[m.id], byModel.get(m.id)!.map((run) => ({ run, weight: 1 })), rules.requirement)),
    players,
    puzzleWinRates: { atRequirement: spreadOf(perPuzzle(rules.requirement)), atTarget: { ...spreadOf(perPuzzle(target)), requirement: target } },
    validTierShares,
    medianValidGames: spreadOf(sizes.length ? sizes : [0]).median,
  };
}

// ─── Text ────────────────────────────────────────────────────────────────────

const pct = (v: number, digits = 1) => `${(v * 100).toFixed(digits)} %`;
const pad = (s: string | number, n: number) => String(s).padStart(n);
const SHORT: Record<SimOutcome, string> = { common: "C", uncommon: "U", rare: "R", epic: "E", legendary: "L", wrong: "wrong", timeout: "t/o" };

export function formatModeReport(report: ModeReport): string {
  const lines: string[] = [];
  const title = report.mode === "normal" ? "Normal" : "Hardcore";
  lines.push(
    `══ ${title} · boss at ${report.requirement} Aura · ${report.puzzles} puzzles · ${report.runsPerModel} runs per model · seed ${report.seed} ══`,
  );
  lines.push("");
  lines.push(
    `${"".padEnd(9)}${pad("share", 6)}${pad("mean", 6)}${pad("p10", 5)}${pad("p25", 5)}${pad("med", 5)}${pad("p75", 5)}${pad("p90", 5)}` +
      `${pad(`win@${report.requirement}`, 10)}   ${TARGET_WIN_RATES.map((t) => `for ${Math.round(t * 100)} %`).join("      ")}`,
  );
  const row = (g: GroupSummary) =>
    `${g.id.padEnd(9)}${pad(g.share === null ? "" : `${Math.round(g.share * 100)}%`, 6)}${pad(Math.round(g.meanGs), 6)}` +
    `${pad(g.p10, 5)}${pad(g.p25, 5)}${pad(g.medianGs, 5)}${pad(g.p75, 5)}${pad(g.p90, 5)}${pad(pct(g.winRate), 10)}   ` +
    g.requirementFor.map((r) => `${pad(r.requirement, 3)} (${pct(r.winRate, 0).padStart(4)})`).join("  ");
  for (const g of report.models) lines.push(row(g));
  lines.push(row(report.players));

  lines.push("");
  lines.push(
    `Room outcomes (share of rooms; "wrong ≥1": rooms with a wrong guess, Normal's retried ones included; "knew 0": the player knew no valid game):`,
  );
  lines.push(`${"".padEnd(9)}${OUTCOMES.map((o) => pad(SHORT[o], 7)).join("")}${pad("wrong ≥1", 10)}${pad("knew 0", 8)}`);
  for (const g of [...report.models, report.players]) {
    lines.push(
      `${g.id.padEnd(9)}${OUTCOMES.map((o) => pad(pct(g.outcomes[o], 0), 7)).join("")}${pad(pct(g.roomsWithWrongGuess, 0), 10)}` +
        pad(pct(g.roomsKnowingNone, 0), 8),
    );
  }
  lines.push(
    `Valid games per tier in these rooms (by count, mean of rooms; median room ${report.medianValidGames} games): ` +
      TIERS.map((t) => `${SHORT[t]} ${pct(report.validTierShares[t], 0)}`).join(" · "),
  );

  lines.push("");
  lines.push(`Aura of "the players" (50-point bins, ▒ = boss defeated at ${report.requirement}):`);
  const max = Math.max(...report.players.bins.map((b) => b.share));
  for (const b of report.players.bins) {
    if (b.from > 0 && b.share === 0 && b.from > report.players.p90 + 100) continue;
    const bar = (b.from >= report.requirement ? "▒" : "█").repeat(Math.round((b.share / (max || 1)) * 40));
    lines.push(`${pad(b.from, 5)}–${String(b.to - 1).padEnd(4)}${pad(pct(b.share), 8)}  ${bar}`);
  }

  const s = report.puzzleWinRates;
  const spread = (x: Spread) =>
    `min ${pct(x.min, 0)} · p25 ${pct(x.p25, 0)} · median ${pct(x.median, 0)} · p75 ${pct(x.p75, 0)} · max ${pct(x.max, 0)} ` +
    `(sd ${pct(x.sd, 0)}; ± ${pct(x.se)} on the mean from the choice of puzzles)`;
  lines.push("");
  lines.push(`Win rate of "the players" per puzzle (the day matters this much):`);
  lines.push(`  at ${report.requirement}: ${spread(s.atRequirement)}`);
  lines.push(`  at ${s.atTarget.requirement} (35 %): ${spread(s.atTarget)}`);
  return lines.join("\n");
}

/** Side by side: the key figures of the same simulation under several seeds. */
export function formatSeedComparison(reports: readonly ModeReport[]): string {
  const seeds = [...new Set(reports.map((r) => r.seed))];
  const lines: string[] = [`Seeds side by side (${seeds.join(" vs ")}): median Aura · win rate · requirement for 30 / 35 / 40 %`];
  for (const mode of [...new Set(reports.map((r) => r.mode))]) {
    const mine = reports.filter((r) => r.mode === mode);
    lines.push(`${mode} (boss at ${mine[0].requirement}):`);
    for (const id of [...mine[0].models.map((m) => m.id), "players"]) {
      const cells = mine.map((r) => {
        const g = id === "players" ? r.players : r.models.find((m) => m.id === id)!;
        return `${pad(g.medianGs, 4)} · ${pad(pct(g.winRate), 7)} · ${g.requirementFor.map((x) => pad(x.requirement, 3)).join(" / ")}`;
      });
      lines.push(`  ${id.padEnd(9)}${cells.join("   |   ")}`);
    }
  }
  return lines.join("\n");
}
