import type { NextRequest } from "next/server";

import { apiRoute, errorResponse } from "@/lib/api/http";
import { cronAuth } from "@/lib/cron/auth";
import { overrideNow, runDailyJob } from "@/lib/cron/daily";
import { devToolsEnabled } from "@/lib/dev/guard";

// Generating a day's candidates loads the whole catalogue (≈ 15 s from Chile, less on Vercel next to the database);
// the worst night (both modes of tomorrow and of 7 days) stays well under Vercel Hobby's 300 s.
export const maxDuration = 300;

// GET /api/cron/daily — the nightly job (PLAN.md step 24), run by Vercel Cron (vercel.json, 22:00 UTC) with
// `Authorization: Bearer $CRON_SECRET`. Answers its summary, 500 when any step failed so the run shows as an error.
// Under `npm run dev` only, `?today=YYYY-MM-DD` (today or later) runs it as on that day's night.
export const GET = apiRoute("GET /api/cron/daily", async (request: NextRequest) => {
  const auth = cronAuth(request.headers.get("authorization"));
  if (auth === "disabled") return errorResponse(503, "cron_disabled", "CRON_SECRET is not set (or shorter than 16 characters)");
  if (auth !== "ok") return errorResponse(401, "unauthorized", "Missing or wrong CRON_SECRET");

  let now = new Date();
  const today = request.nextUrl.searchParams.get("today");
  if (today !== null) {
    if (!devToolsEnabled()) return errorResponse(400, "date_not_allowed", "The today override only works under npm run dev");
    const parsed = overrideNow(today);
    if ("error" in parsed) return errorResponse(400, "date_not_allowed", parsed.error);
    now = parsed.now;
  }

  const summary = await runDailyJob({ now });
  const line = `[cron] daily ${summary.ok ? "ok" : "FAILED"} ${JSON.stringify(summary)}`;
  if (summary.ok) console.log(line);
  else console.error(line);
  return Response.json(summary, { status: summary.ok ? 200 : 500, headers: { "Cache-Control": "no-store" } });
});
