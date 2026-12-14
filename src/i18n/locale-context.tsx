"use client";

import { createContext, useContext, type ReactNode } from "react";

import { DEFAULT_LOCALE, type Locale } from "@/lib/site";

/**
 * The page's language for client components that get no props from a page: the error boundary (`app/error.tsx`),
 * which Next renders with only the error. Provided by the root layout from the language cookie.
 */
const LocaleContext = createContext<Locale>(DEFAULT_LOCALE);

export function LocaleProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <LocaleContext value={locale}>{children}</LocaleContext>;
}

export const usePageLocale = () => useContext(LocaleContext);
