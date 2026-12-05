import { DB_SCHEMA } from "@/db/constants";

/**
 * Storage accounting for the `loot_drop` schema: the query behind `npm run db:size` and `/dev/catalogue`,
 * and the sync's size guard, which refuses to write when the projected schema size would pass
 * `GAME_CONFIG.catalogue.maxSchemaMb` (Neon's free plan has 1 GB for the whole database, game-grid included).
 */

export const MB = 1024 * 1024;
/** Neon free plan storage limit for the whole project. */
export const NEON_LIMIT_MB = 1024;

export interface TableSize {
  name: string;
  /** Live rows (exact count). */
  rows: number;
  /** Heap, indexes, TOAST and their free-space and visibility maps (`pg_total_relation_size`). */
  bytes: number;
}

/**
 * Every Loot Drop table with its exact row count and total size, largest first. Row counts go through
 * `query_to_xml` so one statement counts every table. Column names are single words so the result reads the
 * same through postgres-js (camelCase transform) and Drizzle.
 */
export const TABLE_SIZES_SQL = `
  select c.relname as name,
    pg_total_relation_size(c.oid)::bigint as bytes,
    (xpath('/row/n/text()', query_to_xml(format('select count(*) as n from %I.%I', n.nspname, c.relname), false, true, '')))[1]::text::bigint as "rows"
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = '${DB_SCHEMA}' and c.relkind in ('r', 'p', 'm')
  order by 2 desc, 1`;

/** Size of the current database (every schema: game-grid's `public` and Loot Drop's own). */
export const DATABASE_SIZE_SQL = `select pg_database_size(current_database())::bigint as bytes`;

/** Postgres returns bigint as strings. */
export const toTableSizes = (rows: readonly { name: string; bytes: unknown; rows: unknown }[]): TableSize[] =>
  rows.map((r) => ({ name: r.name, bytes: Number(r.bytes), rows: Number(r.rows) }));

export const toMb = (bytes: number) => bytes / MB;
export const formatMb = (bytes: number) => `${toMb(bytes).toFixed(1)} MB`;

export interface SizeGuardOptions {
  /** Hard limit for the whole `loot_drop` schema. */
  maxSchemaMb: number;
  /** Tables with fewer rows use `fallbackRowBytes`: tiny tables are mostly fixed page overhead. */
  minRowsForEstimate: number;
  /** Bytes per written row (heap plus indexes) when a table can't be measured yet. */
  fallbackRowBytes: number;
}

export interface TableGrowth {
  table: string;
  /** Rows the sync would insert plus rows it would rewrite. */
  writtenRows: number;
  bytesPerRow: number;
  growthBytes: number;
}

export interface SizeGuardResult {
  ok: boolean;
  currentBytes: number;
  growthBytes: number;
  projectedBytes: number;
  limitBytes: number;
  tables: TableGrowth[];
}

/**
 * Projects the schema's size after a sync and decides whether it may write.
 *
 * Conservative on purpose: every inserted **and** updated row counts as new bytes (an update writes a new
 * row version and new index entries; vacuum makes the old space reusable but never returns it), and removed
 * rows free nothing. Bytes per row come from the table's current size when it has enough rows to measure,
 * otherwise from `fallbackRowBytes`.
 */
export function checkSizeGuard(
  current: readonly TableSize[],
  writes: Readonly<Record<string, { insert: number; update: number }>>,
  { maxSchemaMb, minRowsForEstimate, fallbackRowBytes }: SizeGuardOptions,
): SizeGuardResult {
  const byTable = new Map(current.map((t) => [t.name, t]));
  const currentBytes = current.reduce((sum, t) => sum + t.bytes, 0);
  const tables: TableGrowth[] = [];
  for (const [table, { insert, update }] of Object.entries(writes)) {
    const writtenRows = insert + update;
    if (writtenRows <= 0) continue;
    const measured = byTable.get(table);
    const bytesPerRow =
      measured && measured.rows >= minRowsForEstimate ? measured.bytes / measured.rows : fallbackRowBytes;
    tables.push({ table, writtenRows, bytesPerRow, growthBytes: writtenRows * bytesPerRow });
  }
  tables.sort((a, b) => b.growthBytes - a.growthBytes);
  const growthBytes = tables.reduce((sum, t) => sum + t.growthBytes, 0);
  const projectedBytes = currentBytes + growthBytes;
  const limitBytes = maxSchemaMb * MB;
  return { ok: projectedBytes <= limitBytes, currentBytes, growthBytes, projectedBytes, limitBytes, tables };
}
