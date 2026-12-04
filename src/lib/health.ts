import { DB_SCHEMA } from "@/db/constants";

/** What the database probe found; `null` migrations means the journal table doesn't exist yet. */
export type DatabaseProbe =
  | { ok: true; migrations: number | null }
  | { ok: false; reason: "not_configured" | "unreachable" };

export interface HealthPayload {
  ok: boolean;
  db: "up" | "down" | "not_configured";
  schema: string;
  migrations: number | null;
}

/** Turns a probe into the public `/api/health` body and HTTP status. Never includes error details. */
export function buildHealth(probe: DatabaseProbe): { status: number; body: HealthPayload } {
  if (!probe.ok) {
    const db = probe.reason === "not_configured" ? "not_configured" : "down";
    return { status: 503, body: { ok: false, db, schema: DB_SCHEMA, migrations: null } };
  }
  return {
    status: 200,
    body: { ok: true, db: "up", schema: DB_SCHEMA, migrations: probe.migrations },
  };
}
