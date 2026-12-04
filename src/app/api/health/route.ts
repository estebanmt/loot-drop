import { sql } from "drizzle-orm";

import { DB_SCHEMA, MIGRATIONS_TABLE } from "@/db/constants";
import { DatabaseNotConfiguredError, getDb } from "@/db";
import { buildHealth, type DatabaseProbe } from "@/lib/health";

const journal = sql.raw(`"${DB_SCHEMA}"."${MIGRATIONS_TABLE}"`);

async function probeDatabase(): Promise<DatabaseProbe> {
  try {
    const db = getDb();
    const [{ exists }] = await db.execute<{ exists: boolean }>(
      sql`select to_regclass(${`${DB_SCHEMA}.${MIGRATIONS_TABLE}`}) is not null as exists`,
    );
    if (!exists) return { ok: true, migrations: null };
    const [{ count }] = await db.execute<{ count: number }>(
      sql`select count(*)::int as count from ${journal}`,
    );
    return { ok: true, migrations: count };
  } catch (error) {
    if (error instanceof DatabaseNotConfiguredError) return { ok: false, reason: "not_configured" };
    console.error("Health check: database unreachable", error);
    return { ok: false, reason: "unreachable" };
  }
}

// GET /api/health — is the database reachable, and how many Loot Drop migrations are applied.
export async function GET() {
  const { status, body } = buildHealth(await probeDatabase());
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}
