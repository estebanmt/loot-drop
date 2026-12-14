import { NextResponse, type NextRequest } from "next/server";

import { contentSecurityPolicy, newNonce } from "@/lib/security/headers";

/**
 * Gives every page request a fresh CSP nonce (PLAN.md step 26, D76). Next reads the nonce from the request's
 * `Content-Security-Policy` header while rendering and puts it on its scripts; the browser gets the same policy.
 */
export function proxy(request: NextRequest) {
  const policy = contentSecurityPolicy({ nonce: newNonce(), dev: process.env.NODE_ENV === "development" });
  const headers = new Headers(request.headers);
  headers.set("Content-Security-Policy", policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", policy);
  return response;
}

export const config = {
  matcher: [
    {
      // Pages only: not the API (its own policy, next.config.ts), Next's static files, the icons or the share image.
      source: "/((?!api/|_next/static|_next/image|favicon.ico|icon|apple-icon|opengraph-image|twitter-image|robots.txt|sitemap.xml).*)",
      // Prefetches carry no HTML document, so no scripts to allow.
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
