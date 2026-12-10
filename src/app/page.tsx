import type { Metadata } from "next";

import { DevBar } from "@/components/game/dev-bar";
import { Home } from "@/components/home/home";
import { GAME_MODES } from "@/config/game";
import { dictionary } from "@/i18n";
import { getLocale } from "@/i18n/server";
import { devToolsEnabled } from "@/lib/dev/guard";
import { pageDate } from "@/lib/dev/page-date";
import { puzzleNumber } from "@/lib/puzzles/day";
import { SITE_NAME } from "@/lib/site";

/** Open Graph locales (language_TERRITORY). */
const OG_LOCALE = { "es-CL": "es_CL", en: "en_US" } as const;

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const dict = dictionary(locale);
  const title = `${SITE_NAME} · ${dict.home.tagline}`;
  return {
    title: { absolute: SITE_NAME },
    description: dict.meta.description,
    alternates: { canonical: "/" },
    openGraph: {
      type: "website",
      url: "/",
      siteName: SITE_NAME,
      title,
      description: dict.meta.description,
      locale: OG_LOCALE[locale],
      alternateLocale: Object.entries(OG_LOCALE)
        .filter(([l]) => l !== locale)
        .map(([, og]) => og),
    },
    twitter: { card: "summary_large_image", title, description: dict.meta.description },
  };
}

/**
 * The home (PLAN.md step 21, DECISIONS L7): the camp by the castle, the puzzle number and the countdown on the
 * signpost, both modes with today's state, the stats and the language switch. It draws its own header and footer
 * (the site's are hidden here). The Open Graph image is `./opengraph-image.tsx`.
 */
export default async function HomePage(props: PageProps<"/">) {
  const locale = await getLocale();
  const dict = dictionary(locale);
  const { date, today, query } = pageDate((await props.searchParams).date);
  return (
    <>
      {devToolsEnabled() && <DevBar date={date} today={today} modes={GAME_MODES} dict={dict} locale={locale} />}
      <main className="flex flex-1 flex-col">
        <Home date={date} puzzleNumber={puzzleNumber(date)} query={query} locale={locale} dict={dict} />
      </main>
    </>
  );
}
