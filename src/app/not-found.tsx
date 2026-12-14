import type { Metadata } from "next";
import Link from "next/link";

import { NoticeScreen, primaryAction } from "@/components/game/notice-screen";
import { dictionary } from "@/i18n";
import { getLocale } from "@/i18n/server";
import { SITE_NAME } from "@/lib/site";

export async function generateMetadata(): Promise<Metadata> {
  const dict = dictionary(await getLocale());
  return { title: `${dict.errors.notFoundTitle} · ${SITE_NAME}`, robots: { index: false } };
}

/** Any unknown address, and every `notFound()` outside the play page (dev pages in production too): a closed door. */
export default async function NotFound() {
  const dict = dictionary(await getLocale());
  return (
    <NoticeScreen
      testId="not-found"
      art="door"
      artLabel={dict.errors.notFoundArt}
      title={dict.errors.notFoundTitle}
      actions={
        <Link href="/" className={primaryAction}>
          {dict.errors.home}
        </Link>
      }
    >
      <p>{dict.errors.notFoundBody}</p>
    </NoticeScreen>
  );
}
