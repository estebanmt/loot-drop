/**
 * What to write so the stored rows match the desired ones. Rows are matched by `key`; `same` decides
 * whether a matched row needs rewriting. Unchanged rows are never written, which keeps weekly syncs from
 * bloating the tables (game-grid's delete-and-reinsert doubles table size on disk).
 */
export interface RowDiff<T> {
  insert: T[];
  update: T[];
  remove: T[];
}

export function diffRows<T>(
  existing: Iterable<T>,
  desired: Iterable<T>,
  key: (row: T) => string,
  same: (a: T, b: T) => boolean,
): RowDiff<T> {
  const current = new Map<string, T>();
  for (const row of existing) current.set(key(row), row);

  const result: RowDiff<T> = { insert: [], update: [], remove: [] };
  const wanted = new Set<string>();
  for (const row of desired) {
    const k = key(row);
    if (wanted.has(k)) continue; // first occurrence wins
    wanted.add(k);
    const old = current.get(k);
    if (old === undefined) result.insert.push(row);
    else if (!same(old, row)) result.update.push(row);
  }
  for (const [k, row] of current) if (!wanted.has(k)) result.remove.push(row);
  return result;
}

/** Shallow equality over the given fields; dates compare by time, numbers with a float tolerance. */
export function sameFields<T>(fields: readonly (keyof T)[]) {
  return (a: T, b: T) =>
    fields.every((f) => {
      const x = a[f] as unknown;
      const y = b[f] as unknown;
      if (x instanceof Date || y instanceof Date) {
        return (x as Date | null)?.getTime?.() === (y as Date | null)?.getTime?.();
      }
      if (typeof x === "number" && typeof y === "number") {
        return x === y || Math.abs(x - y) <= 1e-6 * Math.max(Math.abs(x), Math.abs(y));
      }
      return x === y;
    });
}
