import { GAME_CONFIG } from "@/config/game";
import { apiRoute, badRequest, playerJson, readJson, tooManyRequests } from "@/lib/api/http";
import { failed, parseRoomAction } from "@/lib/api/validate";
import { hitDbLimit } from "@/lib/rate-limit/db";
import { timeoutRoom } from "@/lib/runs/service";

// POST /api/runs/:runId/rooms/:room/timeout { playerId } → the timer ran out (or the player gave up): empty slot.
export const POST = apiRoute("POST /api/runs/:runId/rooms/:room/timeout", async (request: Request, ctx: RouteContext<"/api/runs/[runId]/rooms/[room]/timeout">) => {
  const read = await readJson(request);
  if ("response" in read) return read.response;
  const input = parseRoomAction(await ctx.params, read.body);
  if (failed(input)) return badRequest(input.error);
  if (!(await hitDbLimit(`rooms:${input.playerId}`, GAME_CONFIG.rateLimits.rooms))) return tooManyRequests(GAME_CONFIG.rateLimits.rooms.windowSeconds);
  return playerJson(await timeoutRoom(input.runId, input.playerId, input.room));
});
