import { sql } from "drizzle-orm";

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
