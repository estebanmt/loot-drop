import { GAME_CONFIG } from "@/config/game";
import { badRequest, jsonBody, playerResponse, tooManyRequests } from "@/lib/api/http";
import { hitDbLimit } from "@/lib/rate-limit/db";
import { parseReport } from "@/lib/runs/result";
import { reportAnswer } from "@/lib/runs/service";

// POST /api/reports { runId, playerId, room, gameId } → { reported: true } ("Creo que era correcta", spec §7).
// Only for a finished run's guess judged wrong in that room (409 otherwise); rate-limited per player.
export async function POST(request: Request) {
  const report = parseReport(await jsonBody(request));
  if ("error" in report) return badRequest(report.error);
  if (!(await hitDbLimit(`reports:${report.playerId}`, GAME_CONFIG.rateLimits.reports))) return tooManyRequests();
  return playerResponse(() => reportAnswer(report));
}
