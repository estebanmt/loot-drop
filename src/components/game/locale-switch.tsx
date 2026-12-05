"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

import { LOCALE_COOKIE } from "@/i18n";
import { LOCALES, type Locale } from "@/lib/site";

const LABELS: Record<Locale, string> = { "es-CL": "ES", en: "EN" };

/** Keeps the choice for a year. */
function writeLocaleCookie(locale: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=31536000; samesite=lax`;
}

/** Switches the language: stores it in the cookie for a year and re-renders the page on the server (D11). */
export function LocaleSwitch({ locale, label }: { locale: Locale; label: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const choose = (next: Locale) => {
    writeLocaleCookie(next);
    startTransition(() => router.refresh());
  };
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
          {LABELS[l]}
        </button>
      ))}
    </div>
  );
}
