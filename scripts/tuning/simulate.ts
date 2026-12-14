import "../load-env";

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";

import { GAME_CONFIG, GAME_MODES, modeConfig, type GameMode, type TierShares } from "../../src/config/game";
import { getDb } from "../../src/db";
import { gamePopularity } from "../../src/db/schema";
import { TIERS, type Tier } from "../../src/lib/rarity/tiers";
import { addDays, isIsoDate, puzzleDateAt } from "../../src/lib/puzzles/day";
import { generateUpcoming } from "../../src/lib/puzzles/generate-upcoming";
import { listPuzzles } from "../../src/lib/puzzles/queries";
import { DEFAULT_MIX, PLAYER_MODELS, parseMix } from "../../src/lib/tuning/models";
import { buildModeReport, formatModeReport, formatSeedComparison, type ModeReport } from "../../src/lib/tuning/report";
import { defaultRules, simulate, toSimPuzzle, type SimPuzzle, type SimRules, type SourcePuzzle } from "../../src/lib/tuning/simulate";

// Simulated runs for tuning the boss requirements (PLAN.md step 25). Reads the database, writes nothing to it.
//
//   npm run tuning:simulate -- --days 14 --runs 2000
//   npm run tuning:simulate -- --seed 1,2                      # two seeds, then a side-by-side summary
//   npm run tuning:simulate -- --normal-requirement 180 --hardcore-requirement 160
//   npm run tuning:simulate -- --normal-shares 30,15,15,20,20  # try other tier shares (generated puzzles only)
//   npm run tuning:simulate -- --puzzles locked --from 2026-12-05 --days 14
//   npm run tuning:simulate -- --cache tuning-puzzles.json   # reuse today's puzzles between runs (skips the generator)
//
// Puzzles: "generated" (default) dry-runs the generator from --from (today by default) for --days days, both modes,
// every candidate (--top-only: only the one the cron would approve), and freezes each room as the lock would, with
// today's blended popularity. "locked" plays the locked puzzles of those days with their stored popularity and cutoffs.
// Runs are judged with the boss requirements in force on the last simulated day (D73) unless --*-requirement is given.

const { values: args } = parseArgs({
  options: {
    days: { type: "string", default: "14" },
    runs: { type: "string", default: "2000" },
    seed: { type: "string", default: "1" },
    from: { type: "string" },
    mode: { type: "string" },
    puzzles: { type: "string", default: "generated" },
    "top-only": { type: "boolean", default: false },
    mix: { type: "string" },
    "normal-requirement": { type: "string" },
    "hardcore-requirement": { type: "string" },
    "normal-shares": { type: "string" },
    "hardcore-shares": { type: "string" },
    gs: { type: "string" },
    json: { type: "string" },
    cache: { type: "string" },
  },
});

const today = puzzleDateAt(new Date());
const from = args.from ?? today;
if (!isIsoDate(from)) throw new Error(`--from must be YYYY-MM-DD, got ${from}`);
const days = Number(args.days);
if (!Number.isInteger(days) || days < 1) throw new Error(`--days must be a whole number ≥ 1`);
const runs = Number(args.runs);
const seeds = args.seed.split(",").map(Number);
if (seeds.some((s) => !Number.isInteger(s))) throw new Error(`--seed must be whole numbers, e.g. 1 or 1,2`);
if (args.mode && !GAME_MODES.includes(args.mode as GameMode)) throw new Error(`--mode must be one of ${GAME_MODES.join(", ")}`);
const modes = args.mode ? [args.mode as GameMode] : GAME_MODES;
// A cache holds both modes, so a later run of either can reuse it.
const loadModes = args.cache ? GAME_MODES : modes;
if (args.puzzles !== "generated" && args.puzzles !== "locked") throw new Error(`--puzzles must be generated or locked`);
const mix = args.mix ? parseMix(args.mix) : DEFAULT_MIX;

const numbers = (text: string, count: number, flag: string) => {
  const list = text.split(",").map(Number);
  if (list.length !== count || list.some((n) => !Number.isFinite(n) || n < 0)) throw new Error(`${flag} needs ${count} numbers ≥ 0`);
  return list;
};
const tiersOf = (list: number[]) => Object.fromEntries(TIERS.map((t, i) => [t, list[i]])) as Record<Tier, number>;
const gearScore = args.gs ? tiersOf(numbers(args.gs, 5, "--gs")) : GAME_CONFIG.gearScore;
const sharesFor = (mode: GameMode): TierShares => {
  const text = args[`${mode}-shares`];
  if (!text) return modeConfig(mode).tierShares;
  const list = numbers(text, 5, `--${mode}-shares`);
  if (Math.abs(list.reduce((a, b) => a + b, 0) - 100) > 1e-9) throw new Error(`--${mode}-shares must add up to 100`);
  return tiersOf(list);
};
const rulesFor = (mode: GameMode): SimRules => {
  const requirement = args[`${mode}-requirement`];
  return { ...defaultRules(mode, addDays(from, days - 1)), gearScore, ...(requirement ? { requirement: Number(requirement) } : {}) };
};

/** Every candidate of the generator's dry run, frozen with today's blended popularity (the lock's input, D13). */
async function generatedPuzzles(): Promise<SourcePuzzle[]> {
  const { plans } = await generateUpcoming({ from, days, modes: loadModes, dryRun: true });
  const rows = await getDb().select({ id: gamePopularity.gameId, blended: gamePopularity.blended }).from(gamePopularity);
  const popularity = new Map(rows.map((r) => [r.id, r.blended]));
  return plans.flatMap((plan) =>
    plan.candidates.map((c, i) => ({
      label: `${plan.date} #${i + 1}`,
      date: plan.date,
      mode: plan.mode,
      rank: i + 1,
      // A game without a popularity row counts as 0, as in `lockRoom`.
      rooms: c.rooms.map((room) => ({ popularity: room.validGameIds.map((id) => popularity.get(id) ?? 0) })),
    })),
  );
}

/** The locked puzzles of those days, with their stored popularity and cutoffs. */
async function lockedPuzzles(): Promise<SourcePuzzle[]> {
  const puzzles: SourcePuzzle[] = [];
  for (let i = 0; i < days; i++) {
    const date = addDays(from, i);
    for (const p of await listPuzzles(date)) {
      if (p.status !== "locked" || !loadModes.includes(p.mode)) continue;
      puzzles.push({
        label: `${date} puzzle ${p.id}`,
        date,
        mode: p.mode,
        rank: 1,
        rooms: p.rooms.map((r) => ({ popularity: r.popularity ?? [], cutoffs: r.cutoffs! })),
      });
    }
  }
  return puzzles;
}

interface CacheFile {
  made: string;
  key: string;
  puzzles: SourcePuzzle[];
}

/** Loads the puzzles, or reuses `--cache` when it was made today for the same days and source (it holds both modes). */
async function loadPuzzles(): Promise<{ puzzles: SourcePuzzle[]; cached: boolean }> {
  const key = `${args.puzzles}|${from}|${days}`;
  if (args.cache && existsSync(args.cache)) {
    const cache = JSON.parse(readFileSync(args.cache, "utf8")) as CacheFile;
    if (cache.made === today && cache.key === key) return { puzzles: cache.puzzles, cached: true };
  }
  const puzzles = args.puzzles === "locked" ? await lockedPuzzles() : await generatedPuzzles();
  if (args.cache) writeFileSync(args.cache, JSON.stringify({ made: today, key, puzzles } satisfies CacheFile));
  return { puzzles, cached: false };
}

async function main() {
  const started = Date.now();
  const loaded = await loadPuzzles();
  if (args.puzzles === "locked" && (args["normal-shares"] || args["hardcore-shares"])) {
    console.warn("Note: locked puzzles keep their stored cutoffs; --*-shares is ignored.");
  }
  const sources = loaded.puzzles.filter((p) => modes.includes(p.mode) && (!args["top-only"] || p.rank === 1));
  const puzzles: SimPuzzle[] = sources.map((p) => toSimPuzzle(p, sharesFor(p.mode)));
  const loadedAt = Date.now();
  console.log(
    `${puzzles.length} ${args.puzzles} puzzles (${from} … ${addDays(from, days - 1)}${args["top-only"] ? ", top candidate only" : ""}) ` +
      `${loaded.cached ? `from ${args.cache}` : "loaded"} in ${((loadedAt - started) / 1000).toFixed(1)} s. Nothing is written to the database.`,
  );
  console.log(`Players: ${PLAYER_MODELS.map((m) => `${m.id} ${mix[m.id] ?? 0}`).join(", ")} (shares of "the players").`);
  for (const m of PLAYER_MODELS) console.log(`  ${m.id.padEnd(8)} ${m.description}`);
  for (const mode of modes) {
    const s = sharesFor(mode);
    console.log(`${mode}: tier shares ${TIERS.map((t) => s[t]).join("/")}, GS ${TIERS.map((t) => gearScore[t]).join("/")}`);
  }

  const reports: ModeReport[] = [];
  for (const seed of seeds) {
    for (const mode of modes) {
      const rules = rulesFor(mode);
      const simulated = simulate({ puzzles, models: PLAYER_MODELS, runs, seed, rules });
      const report = buildModeReport({ runs: simulated, puzzles, models: PLAYER_MODELS, mix, rules, seed });
      reports.push(report);
      console.log(`\n${formatModeReport(report)}`);
    }
  }
  if (seeds.length > 1) console.log(`\n${formatSeedComparison(reports)}`);
  console.log(`\nSimulated in ${((Date.now() - loadedAt) / 1000).toFixed(1)} s.`);
  if (args.json) {
    writeFileSync(args.json, JSON.stringify({ from, days, puzzles: args.puzzles, topOnly: args["top-only"], mix, reports }, null, 2));
    console.log(`Report written to ${args.json}`);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
