import { modeConfig, type GameMode } from "@/config/game";
import { format } from "@/i18n/format";
import type { Dictionary } from "@/i18n";
import type { ModeDay } from "@/lib/plays/mode-day";

/** The home's words for a mode's day (DECISIONS L7), shared with the home lab. */

/** The outcome in words, with its emoji (as on the result screen and in the share text). */
const outcome = (won: boolean, dict: Dictionary) => (won ? `${dict.result.won} ⚔️` : `${dict.result.lost} 💀`);

/** A mode's state today: not started, the room being played, or the GS and the outcome. */
export function statusText(day: ModeDay, dict: Dictionary): string {
  if (day.status === "fresh") return dict.home.fresh;
  if (day.status === "playing") return format(dict.home.playing, { room: day.room });
  return format(dict.home.done, { gs: day.gs, outcome: outcome(day.won, dict) });
}

/** What a mode's button says: enter, continue, or see the result. */
export const ctaText = (day: ModeDay, dict: Dictionary) => (day.status === "fresh" ? dict.home.enter : day.status === "playing" ? dict.home.continue : dict.home.seeResult);

/** A mode's one-line rules. */
export const hintText = (mode: "normal" | "hardcore", dict: Dictionary) => (mode === "normal" ? dict.home.normalHint : dict.home.hardcoreHint);

/** The short line on a mode's card: its room time and retries ("30 s · un reintento"). */
export const cardText = (mode: GameMode, dict: Dictionary) =>
  format(mode === "normal" ? dict.home.normalCard : dict.home.hardcoreCard, { seconds: modeConfig(mode).roomTimerSeconds });
