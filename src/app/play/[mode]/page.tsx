import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { DevBarSlot } from "@/components/game/dev-bar-slot";
import { PuzzleUnavailable } from "@/components/game/puzzle-unavailable";
import { RunFlow } from "@/components/game/run-flow";
import { StatsButton } from "@/components/game/stats-modal";
import { GAME_MODES, type GameMode } from "@/config/game";
import { dictionary, format } from "@/i18n";
import { getLocale } from "@/i18n/server";
import { isMode } from "@/lib/api/http";
import { pageDate } from "@/lib/dev/page-date";
import { RunRuleError } from "@/lib/runs/rules";
import { getPublicPuzzle } from "@/lib/runs/service";
import { SITE_NAME } from "@/lib/site";

export async function generateMetadata(props: PageProps<"/play/[mode]">): Promise<Metadata> {
  const { mode } = await props.params;
  const dict = dictionary(await getLocale());
  return { title: `${isMode(mode) ? dict.common[mode] : dict.errors.unavailableTitle} · ${SITE_NAME}` };
}

/** A run of today's puzzle in one mode (PLAN.md step 9). The puzzle's public part comes from the server. */
export default async function PlayPage(props: PageProps<"/play/[mode]">) {
  const { mode } = await props.params;
  if (!isMode(mode)) notFound();
  const locale = await getLocale();
  const dict = dictionary(locale);
  const { date, today, overridden, refused, query } = pageDate((await props.searchParams).date);
  const otherMode = GAME_MODES.find((m) => m !== mode) as GameMode;
  if (refused) return <PuzzleUnavailable state={{ reason: "date", mode }} dict={dict} />;

  let puzzle = null;
  try {
    puzzle = await getPublicPuzzle(date, mode);
  } catch (error) {
    if (!(error instanceof RunRuleError && error.code === "no_puzzle")) throw error;
  }
  if (!puzzle) {
    return (
      <>
        <DevBarSlot date={date} today={today} modes={[mode]} dict={dict} locale={locale} />
        <PuzzleUnavailable state={{ reason: "missing", mode }} dict={dict} homeHref={`/${query}`} />
      </>
    );
  }

  return (
    <>
      <DevBarSlot date={date} today={today} modes={[mode]} dict={dict} locale={locale} />
      <main className="mx-auto w-full max-w-5xl flex-1 space-y-4 p-4">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-sm text-muted-foreground">
            {dict.common[mode]}
            {" · "}
            {format(dict.home.puzzleNumber, { number: puzzle.number })}
          </h1>
          <StatsButton today={date} locale={locale} dict={dict} initialMode={mode} />
        </div>
        <RunFlow
          puzzle={puzzle}
          date={date}
          locale={locale}
          dict={dict}
          sendDate={overridden}
          homeHref={`/${query}`}
          otherModeHref={`/play/${otherMode}${query}`}
        />
      </main>
    </>
  );
}
