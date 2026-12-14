import type { NextRequest } from "next/server";

import { apiRoute, badRequest, playerJson, tooManyRequests } from "@/lib/api/http";
import { failed, parseRunQuery } from "@/lib/api/validate";
import { clientIp } from "@/lib/rate-limit/client-key";
import { readLimiter } from "@/lib/rate-limit/limiters";
import { getRun } from "@/lib/runs/service";

// GET /api/runs/:runId?playerId= → the run's current state (rooms past their deadline become empty).
export const GET = apiRoute("GET /api/runs/:runId", async (request: NextRequest, ctx: RouteContext<"/api/runs/[runId]">) => {
  const query = parseRunQuery((await ctx.params).runId, request.nextUrl.searchParams.get("playerId"));
  if (failed(query)) return badRequest(query.error);
  if (!readLimiter.hit(clientIp(request.headers))) return tooManyRequests();
  return playerJson(await getRun(query.runId, query.playerId));
});
