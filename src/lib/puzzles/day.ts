import { GAME_CONFIG } from "@/config/game";

const DAY_MS = 86_400_000;

/** The browser tests' reserved date (D18): seeded once, never touched by the generator or the admin page. */
export const E2E_DATE = "2000-01-01";
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Whether `value` is a real calendar date written YYYY-MM-DD. */
export function isIsoDate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === value;
}

const toTime = (date: string) => {
  if (!isIsoDate(date)) throw new Error(`Not a YYYY-MM-DD date: ${date}`);
  return Date.parse(`${date}T00:00:00Z`);
};

/** `date` plus `days` (negative goes back). */
export const addDays = (date: string, days: number) => new Date(toTime(date) + days * DAY_MS).toISOString().slice(0, 10);

/**
 * The puzzle day at instant `now` (spec §6.5): a new puzzle starts every day at `resetHourUtc`, so with a
 * reset at 05:00 UTC, 03:00 UTC on 2 March still belongs to 1 March's puzzle.
 */
export function puzzleDateAt(now: Date, resetHourUtc: number = GAME_CONFIG.day.resetHourUtc): string {
  return new Date(now.getTime() - resetHourUtc * 3_600_000).toISOString().slice(0, 10);
}

/** When the puzzle after `now`'s starts. */
export function nextResetAt(now: Date, resetHourUtc: number = GAME_CONFIG.day.resetHourUtc): Date {
  return new Date(toTime(addDays(puzzleDateAt(now, resetHourUtc), 1)) + resetHourUtc * 3_600_000);
}

/** Puzzle #1 is launch day; earlier dates (the E2E date, D18) get 0 or negative numbers. */
export function puzzleNumber(date: string, launchDate: string = GAME_CONFIG.day.launchDate): number {
  return Math.round((toTime(date) - toTime(launchDate)) / DAY_MS) + 1;
}
