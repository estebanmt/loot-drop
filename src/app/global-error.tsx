"use client";

import { useEffect, useSyncExternalStore } from "react";

import { NoticeScreen, primaryAction, secondaryAction } from "@/components/game/notice-screen";
import { ERROR_PAGE } from "@/i18n/error-page";
import { localeFrom, localeFromCookies } from "@/i18n/locale";
import { SITE_NAME } from "@/lib/site";

import { pixelFont } from "./fonts";
import "./globals.css";

/**
 * The language cookie, read in the browser: this page replaces the root layout, which normally reads it. The server's
 * render (no `document`) uses the default; the browser's render switches to the cookie's language.
 */
const subscribe = () => () => {};
function useCookieLocale() {
  return useSyncExternalStore(subscribe, () => localeFromCookies(document.cookie), () => localeFrom(null));
}

/** An error in the root layout itself (PLAN.md step 26): its own document, the same stuck chest. */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const locale = useCookieLocale();
  const words = ERROR_PAGE[locale];
  return (
    <html lang={locale} className={`${pixelFont.variable} dark h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-[#120e19]">
        <title>{`${words.errorTitle} · ${SITE_NAME}`}</title>
        <NoticeScreen
          testId="global-error"
          art="chest"
          artLabel={words.errorArt}
          title={words.errorTitle}
          actions={
            <>
              <button type="button" onClick={() => retry()} className={primaryAction}>
                {words.retry}
              </button>
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a full load: the root layout itself failed */}
              <a href="/" className={secondaryAction}>
                {words.home}
              </a>
            </>
          }
        >
          <p>{words.errorBody}</p>
        </NoticeScreen>
      </body>
    </html>
  );
}
