import { sql } from "drizzle-orm";

import { DB_SCHEMA, MIGRATIONS_TABLE } from "@/db/constants";
import { DatabaseNotConfiguredError, getDb } from "@/db";
import { qualified } from "@/db/schema";
import { apiRoute, tooManyRequests } from "@/lib/api/http";
import { buildHealth, dayLocks, type DatabaseProbe } from "@/lib/health";
import { addDays, puzzleDateAt } from "@/lib/puzzles/day";
import { clientIp } from "@/lib/rate-limit/client-key";
import { healthLimiter } from "@/lib/rate-limit/limiters";

const journal = sql.raw(`"${DB_SCHEMA}"."${MIGRATIONS_TABLE}"`);

async function probeDatabase(): Promise<DatabaseProbe> {
  const today = puzzleDateAt(new Date());
  const tomorrow = addDays(today, 1);
  try {
    const db = getDb();
    const [{ exists }] = await db.execute<{ exists: boolean }>(
      sql`select to_regclass(${`${DB_SCHEMA}.${MIGRATIONS_TABLE}`}) is not null as exists`,
    );
    if (!exists) return { ok: true, migrations: null, today: dayLocks(today, []), tomorrow: dayLocks(tomorrow, []) };
    const [[{ count }], locked] = await Promise.all([
      db.execute<{ count: number }>(sql`select count(*)::int as count from ${journal}`),
      // Read-only: which modes are locked today and tomorrow (the nightly check, step 27). Never locks anything.
      db.execute<{ date: string; mode: string }>(
        sql`select date::text as date, mode::text as mode from ${qualified("puzzles")}
            where status = 'locked' and date in (${today}::date, ${tomorrow}::date)`,
      ),
    ]);
    return { ok: true, migrations: count, today: dayLocks(today, locked), tomorrow: dayLocks(tomorrow, locked) };
  } catch (error) {
    if (error instanceof DatabaseNotConfiguredError) return { ok: false, reason: "not_configured" };
    console.error("Health check: database unreachable", error);
    return { ok: false, reason: "unreachable" };
  }
}

// GET /api/health — is the database reachable, how many Loot Drop migrations are applied, and which modes are
// locked today and tomorrow (`.github/workflows/nightly-check.yml` reads that after the nightly job).
export const GET = apiRoute("GET /api/health", async (request: Request) => {
  if (!healthLimiter.hit(clientIp(request.headers))) return tooManyRequests();
  const { status, body } = buildHealth(await probeDatabase());
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
});
