import type { NextRequest } from "next/server";

import { badRequest, isUuid, playerResponse } from "@/lib/api/http";
import { getRun } from "@/lib/runs/service";

// GET /api/runs/:runId?playerId= → the run's current state (rooms past their deadline become empty).
export async function GET(request: NextRequest, ctx: RouteContext<"/api/runs/[runId]">) {
  const { runId } = await ctx.params;
  const playerId = request.nextUrl.searchParams.get("playerId");
  if (!isUuid(runId)) return badRequest("runId must be a UUID");
  if (!isUuid(playerId)) return badRequest("playerId must be a UUID");
  return playerResponse(() => getRun(runId, playerId));
}
