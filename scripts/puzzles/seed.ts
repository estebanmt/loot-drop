import "../load-env";

import { parseArgs } from "node:util";

import { GAME_MODES, type GameMode } from "../../src/config/game";
import { loadSnapshot } from "../../src/lib/categories/load";
import { buildCategories } from "../../src/lib/categories/templates";
import { isIsoDate, puzzleDateAt, puzzleNumber } from "../../src/lib/puzzles/day";
import { freezeRooms, seedDecision } from "../../src/lib/puzzles/freeze";
import { dateSeed, pickSampleRooms, SAMPLE_ROOMS } from "../../src/lib/puzzles/sample";
import {
  deletePuzzle,
  getChosenPuzzle,
  insertApprovedPuzzle,
  lockPuzzle,
  puzzleHasRuns,
} from "../../src/lib/puzzles/queries";

// A locked sample puzzle for one day in both modes, so the game can be played without the admin flow
// (spec §11, PLAN.md step 7).
//
//   npm run seed:sample                          # today (UTC, after the reset hour)
//   npm run seed:sample -- --date 2000-01-01     # the E2E date (D18)
//   npm run seed:sample -- --mode hardcore --force
//   npm run seed:sample -- --date 2026-12-08 --sampled   # skip the fixed example list: every room sampled for the date
//   npm run seed:sample -- --date 2026-12-16 --mode normal --rooms titleWord:dark,genre:indie   # these first, the rest sampled
//
// Replaces the day's chosen puzzle unless it has been played (then only with --force).

const { values: args } = parseArgs({
  options: {
    date: { type: "string" },
    mode: { type: "string" },
    force: { type: "boolean", default: false },
    sampled: { type: "boolean", default: false },
    /** Category keys to put in the puzzle first (comma-separated); the rest are sampled. */
    rooms: { type: "string" },
  },
});
const date = args.date ?? puzzleDateAt(new Date());
if (!isIsoDate(date)) throw new Error(`--date must be YYYY-MM-DD, got ${date}`);
if (args.mode && !GAME_MODES.includes(args.mode as GameMode)) throw new Error(`--mode must be one of ${GAME_MODES.join(", ")}`);
const modes = args.mode ? [args.mode as GameMode] : GAME_MODES;

async function main() {
  console.log(`Sample puzzle #${puzzleNumber(date)} for ${date} (games released by then)…`);
  const snapshot = await loadSnapshot(date);
  const { categories } = buildCategories(snapshot, date);

  for (const mode of modes) {
    const existing = await getChosenPuzzle(date, mode);
    const hasRuns = existing ? await puzzleHasRuns(existing.id) : false;
    const decision = seedDecision(existing && { hasRuns }, args.force);
    if (decision === "refuse") {
      console.error(`✖ ${mode}: puzzle ${existing!.id} on ${date} has been played; rerun with --force to replace it`);
      process.exitCode = 1;
      continue;
    }
    if (decision === "replace") await deletePuzzle(existing!.id, { withRuns: hasRuns });

    const wanted = args.rooms ? args.rooms.split(",").map((k) => k.trim()).filter(Boolean) : [];
    const missing = wanted.filter((k) => !categories[mode].some((c) => c.key === k));
    if (missing.length) console.warn(`⚠ ${mode}: not valid categories here, skipped: ${missing.join(", ")}`);
    const picks = pickSampleRooms(categories[mode], mode, dateSeed(date), [...wanted, ...(args.sampled ? [] : SAMPLE_ROOMS[mode])]);
    const rooms = freezeRooms(picks, snapshot.games);
    const id = await insertApprovedPuzzle({ date, mode, source: "sample", rooms });
    await lockPuzzle(id);

    const locked = (await getChosenPuzzle(date, mode))!;
    console.log(`\n✔ ${mode}: puzzle ${id} ${decision === "replace" ? "replaced and " : ""}locked`);
    for (const r of locked.rooms) {
      const c = r.cutoffs!;
      console.log(
        `  ${r.room}. ${r.nameEsCl} / ${r.nameEn}\n` +
          `     ${r.categoryKey} · ${r.totalGames} games, ${r.eligibleGames} floor-eligible · ease ${r.ease.toFixed(1)} · ` +
          `cutoffs ${[c.common, c.uncommon, c.rare, c.epic].map((v) => v.toFixed(3)).join(" / ")}`,
      );
    }
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => process.exit());
