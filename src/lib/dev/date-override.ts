import { isIsoDate, puzzleDateAt } from "@/lib/puzzles/day";

import { devToolsEnabled } from "./guard";

/** A request for a date the server won't serve. */
export class DateNotAllowedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DateNotAllowedError";
  }
}

/**
 * The puzzle date a request plays. Under `npm run dev` any valid `?date=` works (spec §11: play any day's
 * puzzle); every deployed build only serves today's puzzle and refuses other dates (PLAN.md step 8).
 */
export function resolvePuzzleDate(
  requested: string | null | undefined,
  { now = new Date(), nodeEnv = process.env.NODE_ENV }: { now?: Date; nodeEnv?: string } = {},
): string {
  const today = puzzleDateAt(now);
  if (requested === null || requested === undefined || requested === "") return today;
  if (!isIsoDate(requested)) throw new DateNotAllowedError(`date must be YYYY-MM-DD, got "${requested}"`);
  if (requested !== today && !devToolsEnabled(nodeEnv)) throw new DateNotAllowedError("Only today's puzzle can be played");
  return requested;
}

/** Whether a run of `date` may still be played: always in development, only today's in production. */
export function datePlayable(date: string, { now = new Date(), nodeEnv = process.env.NODE_ENV } = {}): boolean {
  return devToolsEnabled(nodeEnv) || date === puzzleDateAt(now);
}
