import type { NextRequest } from "next/server";

import { apiRoute, badRequest, playerJson, tooManyRequests } from "@/lib/api/http";
import { failed, parsePuzzleQuery } from "@/lib/api/validate";
import { resolvePuzzleDate } from "@/lib/dev/date-override";
import { clientIp } from "@/lib/rate-limit/client-key";
import { readLimiter } from "@/lib/rate-limit/limiters";
import { getPublicPuzzle } from "@/lib/runs/service";

// GET /api/puzzle?mode=normal[&date=YYYY-MM-DD, dev only] → number, timer, room numbers and slots. No answers.
export const GET = apiRoute("GET /api/puzzle", async (request: NextRequest) => {
  const params = request.nextUrl.searchParams;
  const query = parsePuzzleQuery(params.get("mode"));
  if (failed(query)) return badRequest(query.error);
  if (!readLimiter.hit(clientIp(request.headers))) return tooManyRequests();
  return playerJson(await getPublicPuzzle(resolvePuzzleDate(params.get("date")), query.mode));
});
