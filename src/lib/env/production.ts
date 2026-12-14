import { GAME_CONFIG } from "../../config/game";

/**
 * The variables the production deployment needs (PLAN.md step 27), checked by name and length only: a problem names
 * the variable and what's wrong, never its value. `next.config.ts` refuses a Vercel production build that fails the
 * check (the deployment fails and the previous one stays live), and `src/instrumentation.ts` logs any problem when a
 * server starts. At request time each feature still refuses on its own: no database is a 500 (`DATABASE_URL is not
 * set` in the log), the admin page says it's disabled, the nightly job answers 503.
 */
export interface EnvRule {
  name: string;
  /** Minimum length; 1 means "set and not empty". */
  minLength: number;
  /** Extra shape check; returns why the value is wrong (never echoing it), or null. */
  shape?: (value: string) => string | null;
}

const postgresUrl = (value: string) =>
  /^postgres(ql)?:\/\/[^\s]+$/.test(value) ? null : "is not a postgres:// connection string";

const httpsOrigin = (value: string) => {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return "must start with https://";
    if (url.pathname !== "/" || url.search || url.hash) return "must be an origin only (no path, query or #)";
    return null;
  } catch {
    return "is not a URL";
  }
};

/** Required in production (Vercel → Settings → Environment Variables, Production). */
export const REQUIRED_PRODUCTION_ENV: readonly EnvRule[] = [
  { name: "DATABASE_URL", minLength: 1, shape: postgresUrl },
  { name: "CRON_SECRET", minLength: GAME_CONFIG.cron.minSecretLength },
  { name: "ADMIN_PASSWORD", minLength: GAME_CONFIG.admin.minPasswordLength },
  { name: "ADMIN_SESSION_SECRET", minLength: GAME_CONFIG.admin.minSecretLength },
];

/** Optional, but checked when set. */
export const OPTIONAL_PRODUCTION_ENV: readonly EnvRule[] = [{ name: "NEXT_PUBLIC_SITE_URL", minLength: 1, shape: httpsOrigin }];

/** Every problem with the production variables, as "NAME is …" sentences. Empty when all is well. */
export function productionEnvProblems(env: Readonly<Record<string, string | undefined>>): string[] {
  const problems: string[] = [];
  const check = (rule: EnvRule, required: boolean) => {
    const value = env[rule.name] ?? "";
    if (!value) {
      if (required) problems.push(`${rule.name} is not set`);
      return;
    }
    if (value.length < rule.minLength) {
      problems.push(`${rule.name} is shorter than ${rule.minLength} characters`);
      return;
    }
    const wrong = rule.shape?.(value);
    if (wrong) problems.push(`${rule.name} ${wrong}`);
  };
  for (const rule of REQUIRED_PRODUCTION_ENV) check(rule, true);
  for (const rule of OPTIONAL_PRODUCTION_ENV) check(rule, false);
  return problems;
}

/** One message for a build log or a server log, listing the problems and where to fix them. */
export function productionEnvMessage(problems: readonly string[]): string {
  return [
    "Loot Drop: the production environment is incomplete:",
    ...problems.map((p) => `  - ${p}`),
    "Set them in Vercel → Settings → Environment Variables (Production), then redeploy. See README → Environment.",
  ].join("\n");
}

/** True for a Vercel production build or server (`VERCEL_ENV`, set by Vercel at build and run time). */
export const isVercelProduction = (env: Readonly<Record<string, string | undefined>>) => env.VERCEL_ENV === "production";
