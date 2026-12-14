import { GAME_CONFIG } from "@/config/game";
import { apiRoute, badRequest, playerJson, readJson, tooManyRequests } from "@/lib/api/http";
import { failed, parseAnswer } from "@/lib/api/validate";
import { hitDbLimit } from "@/lib/rate-limit/db";
import { submitAnswer } from "@/lib/runs/service";

// POST /api/answer { runId, playerId, room, gameId, attempt, elapsedMs? }
//   → { valid: true, tier, gs, itemName, gameName, run } or { valid: false, retryAllowed, timedOut, run }.
export const POST = apiRoute("POST /api/answer", async (request: Request) => {
  const read = await readJson(request);
  if ("response" in read) return read.response;
  const input = parseAnswer(read.body);
  if (failed(input)) return badRequest(input.error);
  if (!(await hitDbLimit(`answers:${input.playerId}`, GAME_CONFIG.rateLimits.answers))) return tooManyRequests(GAME_CONFIG.rateLimits.answers.windowSeconds);
  return playerJson(await submitAnswer(input));
});
