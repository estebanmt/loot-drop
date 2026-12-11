import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";

import { clientIp } from "@/lib/rate-limit/client-key";
import { hitDbLimit } from "@/lib/rate-limit/db";

import { adminSecrets, attemptLogin, SESSION_COOKIE, verifySessionToken, type LoginResult } from "./auth";
import { AdminError } from "./rules";

/**
 * The admin session in the request's cookies (Next's `cookies()`). Pages call `requireAdminPage`; every server
 * action calls `requireAdmin` first, since actions are reachable by a plain POST (Next's data security guide).
 */

/** The cookie only goes to the admin pages, never to the game's API, and only over HTTPS in production. */
const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict",
  path: "/admin",
} as const;

export async function isAdmin(): Promise<boolean> {
  const secrets = adminSecrets();
  if ("error" in secrets) return false;
  return verifySessionToken((await cookies()).get(SESSION_COOKIE)?.value, secrets);
}

/** For pages: sends anyone without a valid session to the login page. */
export async function requireAdminPage(): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
}

/** For server actions: refuses without a valid session. */
export async function requireAdmin(): Promise<void> {
  if (!(await isAdmin())) throw new AdminError("unauthorized", "Your admin session has expired: log in again.");
}

export async function logIn(password: string): Promise<LoginResult> {
  const result = await attemptLogin(
    { password, ip: clientIp(await headers()) },
    { secrets: adminSecrets(), hit: (key, limit) => hitDbLimit(key, limit) },
  );
  if (result.ok) {
    (await cookies()).set(SESSION_COOKIE, result.token, { ...COOKIE_OPTIONS, expires: new Date(result.expiresAt) });
  }
  return result;
}

export async function logOut(): Promise<void> {
  (await cookies()).set(SESSION_COOKIE, "", { ...COOKIE_OPTIONS, maxAge: 0 });
}

/** Whether the admin page can be used on this server at all (both variables set and long enough). */
export const adminConfigError = (): string | null => {
  const secrets = adminSecrets();
  return "error" in secrets ? secrets.error : null;
};
