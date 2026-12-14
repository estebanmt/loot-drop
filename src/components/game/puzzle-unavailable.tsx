import Link from "next/link";

import { GAME_MODES, type GameMode } from "@/config/game";
import { format, type Dictionary } from "@/i18n";

import { NoticeScreen, primaryAction, secondaryAction } from "./notice-screen";

/**
 * "Puzzle no disponible" (PLAN.md step 26): today's puzzle isn't ready (`missing`), the address names no mode
 * (`mode`), it asks for another day than today (`date`, deployed builds only play today), or the day ended while the
 * run was open (`over`).
 */
export type Unavailable = { reason: "missing" | "over"; mode: GameMode } | { reason: "mode" } | { reason: "date"; mode: GameMode };

export function PuzzleUnavailable({ state, dict, homeHref = "/", as = "main" }: { state: Unavailable; dict: Dictionary; homeHref?: string; as?: "main" | "div" }) {
  const home = (
    <Link href={homeHref} className={state.reason === "mode" ? secondaryAction : primaryAction}>
      {dict.errors.home}
    </Link>
  );
  if (state.reason === "mode") {
    return (
      <NoticeScreen as={as} testId="puzzle-unavailable" art="door" artLabel={dict.errors.notFoundArt} title={dict.errors.unavailableTitle} actions={
        <>
          {GAME_MODES.map((m) => (
            <Link key={m} href={`/play/${m}`} className={primaryAction}>
              {format(dict.errors.playMode, { mode: dict.common[m] })}
            </Link>
          ))}
          {home}
        </>
      }>
        <p data-reason="mode">{dict.errors.badMode}</p>
      </NoticeScreen>
    );
  }
  const today = (
    // A full load: the page must fetch today's puzzle again.
    <a href={`/play/${state.mode}`} className={primaryAction}>
      {dict.errors.playToday}
    </a>
  );
  const text =
    state.reason === "missing" ? format(dict.run.noPuzzle, { mode: dict.common[state.mode] }) : state.reason === "date" ? dict.errors.dateNotAllowed : dict.errors.dayOver;
  const title = state.reason === "over" ? dict.errors.dayOverTitle : dict.errors.unavailableTitle;
  return (
    <NoticeScreen as={as} testId="puzzle-unavailable" art="door" artLabel={dict.errors.notFoundArt} title={title} actions={state.reason === "missing" ? home : <>{today}{home}</>}>
      <p data-reason={state.reason}>{text}</p>
    </NoticeScreen>
  );
}
