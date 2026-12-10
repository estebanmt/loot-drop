/** Site-wide constants shared by the layout, metadata and (later) the share text. */
export const SITE_NAME = "Loot Drop";

/** Languages Loot Drop speaks (D11): Chilean Spanish by default, English as the alternative (step 9). */
export const LOCALES = ["es-CL", "en"] as const;
export type Locale = (typeof LOCALES)[number];

/** Default locale (D11). */
export const DEFAULT_LOCALE: Locale = "es-CL";

/** Game data comes from IGDB; the footer must credit it (spec §12). */
export const IGDB_CREDIT = {
  label: "IGDB",
  url: "https://www.igdb.com",
} as const;

/** Text of the footer credit, e.g. "Datos de juegos: IGDB". */
export function dataCreditText(prefix: string): string {
  return `${prefix} ${IGDB_CREDIT.label}`;
}

/**
 * The site's address, for absolute URLs in metadata (Open Graph): `NEXT_PUBLIC_SITE_URL` if set, otherwise the
 * production address Vercel provides, otherwise the local dev server.
 */
export function siteUrl(env: Partial<Record<string, string>> = process.env): string {
  if (env.NEXT_PUBLIC_SITE_URL) return env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  if (env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return `http://localhost:${env.PORT ?? 3000}`;
}
