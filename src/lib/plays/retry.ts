import { ApiError } from "./api";

/**
 * Retrying a game request through a dropped connection (PLAN.md step 26, D78). The room's timer is the server's and
 * keeps running (D14, D37), so the screen says what's wrong and keeps trying; it doesn't pause anything.
 */

/** Why a request failed in a way worth retrying: no connection, the server failing, or the rate limit. */
export type ConnectionIssue = "offline" | "server" | "limited";

export function issueOf(error: unknown): ConnectionIssue | null {
  if (!(error instanceof ApiError)) return null;
  if (error.status === 0) return "offline";
  if (error.status === 429) return "limited";
  if (error.status >= 500) return "server";
  return null;
}

/** 1 s, 2 s, 4 s, then every 8 s. */
export const retryDelayMs = (failures: number): number => Math.min(8000, 1000 * 2 ** Math.max(0, failures - 1));

export interface PersistOptions {
  /** Told about each failure worth retrying, then `null` once the request got through. */
  onIssue: (issue: ConnectionIssue | null) => void;
  /** False once the screen is gone: stop retrying (the promise rejects with the last error). */
  alive: () => boolean;
  /** Waits before the next try; the browser version also wakes up when the connection comes back. */
  wait?: (ms: number) => Promise<void>;
}

/**
 * Runs `call` until it succeeds or fails for a reason retrying won't fix (a refusal, which the caller handles as
 * before). Failures worth retrying are reported through `onIssue` and retried with backoff.
 */
export async function persist<T>(call: () => Promise<T>, { onIssue, alive, wait = waitOrOnline }: PersistOptions): Promise<T> {
  let failures = 0;
  for (;;) {
    try {
      const value = await call();
      if (failures > 0) onIssue(null);
      return value;
    } catch (error) {
      const issue = issueOf(error);
      if (issue === null || !alive()) {
        if (failures > 0) onIssue(null);
        throw error;
      }
      failures++;
      onIssue(issue);
      await wait(retryDelayMs(failures));
      if (!alive()) throw error;
    }
  }
}

/** Waits `ms`, or less when the browser says the connection is back. */
export function waitOrOnline(ms: number): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      window.removeEventListener("online", done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    window.addEventListener("online", done);
  });
}
