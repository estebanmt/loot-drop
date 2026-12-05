import { GAME_CONFIG } from "@/config/game";
import { badRequest, isMode, isUuid, jsonBody, playerResponse, tooManyRequests } from "@/lib/api/http";
import { resolvePuzzleDate } from "@/lib/dev/date-override";
import { clientIp } from "@/lib/rate-limit/client-key";
import { hitDbLimit } from "@/lib/rate-limit/db";
import { createOrResumeRun } from "@/lib/runs/service";

// POST /api/runs { mode, playerId, date? (dev only) } → today's run for this player and mode, created or resumed.
export async function POST(request: Request) {
  const body = await jsonBody(request);
  if (!body) return badRequest("Expected a JSON object");
  const { mode, playerId, date } = body;
  if (!isMode(mode)) return badRequest("mode must be normal or hardcore");
  if (!isUuid(playerId)) return badRequest("playerId must be a UUID");
  if (date !== undefined && typeof date !== "string") return badRequest("date must be YYYY-MM-DD");
  if (!(await hitDbLimit(`runs:${clientIp(request.headers)}`, GAME_CONFIG.rateLimits.runs))) return tooManyRequests();
  return playerResponse(async () => createOrResumeRun({ playerId, mode, date: resolvePuzzleDate(date) }));
}
