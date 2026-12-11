import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { GAME_CONFIG } from "@/config/game";

import { adminSecrets, attemptLogin, createSessionToken, passwordMatches, SESSION_MS, verifySessionToken, type AdminSecrets } from "./auth";

const SECRETS: AdminSecrets = { password: "correct horse battery", secret: "s".repeat(40) };
const NOW = Date.parse("2026-12-11T12:00:00Z");

/** A fixed-window limiter in memory, as `hitDbLimit` counts (every call counts). */
function fakeLimiter() {
  const counts = new Map<string, number>();
  return {
    counts,
    hit: async (key: string, { limit }: { limit: number }) => {
      const n = (counts.get(key) ?? 0) + 1;
      counts.set(key, n);
      return n <= limit;
    },
  };
}

describe("adminSecrets", () => {
  it("disables the admin page when a variable is missing or too short", () => {
    assert.ok("error" in adminSecrets({}));
    assert.ok("error" in adminSecrets({ ADMIN_PASSWORD: "short", ADMIN_SESSION_SECRET: "s".repeat(40) }));
    assert.ok("error" in adminSecrets({ ADMIN_PASSWORD: SECRETS.password, ADMIN_SESSION_SECRET: "too short" }));
    assert.deepEqual(adminSecrets({ ADMIN_PASSWORD: SECRETS.password, ADMIN_SESSION_SECRET: SECRETS.secret }), SECRETS);
  });
});

describe("passwordMatches", () => {
  it("accepts only the exact password", () => {
    assert.equal(passwordMatches(SECRETS.password, SECRETS), true);
    assert.equal(passwordMatches("wrong", SECRETS), false);
    assert.equal(passwordMatches(`${SECRETS.password} `, SECRETS), false);
    assert.equal(passwordMatches("", SECRETS), false);
  });
});

describe("session tokens", () => {
  it("verifies a fresh token until it expires", () => {
    const { token, expiresAt } = createSessionToken(SECRETS, NOW);
    assert.equal(expiresAt, NOW + SESSION_MS);
    assert.equal(SESSION_MS, GAME_CONFIG.admin.sessionHours * 3_600_000);
    assert.equal(verifySessionToken(token, SECRETS, NOW), true);
    assert.equal(verifySessionToken(token, SECRETS, expiresAt - 1), true);
    assert.equal(verifySessionToken(token, SECRETS, expiresAt), false, "expired");
    assert.equal(verifySessionToken(token, SECRETS, expiresAt + 86_400_000), false);
  });

  it("refuses a tampered token", () => {
    const { token } = createSessionToken(SECRETS, NOW);
    const [expiry, sig] = token.split(".");
    const flipped = sig.slice(0, -1) + (sig.at(-1) === "A" ? "B" : "A");
    assert.equal(verifySessionToken(`${expiry}.${flipped}`, SECRETS, NOW), false, "changed signature");
    assert.equal(verifySessionToken(`${Number(expiry) + 1}.${sig}`, SECRETS, NOW), false, "longer expiry, old signature");
    assert.equal(verifySessionToken(`${expiry}.${sig}x`, SECRETS, NOW), false, "extra character");
    assert.equal(verifySessionToken(expiry, SECRETS, NOW), false, "no signature");
    assert.equal(verifySessionToken("", SECRETS, NOW), false);
    assert.equal(verifySessionToken(undefined, SECRETS, NOW), false);
    assert.equal(verifySessionToken("1.2.3", SECRETS, NOW), false);
  });

  it("refuses a token signed with another secret or before the password changed", () => {
    const { token } = createSessionToken(SECRETS, NOW);
    assert.equal(verifySessionToken(token, { ...SECRETS, secret: "t".repeat(40) }, NOW), false);
    assert.equal(verifySessionToken(token, { ...SECRETS, password: "a new password here" }, NOW), false);
  });

  it("refuses a validly signed token that lasts longer than a login", () => {
    const { token } = createSessionToken(SECRETS, NOW + 60_000);
    assert.equal(verifySessionToken(token, SECRETS, NOW), false);
  });
});

describe("attemptLogin", () => {
  const ip = "203.0.113.7";

  it("gives a session for the right password and refuses a wrong one", async () => {
    const limiter = fakeLimiter();
    const wrong = await attemptLogin({ password: "nope", ip }, { secrets: SECRETS, hit: limiter.hit, nowMs: NOW });
    assert.deepEqual(wrong.ok ? null : wrong.error, "wrong_password");
    const right = await attemptLogin({ password: SECRETS.password, ip }, { secrets: SECRETS, hit: limiter.hit, nowMs: NOW });
    assert.ok(right.ok);
    assert.equal(verifySessionToken(right.token, SECRETS, NOW), true);
  });

  it("refuses everything when the admin page isn't configured", async () => {
    const limiter = fakeLimiter();
    const result = await attemptLogin({ password: "x", ip }, { secrets: { error: "missing" }, hit: limiter.hit, nowMs: NOW });
    assert.equal(result.ok ? null : result.error, "not_configured");
    assert.equal(limiter.counts.size, 0);
  });

  it("refuses even the right password once an IP used its attempts", async () => {
    const limiter = fakeLimiter();
    const { limit } = GAME_CONFIG.rateLimits.adminLogin;
    for (let i = 0; i < limit; i++) {
      const r = await attemptLogin({ password: "guess", ip }, { secrets: SECRETS, hit: limiter.hit, nowMs: NOW });
      assert.equal(r.ok ? null : r.error, "wrong_password");
    }
    const blocked = await attemptLogin({ password: SECRETS.password, ip }, { secrets: SECRETS, hit: limiter.hit, nowMs: NOW });
    assert.equal(blocked.ok ? null : blocked.error, "rate_limited");
    const otherIp = await attemptLogin({ password: SECRETS.password, ip: "198.51.100.1" }, { secrets: SECRETS, hit: limiter.hit, nowMs: NOW });
    assert.ok(otherIp.ok, "another address still has its attempts");
  });

  it("limits every address together too", async () => {
    const limiter = fakeLimiter();
    const { limit } = GAME_CONFIG.rateLimits.adminLoginGlobal;
    for (let i = 0; i < limit; i++) {
      await attemptLogin({ password: "guess", ip: `10.0.0.${i}` }, { secrets: SECRETS, hit: limiter.hit, nowMs: NOW });
    }
    const blocked = await attemptLogin({ password: SECRETS.password, ip: "10.1.1.1" }, { secrets: SECRETS, hit: limiter.hit, nowMs: NOW });
    assert.equal(blocked.ok ? null : blocked.error, "rate_limited");
  });
});
