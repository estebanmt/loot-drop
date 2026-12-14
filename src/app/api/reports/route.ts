import { GAME_CONFIG } from "@/config/game";
import { apiRoute, badRequest, playerJson, readJson, tooManyRequests } from "@/lib/api/http";
import { failed, parseReport } from "@/lib/api/validate";
import { hitDbLimit } from "@/lib/rate-limit/db";
import { reportAnswer } from "@/lib/runs/service";

// POST /api/reports { runId, playerId, room, gameId } → { reported: true } ("Creo que era correcta", spec §7).
// Only for a finished run's guess judged wrong in that room (409 otherwise); rate-limited per player.
export const POST = apiRoute("POST /api/reports", async (request: Request) => {
  const read = await readJson(request);
  if ("response" in read) return read.response;
  const report = parseReport(read.body);
  if (failed(report)) return badRequest(report.error);
  if (!(await hitDbLimit(`reports:${report.playerId}`, GAME_CONFIG.rateLimits.reports))) return tooManyRequests(GAME_CONFIG.rateLimits.reports.windowSeconds);
  return playerJson(await reportAnswer(report));
});
