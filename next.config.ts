import type { NextConfig } from "next";
import { PHASE_PRODUCTION_BUILD } from "next/constants";

import { isVercelProduction, productionEnvMessage, productionEnvProblems } from "./src/lib/env/production";
import { API_CONTENT_SECURITY_POLICY, SECURITY_HEADERS } from "./src/lib/security/headers";

const nextConfig: NextConfig = {
  // Don't announce the framework in every response.
  poweredByHeader: false,
  async headers() {
    return [
      // Every response (step 26). Pages get their content security policy, with a nonce, from `src/proxy.ts`.
      { source: "/:path*", headers: SECURITY_HEADERS },
      { source: "/api/:path*", headers: [{ key: "Content-Security-Policy", value: API_CONTENT_SECURITY_POLICY }] },
    ];
  },
};

export default function config(phase: string): NextConfig {
  // Step 27: a Vercel production build without its variables fails here, so the live deployment stays as it was.
  // Local builds (`npm run build`, `test:e2e:prod`) aren't checked. Only names and lengths are reported, never values.
  if (phase === PHASE_PRODUCTION_BUILD && isVercelProduction(process.env)) {
    const problems = productionEnvProblems(process.env);
    if (problems.length > 0) throw new Error(productionEnvMessage(problems));
  }
  return nextConfig;
}
