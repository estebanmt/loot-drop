import "../load-env";

import postgres from "postgres";

import { GAME_CONFIG } from "../../src/config/game";
import { addDays, puzzleDateAt } from "../../src/lib/puzzles/day";

/**
 * Read-only operations report (PLAN.md step 27, README → Operations), in a read-only session:
 *
 * - puzzles from today to 7 days ahead (or from launch, if later): the chosen puzzle's status and source, the
 *   candidates, and which days still need approving;
 * - runs and valid answers of the last 7 days, and how many runs sit before `launchDate` (they never count);
 * - the catalogue: games, the newest releases, the last syncs.
 *
 *   npm run ops:status
 */
async function main() {
  const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL (or DATABASE_URL_UNPOOLED) is not set");
  const sql = postgres(url, { prepare: false, max: 1, onnotice: () => {} });
  const today = puzzleDateAt(new Date());
  const launch = GAME_CONFIG.day.launchDate;
  const from = [today, launch].sort()[1];
  const until = addDays(from, GAME_CONFIG.admin.daysAhead - 1);
  try {
    await sql`set session characteristics as transaction read only`;

    console.log(`Today ${today} · launch (puzzle #1) ${launch}\n`);
    console.log(`── Puzzles ${from} to ${until} ──`);
    const days = await sql<{ date: string; mode: string; chosen: string | null; source: string | null; candidates: number }[]>`
      select d::date::text as date, m.mode,
             max(case when p.status in ('approved', 'locked') then p.status::text end) as chosen,
             max(case when p.status in ('approved', 'locked') then p.source end) as source,
             count(*) filter (where p.status = 'candidate')::int as candidates
      from generate_series(${from}::date, ${until}::date, interval '1 day') d
      cross join (values ('normal'), ('hardcore')) as m(mode)
      left join loot_drop.puzzles p on p.date = d::date and p.mode::text = m.mode
      group by d, m.mode order by d, m.mode desc`;
    console.table(days);
    const unreviewed = days.filter((d) => !d.chosen || d.source === "sample" || d.source === "auto");
    if (unreviewed.length === 0) console.log("Every day has a puzzle you approved.\n");
    else {
      console.log("Still to approve in /admin (no chosen puzzle, a seed sample or an auto-approval):");
      for (const d of unreviewed) console.log(`  ${d.date} ${d.mode}: ${d.chosen ? `${d.chosen} (${d.source})` : `${d.candidates} candidates`}`);
      console.log("");
    }

    console.log("── Runs, last 7 days ──");
    console.table(await sql`
      select r.date::text, r.mode::text, count(*)::int as runs, count(r.finished_at)::int as finished,
             (count(*) filter (where r.boss_won))::int as wins,
             (select count(*)::int from loot_drop.guesses g join loot_drop.runs r2 on r2.id = g.run_id
               where r2.date = r.date and r2.mode = r.mode and g.valid) as valid_answers
      from loot_drop.runs r
      where r.date between ${addDays(today, -6)}::date and ${addDays(today, 7)}::date
      group by r.date, r.mode order by r.date desc, r.mode desc`);
    const [pre] = await sql`
      select count(*)::int as runs, count(distinct date)::int as days
      from loot_drop.runs where date < ${launch}::date and date <> '2000-01-01'`;
    console.log(`Before launch (never counted, D18/D68): ${pre.runs} runs on ${pre.days} days, plus the browser tests' 2000-01-01.`);
    const [pending] = await sql`
      select count(*)::int as n from loot_drop.answer_reports ar join loot_drop.puzzles p on p.id = ar.puzzle_id
      where ar.status = 'pending' and p.date >= ${launch}::date`;
    console.log(`Pending answer reports from launch on: ${pending.n} (/admin/reports)\n`);

    console.log("── Catalogue ──");
    const [cat] = await sql`
      select count(*)::int as games, count(*) filter (where tier = 'complete')::int as complete,
             count(*) filter (where tier = 'light')::int as light, max(first_release_date)::text as newest_release
      from loot_drop.games`;
    console.log(`${cat.games} games (complete ${cat.complete}, light ${cat.light}); newest release ${cat.newest_release}`);
    console.table(await sql`
      select name, first_release_date::text as released, total_rating_count as ratings
      from loot_drop.games order by first_release_date desc, total_rating_count desc limit 8`);
    console.table(await sql`
      select id, status::text, kind, started_at, finished_at, error
      from loot_drop.catalogue_sync_runs order by id desc limit 3`);
  } finally {
    await sql.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
