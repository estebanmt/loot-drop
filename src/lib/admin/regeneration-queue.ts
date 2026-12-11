import type { GameMode } from "@/config/game";

/**
 * Background regeneration of later days (step 23). A change to a day's effective puzzle regenerates the next days'
 * candidates (D54), which takes several seconds a day; Next dispatches a page's server actions one at a time, so
 * doing it inside the action froze every other button. The action now saves its change, returns, and queues the
 * regeneration with `after()`; this queue runs one regeneration at a time per mode (two at once would plan against
 * each other's half-written days) and remembers how the last ones went, for the page's banner.
 *
 * The state lives in the server instance (on `globalThis`, so it survives dev reloads): another instance's page
 * render doesn't see it, which only costs the banner, never data.
 */

export interface RegenerationRequest {
  mode: GameMode;
  from: string;
  to: string;
}

export interface RegenerationJob extends RegenerationRequest {
  id: number;
  state: "queued" | "running" | "done" | "failed";
  queuedAt: number;
  finishedAt?: number;
  /** Days that got new candidates (done). */
  days?: number;
  error?: string;
}

interface QueueState {
  nextId: number;
  jobs: RegenerationJob[];
  tails: Map<GameMode, Promise<void>>;
}

const KEY = Symbol.for("loot-drop.admin.regeneration-queue");
const holder = globalThis as typeof globalThis & { [KEY]?: QueueState };
const state: QueueState = (holder[KEY] ??= { nextId: 1, jobs: [] as RegenerationJob[], tails: new Map<GameMode, Promise<void>>() });

/** The error and its causes (Drizzle wraps the driver's error, whose message says what actually went wrong). */
function describe(error: unknown): string {
  const parts: string[] = [];
  for (let e: unknown = error, depth = 0; e !== undefined && depth < 4; depth++) {
    const message = e instanceof Error ? e.message.split("\n")[0] : String(e);
    if (message) parts.push(message);
    e = e instanceof Error ? e.cause : undefined;
  }
  return parts.join(" ← ");
}

/** Finished jobs stay listed this long. */
export const FINISHED_VISIBLE_MS = 2 * 60_000;

/**
 * Queues `run` behind the mode's previous regeneration. The returned promise settles when this one is finished
 * (never rejects: a failure is kept on the job and logged), so `after()` keeps the function alive until then.
 */
export function enqueueRegeneration(request: RegenerationRequest, run: () => Promise<number>, now = Date.now): Promise<void> {
  const job: RegenerationJob = { ...request, id: state.nextId++, state: "queued", queuedAt: now() };
  state.jobs.push(job);
  const previous = state.tails.get(request.mode) ?? Promise.resolve();
  const done = previous.then(async () => {
    job.state = "running";
    try {
      job.days = await run();
      job.state = "done";
    } catch (error) {
      job.state = "failed";
      job.error = describe(error);
      console.error(`admin regeneration failed (${request.mode} ${request.from} … ${request.to}): ${job.error}`, error);
    } finally {
      job.finishedAt = now();
    }
  });
  state.tails.set(request.mode, done);
  return done;
}

/** Queued and running jobs, and the ones finished in the last two minutes, oldest first. */
export function regenerationJobs(nowMs = Date.now()): RegenerationJob[] {
  state.jobs = state.jobs.filter((j) => j.finishedAt === undefined || nowMs - j.finishedAt < FINISHED_VISIBLE_MS);
  return state.jobs.map((j) => ({ ...j }));
}
