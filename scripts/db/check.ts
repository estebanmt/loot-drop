import "../load-env";

import postgres from "postgres";

import { DB_SCHEMA, MIGRATIONS_TABLE } from "../../src/db/constants";

/**
 * Read-only sanity check of Loot Drop's place in the shared database (D2):
 * the `loot_drop` schema and its migration journal exist, game-grid's journal is untouched,
 * and pg_trgm (installed in `public` by game-grid) is usable for fuzzy search.
 *
 *   npm run db:check
 */
async function main() {
  const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL (or DATABASE_URL_UNPOOLED) is not set");

  const sql = postgres(url, { prepare: false, max: 1, onnotice: () => {} });
  const failures: string[] = [];
  try {
    await sql.begin("read only", async (tx) => {
      const [{ schema }] = await tx`select to_regnamespace(${DB_SCHEMA}) is not null as schema`;
      console.log(`schema ${DB_SCHEMA}: ${schema ? "present" : "MISSING"}`);
      if (!schema) failures.push(`schema ${DB_SCHEMA} is missing (run npm run db:migrate)`);

      const journal = `${DB_SCHEMA}.${MIGRATIONS_TABLE}`;
      const [{ ours }] = await tx`select to_regclass(${journal}) is not null as ours`;
      if (ours) {
        const [{ n }] = await tx.unsafe(`select count(*)::int as n from ${journal}`);
        console.log(`Loot Drop migrations (${journal}): ${n}`);
      } else {
        failures.push(`${journal} is missing`);
      }

      const tables = await tx`
        select table_name from information_schema.tables
        where table_schema = ${DB_SCHEMA} and table_type = 'BASE TABLE' order by 1`;
      console.log(`tables in ${DB_SCHEMA}: ${tables.map((t) => t.table_name).join(", ") || "(none)"}`);

      const [{ gg }] = await tx`select to_regclass('drizzle.__drizzle_migrations') is not null as gg`;
      if (gg) {
        const [{ n }] = await tx`select count(*)::int as n from drizzle.__drizzle_migrations`;
        console.log(`game-grid migrations (drizzle.__drizzle_migrations, not ours): ${n}`);
      }

      const [{ sim }] = await tx`select similarity('zelda', 'zelda ii')::real as sim`;
      console.log(`pg_trgm similarity('zelda', 'zelda ii') = ${Number(sim).toFixed(2)}`);
    });
  } finally {
    await sql.end();
  }

  if (failures.length) {
    for (const f of failures) console.error(`✗ ${f}`);
    process.exitCode = 1;
  } else {
    console.log("✓ database check passed");
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
