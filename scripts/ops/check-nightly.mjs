// Did the nightly job lock the next puzzle day? (PLAN.md step 27, `.github/workflows/nightly-check.yml`.)
// Reads the public, read-only `/api/health` and exits 1 (so GitHub emails the repository owner) when a mode isn't locked.
//
//   node scripts/ops/check-nightly.mjs [https://loot-drop-wheat.vercel.app]
//
// From 23:00 UTC (after the job's 22:00–22:59 window) tomorrow must be locked in every mode. Earlier in the day,
// including a scheduled run GitHub delayed past midnight, today must be.

const base = (process.argv[2] || process.env.SITE_URL || "https://loot-drop-wheat.vercel.app").replace(/\/$/, "");
const now = new Date();

async function health() {
  let last;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(`${base}/api/health`, { headers: { "cache-control": "no-cache" } });
      const body = await res.json();
      if (res.ok) return body;
      last = new Error(`HTTP ${res.status}: ${JSON.stringify(body)}`);
    } catch (error) {
      last = error;
    }
    await new Promise((r) => setTimeout(r, 10_000 * attempt));
  }
  throw last;
}

function check(body) {
  const day = now.getUTCHours() >= 23 ? "tomorrow" : "today";
  const target = body.puzzles?.[day];
  console.log(`${now.toISOString()} ${base}/api/health → ${JSON.stringify(body)}`);
  if (!target) return "::error::/api/health has no puzzle locks (an older deployment?)";
  const missing = Object.entries(target.locked)
    .filter(([, locked]) => !locked)
    .map(([mode]) => mode);
  if (missing.length > 0) {
    return (
      `::error::${target.date} (${day}) has no locked puzzle for: ${missing.join(", ")}. ` +
      `Check Vercel → Logs for /api/cron/daily, then run the job by hand (README → Operations).`
    );
  }
  console.log(`OK: ${target.date} (${day}) is locked in every mode.`);
  return null;
}

// process.exitCode, not process.exit(): exiting with fetch's handles open trips an assertion in Node on Windows.
const problem = check(await health());
if (problem) {
  console.error(problem);
  process.exitCode = 1;
}
