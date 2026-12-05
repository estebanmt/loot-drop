import type { NextRequest } from "next/server";

import { isMode, playerResponse, badRequest } from "@/lib/api/http";
import { resolvePuzzleDate } from "@/lib/dev/date-override";
import { getPublicPuzzle } from "@/lib/runs/service";

// GET /api/puzzle?mode=normal[&date=YYYY-MM-DD, dev only] → number, timer, room names and slots. No answers.
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const mode = params.get("mode");
  if (!isMode(mode)) return badRequest("mode must be normal or hardcore");
  return playerResponse(async () => getPublicPuzzle(resolvePuzzleDate(params.get("date")), mode));
}
