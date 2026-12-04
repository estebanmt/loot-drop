/** Site-wide constants shared by the layout, metadata and (later) the share text. */
export const SITE_NAME = "Loot Drop";

/** Default locale (D11). English is offered as an alternative from step 9. */
export const DEFAULT_LOCALE = "es-CL";

/** Game data comes from IGDB; the footer must credit it (spec §12). */
export const IGDB_CREDIT = {
  label: "IGDB",
  url: "https://www.igdb.com",
} as const;

/** Text of the footer credit, e.g. "Datos de juegos: IGDB". */
export function dataCreditText(prefix: string): string {
  return `${prefix} ${IGDB_CREDIT.label}`;
}
