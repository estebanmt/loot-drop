"use client";

import { useEffect } from "react";

import { NoticeScreen, primaryAction, secondaryAction } from "@/components/game/notice-screen";
import { ERROR_PAGE } from "@/i18n/error-page";
import { usePageLocale } from "@/i18n/locale-context";

/**
 * An unexpected error while rendering a page (PLAN.md step 26): a stuck chest, "try again" and the way home, in the
 * page's language (from the root layout, `LocaleProvider`). The error's details stay in the server log (its digest).
 */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const words = ERROR_PAGE[usePageLocale()];
  return (
    <NoticeScreen
      testId="error-page"
      art="chest"
      artLabel={words.errorArt}
      title={words.errorTitle}
      actions={
        <>
          <button type="button" onClick={() => retry()} className={primaryAction}>
            {words.retry}
          </button>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a full load: the page that failed may hold broken state */}
          <a href="/" className={secondaryAction}>
            {words.home}
          </a>
        </>
      }
    >
      <p>{words.errorBody}</p>
    </NoticeScreen>
  );
}
