import { DateNotAllowedError, resolvePuzzleDate } from "@/lib/dev/date-override";
import { devToolsEnabled } from "@/lib/dev/guard";
import { puzzleDateAt } from "@/lib/puzzles/day";

/**
 * The date a page shows: today, or under `npm run dev` the `?date=` override. Deployed builds ignore the
 * parameter (the API refuses other dates anyway). `query` is the suffix to keep the override on links.
 */
export function pageDate(param: string | string[] | undefined, now = new Date()) {
  const today = puzzleDateAt(now);
  const requested = typeof param === "string" ? param : undefined;
  let date = today;
  try {
    date = devToolsEnabled() ? resolvePuzzleDate(requested, { now }) : today;
  } catch (error) {
    if (!(error instanceof DateNotAllowedError)) throw error;
  }
  return { date, today, overridden: date !== today, query: date !== today ? `?date=${date}` : "" };
}
