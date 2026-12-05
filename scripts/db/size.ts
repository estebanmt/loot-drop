import "../load-env";

import postgres from "postgres";

import { GAME_CONFIG } from "../../src/config/game";
import { DB_SCHEMA } from "../../src/db/constants";
import {
  DATABASE_SIZE_SQL,
  formatMb,
  MB,
  NEON_LIMIT_MB,
  TABLE_SIZES_SQL,
  toTableSizes,
} from "../../src/lib/catalogue/size";

/**
 * Read-only storage report (PLAN.md step 4): every `loot_drop` table with its rows and size, the schema
 * total against the sync's size guard, and the whole database (game-grid included) against Neon's 1 GB.
 *
 *   npm run db:size
 */
async function main() {
  const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL (or DATABASE_URL_UNPOOLED) is not set");

  const sql = postgres(url, { prepare: false, max: 1, onnotice: () => {} });
  try {
    const tables = toTableSizes(await sql.unsafe(TABLE_SIZES_SQL));
    const [{ bytes: databaseBytes }] = await sql.unsafe(DATABASE_SIZE_SQL);
    const schemaBytes = tables.reduce((sum, t) => sum + t.bytes, 0);

    const width = Math.max(...tables.map((t) => t.name.length), 5);
    console.log(`${"table".padEnd(width)}  ${"rows".padStart(10)}  ${"size".padStart(10)}`);
    for (const t of tables) {
      console.log(`${t.name.padEnd(width)}  ${t.rows.toLocaleString("en-US").padStart(10)}  ${formatMb(t.bytes).padStart(10)}`);
    }

    const percent = (bytes: number, limitMb: number) => `${((100 * bytes) / (limitMb * MB)).toFixed(0)}%`;
    const maxMb = GAME_CONFIG.catalogue.maxSchemaMb;
    console.log("");
    console.log(`${DB_SCHEMA} schema: ${formatMb(schemaBytes)} (${percent(schemaBytes, maxMb)} of the ${maxMb} MB size guard)`);
    console.log(
      `whole database:   ${formatMb(Number(databaseBytes))} of ${NEON_LIMIT_MB} MB (${percent(Number(databaseBytes), NEON_LIMIT_MB)}; ` +
        `game-grid and everything else: ${formatMb(Number(databaseBytes) - schemaBytes)})`,
    );
  } finally {
    await sql.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
