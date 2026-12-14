import type { NextRequest } from "next/server";

import { GAME_CONFIG } from "@/config/game";
import { apiRoute, badRequest, tooManyRequests } from "@/lib/api/http";
import { clientIp } from "@/lib/rate-limit/client-key";
import { searchLimiter } from "@/lib/rate-limit/limiters";
import { parseSearch, searchGames, shapeResults } from "@/lib/search/search";

// GET /api/search?q=zelda&mode=normal → { results: [{ id, name, badge?, year?, coverUrl? }] }, at most 8.
export const GET = apiRoute("GET /api/search", async (request: NextRequest) => {
  const params = request.nextUrl.searchParams;
  const parsed = parseSearch(params.get("q"), params.get("mode"));
  if (!parsed.ok) return badRequest(parsed.error);
  if (!searchLimiter.hit(clientIp(request.headers))) return tooManyRequests();
  const results =
    "empty" in parsed
      ? []
      : shapeResults(
          await searchGames(parsed.query, { exactOnly: parsed.exactOnly, limit: GAME_CONFIG.autocomplete.maxResults }),
          parsed.covers,
        );
  // The catalogue changes weekly; let the CDN absorb repeated keystrokes per (q, mode).
  return Response.json(
    { results },
    { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } },
  );
});
