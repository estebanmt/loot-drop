/** The client's address as Vercel reports it (first `x-forwarded-for` hop), for rate-limit keys. */
export function clientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || headers.get("x-real-ip") || "unknown";
}
