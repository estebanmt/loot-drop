"use client";

import { useRouter } from "next/navigation";
import { useCallback, useTransition } from "react";

import { LOCALE_COOKIE } from "@/i18n/locale";
import { LOCALES, type Locale } from "@/lib/site";

export const LOCALE_LABELS: Record<Locale, string> = { "es-CL": "ES", en: "EN" };

/** Keeps the choice for a year. */
function writeLocaleCookie(locale: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=31536000; samesite=lax`;
}

/**
 * Switching the language (D11): stores the choice in the cookie for a year and re-renders the page on the server.
 * `pending` is true until the new words have arrived.
 */
export function useLocaleChoice() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const choose = useCallback(
    (next: Locale) => {
      writeLocaleCookie(next);
      startTransition(() => router.refresh());
    },
    [router],
  );
  return { choose, pending };
}

/** The site header's language switch (every page but the home, which draws its own: `src/components/home`). */
export function LocaleSwitch({ locale, label }: { locale: Locale; label: string }) {
  const { choose, pending } = useLocaleChoice();
  return (
    <div role="group" aria-label={label} className={`flex gap-1 text-xs ${pending ? "opacity-60" : ""}`}>
      {LOCALES.map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => choose(l)}
          aria-pressed={l === locale}
          data-testid={`locale-${l}`}
          className={`rounded px-2 py-1 ${l === locale ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"}`}
        >
          {LOCALE_LABELS[l]}
        </button>
      ))}
    </div>
  );
}
