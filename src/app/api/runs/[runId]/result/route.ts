import type { NextRequest } from "next/server";

import { apiRoute, badRequest, playerJson, tooManyRequests } from "@/lib/api/http";
import { failed, parseRunQuery } from "@/lib/api/validate";
import { clientIp } from "@/lib/rate-limit/client-key";
import { readLimiter } from "@/lib/rate-limit/limiters";
import { getRunResult } from "@/lib/runs/service";

// GET /api/runs/:runId/result?playerId= → the finished run's result: each room's guesses and its reveal (spec §8).
// An unfinished run answers 409 run_not_finished: the reveal names valid answers.
export const GET = apiRoute("GET /api/runs/:runId/result", async (request: NextRequest, ctx: RouteContext<"/api/runs/[runId]/result">) => {
  const query = parseRunQuery((await ctx.params).runId, request.nextUrl.searchParams.get("playerId"));
  if (failed(query)) return badRequest(query.error);
  if (!readLimiter.hit(clientIp(request.headers))) return tooManyRequests();
  return playerJson(await getRunResult(query.runId, query.playerId));
});
