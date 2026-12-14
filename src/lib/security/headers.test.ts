import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { API_CONTENT_SECURITY_POLICY, contentSecurityPolicy, IGDB_IMAGES, newNonce, SECURITY_HEADERS } from "./headers";

const directives = (policy: string) => new Map(policy.split("; ").map((d) => [d.split(" ")[0], d.split(" ").slice(1)]));

describe("contentSecurityPolicy", () => {
  const prod = directives(contentSecurityPolicy({ nonce: "abc123", dev: false }));
  it("allows scripts only by nonce (and what they load), never inline or eval in production", () => {
    const scripts = prod.get("script-src")!;
    assert.ok(scripts.includes("'nonce-abc123'"));
    assert.ok(scripts.includes("'strict-dynamic'"));
    assert.ok(!scripts.includes("'unsafe-inline'"));
    assert.ok(!scripts.includes("'unsafe-eval'"));
  });
  it("adds eval only under npm run dev", () => {
    assert.ok(directives(contentSecurityPolicy({ nonce: "n", dev: true })).get("script-src")!.includes("'unsafe-eval'"));
  });
  it("allows IGDB's covers, the page's own styles and fonts, and nothing framing it", () => {
    assert.ok(prod.get("img-src")!.includes(IGDB_IMAGES));
    assert.deepEqual(prod.get("style-src"), ["'self'", "'unsafe-inline'"]);
    assert.deepEqual(prod.get("font-src"), ["'self'"]);
    assert.deepEqual(prod.get("connect-src"), ["'self'"]);
    assert.deepEqual(prod.get("frame-ancestors"), ["'none'"]);
    assert.deepEqual(prod.get("object-src"), ["'none'"]);
    assert.deepEqual(prod.get("base-uri"), ["'self'"]);
  });
  it("the API's policy allows nothing", () => {
    assert.equal(API_CONTENT_SECURITY_POLICY, "default-src 'none'; frame-ancestors 'none'");
  });
});

describe("SECURITY_HEADERS", () => {
  it("has the headers step 26 asks for", () => {
    const keys = new Map(SECURITY_HEADERS.map((h) => [h.key, h.value]));
    assert.equal(keys.get("X-Content-Type-Options"), "nosniff");
    assert.equal(keys.get("Referrer-Policy"), "strict-origin-when-cross-origin");
    assert.equal(keys.get("X-Frame-Options"), "DENY");
    assert.match(keys.get("Permissions-Policy")!, /camera=\(\)/);
    assert.match(keys.get("Permissions-Policy")!, /web-share=\(self\)/);
  });
});

describe("newNonce", () => {
  it("is fresh every time and safe inside the policy", () => {
    const a = newNonce();
    assert.notEqual(a, newNonce());
    assert.match(a, /^[A-Za-z0-9+/=]{24,}$/);
  });
});
