import type { Locale } from "@/lib/site";

import { en } from "./en";
import { esCL, type Dictionary } from "./es-CL";

export type { Dictionary };
export { format } from "./format";
export { isLocale, LOCALE_COOKIE, localeFrom, localeFromCookies } from "./locale";

const DICTIONARIES: Record<Locale, Dictionary> = { "es-CL": esCL, en };

export const dictionary = (locale: Locale): Dictionary => DICTIONARIES[locale];
