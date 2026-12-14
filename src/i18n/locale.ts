import { DEFAULT_LOCALE, LOCALES, type Locale } from "@/lib/site";

/**
 * Locale helpers with no dictionary attached, so the error pages can use them without shipping both dictionaries to
 * every page (step 26). `@/i18n` re-exports them.
 */

/** The cookie that keeps the chosen language (D11). Read on the server, written by the language switch. */
export const LOCALE_COOKIE = "loot-drop-locale";

export const isLocale = (value: unknown): value is Locale => LOCALES.includes(value as Locale);

/** The locale a cookie value asks for, or the default (es-CL). */
export const localeFrom = (value: string | undefined | null): Locale => (isLocale(value) ? value : DEFAULT_LOCALE);

/** The locale in a `document.cookie` string (the pages that render without the root layout, `global-error.tsx`). */
export function localeFromCookies(cookieString: string): Locale {
  const match = cookieString.split(/;\s*/).find((c) => c.startsWith(`${LOCALE_COOKIE}=`));
  return localeFrom(match?.slice(LOCALE_COOKIE.length + 1));
}
