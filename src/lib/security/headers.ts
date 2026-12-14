/**
 * Security headers (PLAN.md step 26). Pages get a content security policy with a fresh nonce per request from
 * `src/proxy.ts` (D76): Next puts the nonce on its own scripts, and `'strict-dynamic'` lets the scripts they load run,
 * so an injected `<script>` doesn't. Every page is already rendered per request (the root layout reads the language
 * cookie), so the nonce costs no caching. Styles keep `'unsafe-inline'`: React's `style` attributes are everywhere
 * and a nonce can't cover attributes. API responses get a policy that allows nothing. The other headers are fixed
 * and set in `next.config.ts` for every path.
 */

/** IGDB's image CDN: the autocomplete's covers (`src/lib/search/search.ts`). */
export const IGDB_IMAGES = "https://images.igdb.com";

/** The pages' policy. `dev` adds `'unsafe-eval'`, which React needs under `npm run dev` for its error overlays. */
export function contentSecurityPolicy({ nonce, dev }: { nonce: string; dev: boolean }): string {
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'", ...(dev ? ["'unsafe-eval'"] : [])],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", IGDB_IMAGES],
    "font-src": ["'self'"],
    "connect-src": ["'self'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };
  return Object.entries(directives)
    .map(([name, values]) => `${name} ${values.join(" ")}`)
    .join("; ");
}

/** API routes answer JSON (or an image): nothing in them may load or run anything, nor be framed. */
export const API_CONTENT_SECURITY_POLICY = "default-src 'none'; frame-ancestors 'none'";

/** Headers for every response. */
export const SECURITY_HEADERS: { key: string; value: string }[] = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // The CSP's frame-ancestors does the same for browsers that read it; this covers the rest.
  { key: "X-Frame-Options", value: "DENY" },
  // The game uses none of these. Web Share and the clipboard (the share button) stay allowed for the page itself.
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), bluetooth=(), browsing-topics=(), web-share=(self), clipboard-write=(self)",
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  // Ignored over plain http (local `next start`); Vercel serves https only.
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

/** A nonce: 128 random bits, base64 (the CSP's `'nonce-…'` syntax). */
export const newNonce = (): string => Buffer.from(crypto.randomUUID()).toString("base64");
