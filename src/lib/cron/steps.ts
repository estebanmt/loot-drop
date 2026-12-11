/**
 * The nightly job's steps run one after another, each on its own: a step that throws is reported with its error and
 * the next steps still run, so one failure never hides what the others did (PLAN.md step 24). A step that works on
 * several days returns `{ errors: string[] }` with its results: any error marks the step failed, the results stay.
 */

export interface StepResult {
  name: string;
  ok: boolean;
  ms: number;
  /** What the step did, for the response and the log. */
  result?: unknown;
  /** Why it failed, with the causes Drizzle wraps around the driver's message. */
  error?: string;
}

export interface Step {
  name: string;
  run: () => Promise<unknown>;
}

/** The error and its causes, first lines only. */
export function describeError(error: unknown): string {
  const parts: string[] = [];
  for (let e: unknown = error, depth = 0; e !== undefined && e !== null && depth < 4; depth++) {
    const message = e instanceof Error ? e.message.split("\n")[0] : String(e);
    if (message && !parts.includes(message)) parts.push(message);
    e = e instanceof Error ? e.cause : undefined;
  }
  return parts.join(" ← ");
}

export async function runSteps(steps: readonly Step[], clock: () => number = Date.now): Promise<StepResult[]> {
  const results: StepResult[] = [];
  for (const step of steps) {
    const started = clock();
    try {
      const result = await step.run();
      const errors = (result as { errors?: unknown } | null)?.errors;
      const ok = !(Array.isArray(errors) && errors.length);
      results.push({ name: step.name, ok, ms: clock() - started, result });
    } catch (error) {
      results.push({ name: step.name, ok: false, ms: clock() - started, error: describeError(error) });
    }
  }
  return results;
}
