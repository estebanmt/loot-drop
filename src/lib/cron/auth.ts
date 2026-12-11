import { createHash, timingSafeEqual } from "node:crypto";

import { GAME_CONFIG } from "@/config/game";

/**
 * Who may run the nightly job (PLAN.md step 24): Vercel Cron sends `Authorization: Bearer $CRON_SECRET` with every
 * scheduled request, and you can send the same header by hand. Without a secret of at least
 * `GAME_CONFIG.cron.minSecretLength` characters the job is disabled.
 */
export type CronAuth = "ok" | "disabled" | "unauthorized";

export function cronAuth(
  header: string | null | undefined,
  secret: string | undefined = process.env.CRON_SECRET,
  minLength: number = GAME_CONFIG.cron.minSecretLength,
): CronAuth {
  if (!secret || secret.length < minLength) return "disabled";
  if (!header) return "unauthorized";
  // Hashing first gives equal lengths, so the comparison takes the same time whatever was sent.
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(header), digest(`Bearer ${secret}`)) ? "ok" : "unauthorized";
}
