import { badRequest, errorResponse, isMode, isUuid, jsonBody, playerResponse } from "@/lib/api/http";
import { resolvePuzzleDate } from "@/lib/dev/date-override";
import { devToolsEnabled } from "@/lib/dev/guard";
import { resetRun } from "@/lib/runs/service";

// POST /api/dev/reset-run { playerId, mode, date? } → deletes the player's run of the day (dev only, spec §11).
export async function POST(request: Request) {
  if (!devToolsEnabled()) return errorResponse(404, "not_found", "Not found");
  const body = await jsonBody(request);
  if (!body) return badRequest("Expected a JSON object");
  const { playerId, mode, date } = body;
  if (!isUuid(playerId)) return badRequest("playerId must be a UUID");
  if (!isMode(mode)) return badRequest("mode must be normal or hardcore");
  if (date !== undefined && typeof date !== "string") return badRequest("date must be YYYY-MM-DD");
  return playerResponse(async () => ({ deleted: await resetRun(playerId, mode, resolvePuzzleDate(date)) }));
}
