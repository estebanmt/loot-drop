import { DEFAULT_LOCALE, LOCALES, type Locale } from "@/lib/site";

import { en } from "./en";
import { esCL, type Dictionary } from "./es-CL";

export type { Dictionary };

/** The cookie that keeps the chosen language (D11). Read on the server, written by the language switch. */
export const LOCALE_COOKIE = "loot-drop-locale";

const DICTIONARIES: Record<Locale, Dictionary> = { "es-CL": esCL, en };

export const isLocale = (value: unknown): value is Locale => LOCALES.includes(value as Locale);

/** The locale a cookie value asks for, or the default (es-CL). */
export const localeFrom = (value: string | undefined | null): Locale => (isLocale(value) ? value : DEFAULT_LOCALE);

export const dictionary = (locale: Locale): Dictionary => DICTIONARIES[locale];

/** Fills `{name}` placeholders: `format("Sala {room}", { room: 3 })` → "Sala 3". Unknown names stay as written. */
export function format(template: string, values: Record<string, string | number> = {}): string {
  return template.replace(/\{(\w+)\}/g, (match, name: string) => (name in values ? String(values[name]) : match));
}
