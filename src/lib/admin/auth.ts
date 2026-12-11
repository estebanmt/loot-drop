import { createHash, createHmac, timingSafeEqual } from "node:crypto";

import { GAME_CONFIG } from "@/config/game";

/**
 * Admin login (PLAN.md step 23): one shared password (`ADMIN_PASSWORD`) and a signed session cookie
 * (`ADMIN_SESSION_SECRET`). No database, no cookies here: `session.ts` reads and writes them.
 *
 * A token is `<expiry ms>.<signature>`, the signature an HMAC-SHA256 (base64url) over the expiry and a hash of the
 * password, keyed by the secret. Changing either variable therefore logs every session out.
 */

const ADMIN = GAME_CONFIG.admin;
export const SESSION_COOKIE = "loot_drop_admin";
export const SESSION_MS = ADMIN.sessionHours * 3_600_000;

export interface AdminSecrets {
  password: string;
  secret: string;
}

/** The admin's secrets, or why the admin page is disabled (missing or too short: never a usable default). */
export function adminSecrets(env: Readonly<Record<string, string | undefined>> = process.env): AdminSecrets | { error: string } {
  const password = env.ADMIN_PASSWORD ?? "";
  const secret = env.ADMIN_SESSION_SECRET ?? "";
  if (password.length < ADMIN.minPasswordLength) {
    return { error: `ADMIN_PASSWORD is missing or shorter than ${ADMIN.minPasswordLength} characters` };
  }
  if (secret.length < ADMIN.minSecretLength) {
    return { error: `ADMIN_SESSION_SECRET is missing or shorter than ${ADMIN.minSecretLength} characters` };
  }
  return { password, secret };
}

const sha256 = (value: string) => createHash("sha256").update(value, "utf8").digest();

function signature(expiresAt: number, { password, secret }: AdminSecrets): string {
  return createHmac("sha256", secret)
    .update(`loot-drop-admin.v1.${expiresAt}.`)
    .update(sha256(password))
    .digest("base64url");
}

/** Compared in constant time (both sides hashed first, so lengths never leak). */
export function passwordMatches(input: string, secrets: AdminSecrets): boolean {
  return timingSafeEqual(sha256(input), sha256(secrets.password));
}

export function createSessionToken(secrets: AdminSecrets, nowMs: number = Date.now()): { token: string; expiresAt: number } {
  const expiresAt = nowMs + SESSION_MS;
  return { token: `${expiresAt}.${signature(expiresAt, secrets)}`, expiresAt };
}

/**
 * Whether a cookie value is a session that this password and secret signed and that hasn't expired. A token
 * whose expiry lies further ahead than a fresh login's is refused too.
 */
export function verifySessionToken(token: string | undefined, secrets: AdminSecrets, nowMs: number = Date.now()): boolean {
  if (!token) return false;
  const match = /^(\d{1,16})\.([A-Za-z0-9_-]{43})$/.exec(token);
  if (!match) return false;
  const expiresAt = Number(match[1]);
  if (!Number.isSafeInteger(expiresAt) || expiresAt <= nowMs || expiresAt > nowMs + SESSION_MS) return false;
  const expected = Buffer.from(signature(expiresAt, secrets));
  const given = Buffer.from(match[2]);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export type LoginResult =
  | { ok: true; token: string; expiresAt: number }
  | { ok: false; error: "not_configured" | "rate_limited" | "wrong_password"; message: string };

/**
 * One login attempt. Every attempt counts against the limits before the password is checked, so once the limit
 * is reached even the right password is refused until the window ends. `hit(key, limit)` counts a request and says
 * whether it is within the limit (`hitDbLimit` in the app).
 */
export async function attemptLogin(
  input: { password: string; ip: string },
  deps: {
    secrets: AdminSecrets | { error: string };
    hit: (key: string, limit: { limit: number; windowSeconds: number }) => Promise<boolean>;
    nowMs?: number;
  },
): Promise<LoginResult> {
  const { secrets } = deps;
  if ("error" in secrets) return { ok: false, error: "not_configured", message: "The admin page isn't configured on this server." };
  const { adminLogin, adminLoginGlobal } = GAME_CONFIG.rateLimits;
  const [ip, all] = await Promise.all([deps.hit(`admin-login:ip:${input.ip}`, adminLogin), deps.hit("admin-login:all", adminLoginGlobal)]);
  if (!ip || !all) {
    return { ok: false, error: "rate_limited", message: "Too many login attempts. Wait a few minutes and try again." };
  }
  if (!passwordMatches(input.password, secrets)) return { ok: false, error: "wrong_password", message: "Wrong password." };
  return { ok: true, ...createSessionToken(secrets, deps.nowMs) };
}
