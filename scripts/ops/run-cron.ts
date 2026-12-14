import "../load-env";

/**
 * Runs the nightly job by hand (PLAN.md step 27, README → Operations): `GET /api/cron/daily` with
 * `Authorization: Bearer $CRON_SECRET` from `.env`, which must match the deployment's. Prints the job's summary
 * (which holds no secret); the secret itself is never printed. It writes what the nightly job writes.
 *
 *   npm run cron:run                                  # production (https://loot-drop-wheat.vercel.app)
 *   npm run cron:run -- http://localhost:3000         # your dev server
 */
const PRODUCTION = "https://loot-drop-wheat.vercel.app";

async function main() {
  const base = (process.argv[2] || PRODUCTION).replace(/\/$/, "");
  const url = new URL("/api/cron/daily", base);
  if (url.protocol !== "https:" && url.hostname !== "localhost") throw new Error("Use https:// (the secret travels in a header)");
  const secret = process.env.CRON_SECRET ?? "";
  if (secret.length < 16) throw new Error("CRON_SECRET is missing from .env or shorter than 16 characters (npm run env:secret -- CRON_SECRET)");

  console.log(`GET ${url} (up to 5 minutes)…`);
  const started = Date.now();
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${secret}` },
    signal: AbortSignal.timeout(320_000),
  });
  const text = await res.text();
  let body: unknown = text;
  try {
    body = JSON.parse(text);
  } catch {
    // Not JSON (an HTML error page): print it as it came, cut short.
    body = text.slice(0, 500);
  }
  console.log(`HTTP ${res.status} in ${((Date.now() - started) / 1000).toFixed(1)} s`);
  console.log(typeof body === "string" ? body : JSON.stringify(body, null, 2));
  if (res.status === 401) console.error("401: the CRON_SECRET in .env doesn't match the deployment's (Vercel → Settings → Environment Variables).");
  if (res.status === 503) console.error("503: the deployment has no CRON_SECRET of 16+ characters (set it in Vercel, then redeploy).");
  if (!res.ok) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
