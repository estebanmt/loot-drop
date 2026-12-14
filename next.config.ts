import type { NextConfig } from "next";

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

export default nextConfig;
