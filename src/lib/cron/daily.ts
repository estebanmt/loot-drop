import { GAME_CONFIG, GAME_MODES, type GameMode } from "@/config/game";
import { recomputeBlendedPopularity } from "@/lib/popularity/store";
import { addDays, E2E_DATE, isIsoDate, puzzleDateAt } from "@/lib/puzzles/day";
import { generateUpcoming } from "@/lib/puzzles/generate-upcoming";
import { daysBetween } from "@/lib/puzzles/generator";
import { listPuzzleSummaries, settleDay, type DaySettlement } from "@/lib/puzzles/queries";
import type { ExistingPuzzle } from "@/lib/puzzles/upcoming";
import { deleteOldRateLimits } from "@/lib/rate-limit/db";

import { describeError, runSteps, type StepResult } from "./steps";

/**
 * The nightly job (PLAN.md step 24, spec §5.5 and §6.4, D15), run by Vercel Cron at 22:00 UTC (Hobby: some time
 * before 23:00), two hours before the next puzzle day starts at 00:00 UTC:
 *
 *   1. blend     recompute blended popularity from the answer log
 *   2. approve   tomorrow: approve the top candidate if nothing is chosen (generating the day first if it's empty)
 *   3. lock      tomorrow: snapshot popularity and tier cutoffs (D13)
 *   4. topUp     generate candidates for empty days up to today + 7 (days with candidates are left alone)
 *   5. rateLimits delete old rate-limit windows
 *
 * Steps 2–3 also settle today if it has a puzzle that isn't locked (a missed night). Every step is idempotent, and a
 * duplicate delivery waits on the same database locks, so running the job twice changes nothing the second time.
 * A failing step (or day) is reported and the rest still run. Never touches the browser tests' date (D18) or past days.
 */

export interface DailySummary {
  ok: boolean;
  /** The puzzle day the job ran on, and the day it prepared. */
  today: string;
  tomorrow: string;
  /** Last day the top-up fills. */
  horizon: string;
  startedAt: string;
  ms: number;
  steps: StepResult[];
}

/** A day and mode's outcome inside a step; `error` instead of the rest when it failed. */
type Entry<T> = ({ date: string; mode: GameMode } & Partial<T>) & { error?: string };

/** Runs `fn` for each day and mode on its own, collecting results and errors (a step fails if any entry did). */
async function eachDay<T extends object>(
  pairs: readonly { date: string; mode: GameMode }[],
  fn: (date: string, mode: GameMode) => Promise<T>,
): Promise<{ days: Entry<T>[]; errors: string[] }> {
  const days: Entry<T>[] = [];
  const errors: string[] = [];
  for (const { date, mode } of pairs) {
    try {
      days.push({ ...(await fn(date, mode)), date, mode });
    } catch (error) {
      const message = describeError(error);
      days.push({ date, mode, error: message } as Entry<T>);
      errors.push(`${date} ${mode}: ${message}`);
    }
  }
  return { days, errors };
}

const pairsOf = (dates: readonly string[]) => dates.flatMap((date) => GAME_MODES.map((mode) => ({ date, mode })));

/** Days and modes between `from` and `to` (inclusive) without any stored puzzle; never the browser tests' date. */
export function emptyDays(stored: readonly Pick<ExistingPuzzle, "date" | "mode">[], from: string, to: string): { date: string; mode: GameMode }[] {
  const taken = new Set(stored.map((p) => `${p.date}:${p.mode}`));
  const dates = Array.from({ length: from > to ? 0 : daysBetween(from, to) + 1 }, (_, i) => addDays(from, i));
  return pairsOf(dates).filter(({ date, mode }) => date !== E2E_DATE && !taken.has(`${date}:${mode}`));
}

/**
 * Generates candidates for the given days and modes only (each mode's days in one pass over the catalogue) and says
 * how many each got. A day that gets none is an error: nothing could be approved for it.
 */
async function generateFor(pairs: readonly { date: string; mode: GameMode }[], now: Date) {
  if (!pairs.length) return { days: [] as Entry<{ candidates: number }>[], errors: [] as string[] };
  const wanted = new Set(pairs.map((p) => `${p.date}:${p.mode}`));
  const dates = [...new Set(pairs.map((p) => p.date))].sort();
  const from = dates[0];
  const { plans } = await generateUpcoming({
    from,
    days: daysBetween(from, dates[dates.length - 1]) + 1,
    modes: [...new Set(pairs.map((p) => p.mode))],
    dryRun: false,
    now,
    only: (date, mode) => wanted.has(`${date}:${mode}`),
  });
  const days = plans
    .filter((p) => wanted.has(`${p.date}:${p.mode}`))
    .map((p) => ({ date: p.date, mode: p.mode, candidates: p.candidates.length }));
  const errors = days.filter((d) => !d.candidates).map((d) => `${d.date} ${d.mode}: the generator found no candidates`);
  return { days, errors };
}

const settlementView = (s: DaySettlement) => ({
  plan: s.plan,
  puzzleId: s.puzzleId,
  approved: s.approved,
  locked: s.locked,
  playable: s.playable,
});

export async function runDailyJob({ now = new Date() }: { now?: Date } = {}): Promise<DailySummary> {
  const started = Date.now();
  const today = puzzleDateAt(now);
  const tomorrow = addDays(today, 1);
  const horizon = addDays(today, GAME_CONFIG.generator.daysAhead);

  const steps = await runSteps([
    { name: "blend", run: () => recomputeBlendedPopularity({ today }) },
    {
      name: "approve",
      run: async () => {
        // Tomorrow without any puzzle gets candidates on the spot; today never does (it's already being played).
        const stored = await listPuzzleSummaries(today, tomorrow);
        const generated = await generateFor(emptyDays(stored, tomorrow, tomorrow), now);
        const todayModes = new Set(stored.filter((p) => p.date === today).map((p) => p.mode));
        const pairs = [...GAME_MODES.filter((m) => todayModes.has(m)).map((mode) => ({ date: today, mode })), ...pairsOf([tomorrow])];
        const settled = await eachDay(pairs, async (date, mode) => settlementView(await settleDay({ date, mode, today, lock: false })));
        return { generated: generated.days, days: settled.days, errors: [...generated.errors, ...settled.errors] };
      },
    },
    {
      name: "lock",
      run: async () => {
        const stored = await listPuzzleSummaries(today, today);
        const todayModes = new Set(stored.map((p) => p.mode));
        const pairs = [...GAME_MODES.filter((m) => todayModes.has(m)).map((mode) => ({ date: today, mode })), ...pairsOf([tomorrow])];
        return eachDay(pairs, async (date, mode) => {
          const s = await settleDay({ date, mode, today, lock: true });
          if (!s.playable) throw new Error(`nothing to lock (${s.plan})`);
          return settlementView(s);
        });
      },
    },
    {
      name: "topUp",
      run: async () => {
        const from = addDays(tomorrow, 1);
        if (from > horizon) return { days: [], errors: [] };
        return generateFor(emptyDays(await listPuzzleSummaries(from, horizon), from, horizon), now);
      },
    },
    {
      name: "rateLimits",
      // Real time, not a dev `today` override: windows are about requests, not puzzle days.
      run: async () => ({ deleted: await deleteOldRateLimits(GAME_CONFIG.cron.rateLimitRetentionHours) }),
    },
  ]);

  return {
    ok: steps.every((s) => s.ok),
    today,
    tomorrow,
    horizon,
    startedAt: new Date(started).toISOString(),
    ms: Date.now() - started,
    steps,
  };
}

/**
 * The instant a dev `?today=YYYY-MM-DD` override stands for (22:00 UTC that day, when the job normally runs), or why
 * it's refused: under `npm run dev` only (the route checks), and never before the real today, so past days and the
 * browser tests' date stay as they are.
 */
export function overrideNow(value: string, realNow: Date = new Date()): { now: Date } | { error: string } {
  if (!isIsoDate(value)) return { error: `today must be YYYY-MM-DD, got "${value}"` };
  const realToday = puzzleDateAt(realNow);
  if (value < realToday) return { error: `today can't be before the real today (${realToday})` };
  return { now: new Date(`${value}T22:00:00Z`) };
}
