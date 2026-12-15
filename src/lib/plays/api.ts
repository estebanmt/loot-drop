import type { GameMode } from "@/config/game";
import type { LookId } from "@/lib/character/looks";
import type { Locale } from "@/lib/site";
import type { Tier } from "@/lib/rarity/tiers";
import type { RunResult } from "@/lib/runs/result";
import type { RunView } from "@/lib/runs/views";
import type { SearchResult } from "@/lib/search/search";

/**
 * Browser calls to the game API (PLAN.md step 8). Errors become `ApiError` with the server's code; a request that got
 * no answer at all (offline, a dropped connection) is status 0, code `network`.
 */

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(method: "GET" | "POST", path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      headers: body === undefined ? undefined : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
      cache: "no-store",
    });
  } catch (error) {
    // An aborted search stays an abort; anything else means the request never got an answer (offline, step 26).
    if (signal?.aborted) throw error;
    throw new ApiError(0, "network", error instanceof Error ? error.message : "Network error");
  }
  const json = (await res.json().catch(() => null)) as { error?: { code: string; message: string } } | null;
  if (!res.ok) throw new ApiError(res.status, json?.error?.code ?? "http_error", json?.error?.message ?? res.statusText);
  return json as T;
}

export type AnswerResponse =
  | { valid: true; tier: Tier; gs: number; itemName: Record<Locale, string>; gameName: string; run: RunView }
  | { valid: false; retryAllowed: boolean; timedOut: boolean; run: RunView };

export const api = {
  /** Today's run, created with the character `look` (or, until its room 1 starts, given it). */
  createRun: (mode: GameMode, playerId: string, look: LookId, date?: string) => request<RunView>("POST", "/api/runs", { mode, playerId, look, date }),
  getRun: (runId: string, playerId: string) => request<RunView>("GET", `/api/runs/${runId}?playerId=${playerId}`),
  startRoom: (runId: string, playerId: string, room: number) =>
    request<RunView>("POST", `/api/runs/${runId}/rooms/${room}/start`, { playerId }),
  timeoutRoom: (runId: string, playerId: string, room: number) =>
    request<RunView>("POST", `/api/runs/${runId}/rooms/${room}/timeout`, { playerId }),
  getResult: (runId: string, playerId: string) => request<RunResult>("GET", `/api/runs/${runId}/result?playerId=${playerId}`),
  report: (input: { runId: string; playerId: string; room: number; gameId: number }) =>
    request<{ reported: true }>("POST", "/api/reports", input),
  answer: (input: { runId: string; playerId: string; room: number; gameId: number; attempt: number; elapsedMs: number }) =>
    request<AnswerResponse>("POST", "/api/answer", input),
  search: (q: string, mode: GameMode, signal?: AbortSignal) =>
    request<{ results: SearchResult[] }>("GET", `/api/search?q=${encodeURIComponent(q)}&mode=${mode}`, undefined, signal),
  resetRun: (playerId: string, mode: GameMode, date?: string) =>
    request<{ deleted: boolean }>("POST", "/api/dev/reset-run", { playerId, mode, date }),
};
