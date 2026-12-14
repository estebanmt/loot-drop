import { GAME_MODES, type GameMode } from "@/config/game";
import { DB_SCHEMA } from "@/db/constants";

/** Which modes have a locked puzzle on a day (step 27: the nightly check reads tomorrow's). */
export interface DayLocks {
  date: string;
  locked: Record<GameMode, boolean>;
}

/** What the database probe found; `null` migrations means the journal table doesn't exist yet. */
export type DatabaseProbe =
  | { ok: true; migrations: number | null; today: DayLocks; tomorrow: DayLocks }
  | { ok: false; reason: "not_configured" | "unreachable" };

export interface HealthPayload {
  ok: boolean;
  db: "up" | "down" | "not_configured";
  schema: string;
  migrations: number | null;
  /** Today's and tomorrow's puzzle days (UTC reset), with the modes that are locked: nothing else about them. */
  puzzles: { today: DayLocks; tomorrow: DayLocks } | null;
}

/** Day locks from the `(date, mode)` pairs of locked puzzles. */
export function dayLocks(date: string, lockedRows: readonly { date: string; mode: string }[]): DayLocks {
  const locked = Object.fromEntries(
    GAME_MODES.map((mode) => [mode, lockedRows.some((r) => r.date === date && r.mode === mode)]),
  ) as Record<GameMode, boolean>;
  return { date, locked };
}

/** Turns a probe into the public `/api/health` body and HTTP status. Never includes error details. */
export function buildHealth(probe: DatabaseProbe): { status: number; body: HealthPayload } {
  if (!probe.ok) {
    const db = probe.reason === "not_configured" ? "not_configured" : "down";
    return { status: 503, body: { ok: false, db, schema: DB_SCHEMA, migrations: null, puzzles: null } };
  }
  return {
    status: 200,
    body: {
      ok: true,
      db: "up",
      schema: DB_SCHEMA,
      migrations: probe.migrations,
      puzzles: { today: probe.today, tomorrow: probe.tomorrow },
    },
  };
}
