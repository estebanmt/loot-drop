import { lt, sql } from "drizzle-orm";

import { getDb } from "@/db";
import { rateLimits } from "@/db/schema";

/**
 * Counts a request for `key` in the current fixed window of `loot_drop.rate_limits` and says whether it is
 * within `limit`. One upsert per request; old windows are deleted by the nightly job (step 24).
 */
export async function hitDbLimit(key: string, { limit, windowSeconds }: { limit: number; windowSeconds: number }) {
  const windowMs = windowSeconds * 1000;
  const windowStart = new Date(Date.now() - (Date.now() % windowMs));
  const [row] = await getDb()
    .insert(rateLimits)
    .values({ key, windowStart, count: 1 })
    .onConflictDoUpdate({ target: [rateLimits.key, rateLimits.windowStart], set: { count: sql`${rateLimits.count} + 1` } })
    .returning({ count: rateLimits.count });
  return row.count <= limit;
}

/** Deletes windows that started more than `hours` ago (the nightly job, step 24); returns how many rows went. */
export async function deleteOldRateLimits(hours: number, now: Date = new Date()): Promise<number> {
  const cutoff = new Date(now.getTime() - hours * 3_600_000);
  const deleted = await getDb().delete(rateLimits).where(lt(rateLimits.windowStart, cutoff)).returning({ key: rateLimits.key });
  return deleted.length;
}
