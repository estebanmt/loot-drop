import { GAME_CONFIG } from "@/config/game";
import { apiRoute, badRequest, playerJson, readJson, tooManyRequests } from "@/lib/api/http";
import { failed, parseRunCreate } from "@/lib/api/validate";
import { resolvePuzzleDate } from "@/lib/dev/date-override";
import { clientIp } from "@/lib/rate-limit/client-key";
import { hitDbLimit } from "@/lib/rate-limit/db";
import { createOrResumeRun } from "@/lib/runs/service";

// POST /api/runs { mode, playerId, date? (dev only) } → today's run for this player and mode, created or resumed.
// Limited per IP (generously: many players can share one address) and per player.
export const POST = apiRoute("POST /api/runs", async (request: Request) => {
  const read = await readJson(request);
  if ("response" in read) return read.response;
  const input = parseRunCreate(read.body);
  if (failed(input)) return badRequest(input.error);
  const date = resolvePuzzleDate(input.date);
  const limits = GAME_CONFIG.rateLimits;
  const [perIp, perPlayer] = await Promise.all([
    hitDbLimit(`runs:${clientIp(request.headers)}`, limits.runs),
    hitDbLimit(`runs:${input.playerId}`, limits.runsPerPlayer),
  ]);
  if (!perIp || !perPlayer) return tooManyRequests(limits.runs.windowSeconds);
  return playerJson(await createOrResumeRun({ playerId: input.playerId, mode: input.mode, date }));
});
