import { apiRoute, badRequest, errorResponse, playerJson, readJson } from "@/lib/api/http";
import { failed, parseDevReset } from "@/lib/api/validate";
import { resolvePuzzleDate } from "@/lib/dev/date-override";
import { devToolsEnabled } from "@/lib/dev/guard";
import { resetRun } from "@/lib/runs/service";

// POST /api/dev/reset-run { playerId, mode, date? } → deletes the player's run of the day (dev only, spec §11).
export const POST = apiRoute("POST /api/dev/reset-run", async (request: Request) => {
  if (!devToolsEnabled()) return errorResponse(404, "not_found", "Not found");
  const read = await readJson(request);
  if ("response" in read) return read.response;
  const input = parseDevReset(read.body);
  if (failed(input)) return badRequest(input.error);
  return playerJson({ deleted: await resetRun(input.playerId, input.mode, resolvePuzzleDate(input.date)) });
});
