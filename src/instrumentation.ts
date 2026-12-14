import { isVercelProduction, productionEnvMessage, productionEnvProblems } from "@/lib/env/production";

/**
 * Runs once when a server instance starts (PLAN.md step 27). On Vercel production it logs any problem with the
 * production variables (names only, never values) to the runtime log. It doesn't stop the server: the build already
 * refused to deploy without them (`next.config.ts`), and each feature refuses on its own at request time.
 */
export function register() {
  if (!isVercelProduction(process.env)) return;
  const problems = productionEnvProblems(process.env);
  if (problems.length > 0) console.error(productionEnvMessage(problems));
}
