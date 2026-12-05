import { GAME_MODES, type GameMode } from "@/config/game";
import { DateNotAllowedError } from "@/lib/dev/date-override";
import { RunRuleError } from "@/lib/runs/rules";

/** Helpers shared by the API routes. Every error answers `{ error: { code, message } }`. */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isUuid = (value: unknown): value is string => typeof value === "string" && UUID.test(value);
export const isMode = (value: unknown): value is GameMode => GAME_MODES.includes(value as GameMode);
export const isPositiveInt = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) > 0;

export const errorResponse = (status: number, code: string, message: string) =>
  Response.json({ error: { code, message } }, { status, headers: { "Cache-Control": "no-store" } });

export const badRequest = (message: string) => errorResponse(400, "bad_request", message);
export const tooManyRequests = () => errorResponse(429, "rate_limited", "Too many requests, slow down");

/** Reads a JSON object body, or null when it isn't one. */
export async function jsonBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body = await request.json();
    return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** Runs a per-player operation: never cached, rule errors turned into their status. */
export async function playerResponse(run: () => Promise<unknown>): Promise<Response> {
  try {
    return Response.json(await run(), { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    if (error instanceof RunRuleError) return errorResponse(error.status, error.code, error.message);
    if (error instanceof DateNotAllowedError) return errorResponse(400, "date_not_allowed", error.message);
    throw error;
  }
}
