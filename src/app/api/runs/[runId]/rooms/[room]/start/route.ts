import { GAME_CONFIG } from "@/config/game";
import { badRequest, isUuid, jsonBody, playerResponse, tooManyRequests } from "@/lib/api/http";
import { hitDbLimit } from "@/lib/rate-limit/db";
import { startRoom } from "@/lib/runs/service";

// POST /api/runs/:runId/rooms/:room/start { playerId } → records the server start of the room's input (D14); idempotent.
export async function POST(request: Request, ctx: RouteContext<"/api/runs/[runId]/rooms/[room]/start">) {
  const { runId, room } = await ctx.params;
  const body = await jsonBody(request);
  const playerId = body?.playerId;
  const roomNumber = Number(room);
  if (!isUuid(runId)) return badRequest("runId must be a UUID");
  if (!isUuid(playerId)) return badRequest("playerId must be a UUID");
  if (!Number.isInteger(roomNumber) || roomNumber < 1 || roomNumber > GAME_CONFIG.rooms) {
    return badRequest(`room must be 1–${GAME_CONFIG.rooms}`);
  }
  if (!(await hitDbLimit(`rooms:${playerId}`, GAME_CONFIG.rateLimits.rooms))) return tooManyRequests();
  return playerResponse(() => startRoom(runId, playerId, roomNumber));
}
