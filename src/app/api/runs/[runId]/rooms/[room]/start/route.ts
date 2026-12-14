import { GAME_CONFIG } from "@/config/game";
import { apiRoute, badRequest, playerJson, readJson, tooManyRequests } from "@/lib/api/http";
import { failed, parseRoomAction } from "@/lib/api/validate";
import { hitDbLimit } from "@/lib/rate-limit/db";
import { startRoom } from "@/lib/runs/service";

// POST /api/runs/:runId/rooms/:room/start { playerId } → records the server start of the room's input (D14); idempotent.
export const POST = apiRoute("POST /api/runs/:runId/rooms/:room/start", async (request: Request, ctx: RouteContext<"/api/runs/[runId]/rooms/[room]/start">) => {
  const read = await readJson(request);
  if ("response" in read) return read.response;
  const input = parseRoomAction(await ctx.params, read.body);
  if (failed(input)) return badRequest(input.error);
  if (!(await hitDbLimit(`rooms:${input.playerId}`, GAME_CONFIG.rateLimits.rooms))) return tooManyRequests(GAME_CONFIG.rateLimits.rooms.windowSeconds);
  return playerJson(await startRoom(input.runId, input.playerId, input.room));
});
