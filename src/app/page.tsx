import { Countdown } from "@/components/game/countdown";
import { DevBar } from "@/components/game/dev-bar";
import { HomeModes } from "@/components/game/home-modes";
import { StatsButton } from "@/components/game/stats-modal";
import { GAME_MODES } from "@/config/game";
import { dictionary, format } from "@/i18n";
import { getLocale } from "@/i18n/server";
import { devToolsEnabled } from "@/lib/dev/guard";
import { pageDate } from "@/lib/dev/page-date";
import { puzzleNumber } from "@/lib/puzzles/day";
import { SITE_NAME } from "@/lib/site";

/** Plain home (PLAN.md step 9): the puzzle number, the countdown, both modes and today's results. */
export default async function HomePage(props: PageProps<"/">) {
  const locale = await getLocale();
  const dict = dictionary(locale);
  const { date, today, query } = pageDate((await props.searchParams).date);
  return (
    <>
      {devToolsEnabled() && <DevBar date={date} today={today} modes={GAME_MODES} dict={dict} locale={locale} />}
      <main className="flex flex-1 flex-col items-center justify-center gap-5 p-6 text-center">
        <div className="space-y-1">
          <h1 className="text-4xl font-semibold tracking-tight">{SITE_NAME}</h1>
          <p className="text-muted-foreground">{dict.home.tagline}</p>
        </div>
        <p className="text-sm">
          <span data-testid="puzzle-number">{format(dict.home.puzzleNumber, { number: puzzleNumber(date) })}</span>
          <span className="text-muted-foreground"> · </span>
          <span className="text-muted-foreground">
            <Countdown template={dict.home.nextPuzzle} />
          </span>
        </p>
        <HomeModes date={date} dict={dict} query={query} />
        <StatsButton today={today} locale={locale} dict={dict} />
      </main>
    </>
  );
}
