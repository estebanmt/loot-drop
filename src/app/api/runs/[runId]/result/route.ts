import type { NextRequest } from "next/server";

import { badRequest, isUuid, playerResponse } from "@/lib/api/http";
import { getRunResult } from "@/lib/runs/service";

// GET /api/runs/:runId/result?playerId= → the finished run's result: each room's guesses and its reveal (spec §8).
// An unfinished run answers 409 run_not_finished: the reveal names valid answers.
export async function GET(request: NextRequest, ctx: RouteContext<"/api/runs/[runId]/result">) {
  const { runId } = await ctx.params;
  const playerId = request.nextUrl.searchParams.get("playerId");
  if (!isUuid(runId)) return badRequest("runId must be a UUID");
  if (!isUuid(playerId)) return badRequest("playerId must be a UUID");
  return playerResponse(() => getRunResult(runId, playerId));
}
