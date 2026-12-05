import { GAME_CONFIG } from "@/config/game";
import { badRequest, isPositiveInt, isUuid, jsonBody, playerResponse, tooManyRequests } from "@/lib/api/http";
import { hitDbLimit } from "@/lib/rate-limit/db";
import { submitAnswer } from "@/lib/runs/service";

// POST /api/answer { runId, playerId, room, gameId, attempt, elapsedMs? }
//   → { valid: true, tier, gs, itemName, gameName, run } or { valid: false, retryAllowed, timedOut, run }.
export async function POST(request: Request) {
  const body = await jsonBody(request);
  if (!body) return badRequest("Expected a JSON object");
  const { runId, playerId, room, gameId, attempt, elapsedMs } = body;
  if (!isUuid(runId)) return badRequest("runId must be a UUID");
  if (!isUuid(playerId)) return badRequest("playerId must be a UUID");
  if (!isPositiveInt(room) || room > GAME_CONFIG.rooms) return badRequest(`room must be 1–${GAME_CONFIG.rooms}`);
  if (!isPositiveInt(gameId)) return badRequest("gameId must be a positive integer");
  if (!isPositiveInt(attempt)) return badRequest("attempt must be a positive integer");
  if (elapsedMs !== undefined && elapsedMs !== null && !(Number.isSafeInteger(elapsedMs) && (elapsedMs as number) >= 0)) {
    return badRequest("elapsedMs must be a non-negative integer");
  }
  if (!(await hitDbLimit(`answers:${playerId}`, GAME_CONFIG.rateLimits.answers))) return tooManyRequests();
  return playerResponse(() =>
    submitAnswer({ runId, playerId, room, gameId, attempt, elapsedMs: (elapsedMs as number | undefined) ?? null }),
  );
}
