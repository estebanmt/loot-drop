import "../load-env";

import { parseArgs } from "node:util";

import { GAME_CONFIG, GAME_MODES, type GameMode } from "../../src/config/game";
import { addDays, isIsoDate, puzzleDateAt, puzzleNumber } from "../../src/lib/puzzles/day";
import { generateUpcoming } from "../../src/lib/puzzles/generate-upcoming";

// Candidate puzzles for upcoming days, both modes (PLAN.md step 22, spec §6.4).
//
//   npm run puzzles:generate -- --days 7 --dry-run   # print the candidates, write nothing
//   npm run puzzles:generate -- --days 7             # replace the generator's candidates of those days
//   npm run puzzles:generate -- --from 2026-12-20 --days 3 --mode hardcore
//
// Starts tomorrow by default (never before today). Approved and locked puzzles, and anything with runs, are
// never touched: a day that has one still gets candidates, and its chosen puzzle counts for the cooldown.

const { values: args } = parseArgs({
  options: {
    from: { type: "string" },
    days: { type: "string", default: String(GAME_CONFIG.generator.daysAhead) },
    mode: { type: "string" },
    "dry-run": { type: "boolean", default: false },
  },
});
const from = args.from ?? addDays(puzzleDateAt(new Date()), 1);
if (!isIsoDate(from)) throw new Error(`--from must be YYYY-MM-DD, got ${from}`);
const days = Number(args.days);
if (args.mode && !GAME_MODES.includes(args.mode as GameMode)) throw new Error(`--mode must be one of ${GAME_MODES.join(", ")}`);
const modes = args.mode ? [args.mode as GameMode] : GAME_MODES;
const dryRun = args["dry-run"];

const pct = (v: number) => `${Math.round(v * 100)}%`;

async function main() {
  const started = Date.now();
  const { dates, plans, generation } = await generateUpcoming({ from, days, modes, dryRun });
  console.log(
    `${dryRun ? "Dry run: nothing written. " : ""}Candidates for ${dates[0]} … ${dates[dates.length - 1]} ` +
      `(${modes.join(", ")}), in ${((Date.now() - started) / 1000).toFixed(1)} s`,
  );

  for (const plan of plans) {
    const stats = generation.get(`${plan.date}:${plan.mode}`)!;
    console.log(`\n══ ${plan.date} · #${puzzleNumber(plan.date)} · ${plan.mode} ══`);
    console.log(
      `   ${stats.available} of ${stats.total} categories free of the cooldown (against ${plan.neighbours.length} nearby days)` +
        (stats.failedAttempts ? ` · ${stats.failedAttempts} attempts ran out of categories` : ""),
    );
    if (plan.chosen) {
      console.log(`   Chosen: puzzle ${plan.chosen.id} (${plan.chosen.status}, ${plan.chosen.source}), left as it is`);
    }
    if (!plan.candidates.length) {
      console.log("   ✖ No candidate found: the stored candidates stay");
      process.exitCode = 1;
      continue;
    }
    const action = dryRun ? "would replace" : "replaced";
    if (plan.replaceIds.length) console.log(`   ${action} ${plan.replaceIds.length} stored candidates (${plan.replaceIds.join(", ")})`);

    plan.candidates.forEach((c, rank) => {
      const b = c.breakdown;
      console.log(
        `\n   Candidate ${rank + 1} · score ${b.score.toFixed(1)} ` +
          `(familiarity ${pct(b.familiarity)}, coverage ${pct(b.coverage)}, variety ${pct(b.variety)}, pool fit ${pct(b.poolFit)}) · attempt ${c.attempt}`,
      );
      for (const r of c.rooms) {
        console.log(
          `     ${r.room}. ${r.nameEsCl} | ${r.nameEn}\n` +
            `        ${r.categoryKey} · ${r.totalGames} games, ${r.eligibleGames} well-known, ${r.topQuartileGames} top quartile · ` +
            `ease ${r.ease.toFixed(1)} · ${c.topGames[r.room - 1].join(", ")}`,
        );
      }
    });
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => process.exit());
