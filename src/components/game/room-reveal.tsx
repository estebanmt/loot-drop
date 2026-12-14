"use client";

import { ItemIcon } from "@/components/scene/item-icon";
import { TIER_COLORS } from "@/components/scene/colors";
import { TierPips, tierRank } from "@/components/scene/tier-pips";
import { format } from "@/i18n/format";
import type { Dictionary } from "@/i18n";
import { tierLabel } from "@/lib/items/names";
import type { ResultRoom, RevealGame } from "@/lib/runs/result";
import type { Locale } from "@/lib/site";

import { ReportAnswer, type ReportFn } from "./report-answer";
import { anim, itemLabel, TIER_HEX, TierTag } from "./result-parts";

/** A room's reveal on the result screen (spec §8, DECISIONS L6): the player's answer, then the day's answers. */

/** The player's answer to a room: the game (after any wrong guess), the wrong guesses struck through, or the timeout. */
export function AnswerLine({ room, dict, onLight = false }: { room: ResultRoom; dict: Dictionary; onLight?: boolean }) {
  const muted = onLight ? "text-[#6b5a45]" : "text-white/60";
  if (room.status === "timeout") return <span className={muted}>{dict.result.noAnswer}</span>;
  const misses = room.misses.map((g, i) => (
    <span key={g.gameId}>
      {i > 0 && <span className={muted}> → </span>}
      <s className={onLight ? "text-[#8f2d3a]" : "text-red-300"}>{g.name}</s>
    </span>
  ));
  if (!room.answer) {
    return (
      <span>
        <span className={muted}>{dict.result.yourGuess}: </span>
        {misses}
      </span>
    );
  }
  return (
    <span>
      <span className={muted}>{dict.result.yourAnswer}: </span>
      {misses}
      {misses.length > 0 && <span className={muted}> → </span>}
      <b className={onLight ? "" : "text-white"}>{room.answer.name}</b>
    </span>
  );
}

/** The 3 most common and 3 of the rarest valid answers, each in its tier's colour; the player's own answer marked. */
export function RevealLists({ room, locale, dict, onLight = false, columns = true }: { room: ResultRoom; locale: Locale; dict: Dictionary; onLight?: boolean; columns?: boolean }) {
  const mine = room.answer?.gameId ?? null;
  const list = (title: string, games: RevealGame[], kind: string) => (
    <div className="min-w-0 space-y-0.5" data-testid={`reveal-${kind}`}>
      <p className={`text-[10px] tracking-wide uppercase ${onLight ? "text-[#6b5a45]" : "text-white/50"}`}>{title}</p>
      <ol className="space-y-0.5">
        {games.map((g) => (
          <li key={g.gameId} className="flex items-start gap-1.5 text-xs leading-4" data-game-id={g.gameId} data-tier={g.tier} data-mine={g.gameId === mine}>
            <TierPips
              tier={g.tier}
              pixel={2}
              className="mt-[7px] shrink-0"
              label={format(dict.a11y.tierRank, { tier: tierLabel(g.tier, locale), rank: tierRank(g.tier) })}
              {...(onLight ? { lit: TIER_COLORS[g.tier].dark, unlit: "rgba(20,16,31,0.2)" } : {})}
            />
            <span className={g.gameId === mine ? "font-semibold underline decoration-2 underline-offset-2" : ""} style={{ color: onLight ? TIER_COLORS[g.tier].dark : TIER_HEX[g.tier] }}>
              {g.name}
              {g.gameId === mine && <span className={onLight ? "text-[#14101f]" : "text-white"}> · {dict.result.youFound}</span>}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
  return (
    <div className={columns ? "grid grid-cols-2 gap-3" : "space-y-2"}>
      {list(dict.result.mostCommon, room.reveal.common, "common")}
      {list(dict.result.rarest, room.reveal.rarest, "rarest")}
    </div>
  );
}

/** "Creo que era correcta" for each of the room's wrong guesses. */
export function ReportButtons({ room, dict, onReport, onLight = false }: { room: ResultRoom; dict: Dictionary; onReport: ReportFn; onLight?: boolean }) {
  if (room.misses.length === 0) return null;
  return (
    // The buttons change their words when a report is sent: the region says so to screen readers.
    <div className="flex flex-col items-start gap-1" aria-live="polite">
      {room.misses.map((m) => (
        <ReportAnswer key={m.gameId} room={room.room} miss={m} named={room.misses.length > 1} dict={dict} onReport={onReport} onLight={onLight} />
      ))}
    </div>
  );
}

/** A room's row: number, item, category, tier and GS; it opens to the answer, the reveal and the report buttons. */
export function RoomRow({ room, locale, dict, reduced, at, onReport }: { room: ResultRoom; locale: Locale; dict: Dictionary; reduced: boolean; at: number; onReport: ReportFn }) {
  const a = anim("rise", at, reduced);
  return (
    <details className={`group rounded-md border border-white/10 bg-white/[0.03] open:bg-white/[0.06] ${a.className}`} style={a.style} data-testid="result-room" data-room={room.room} data-status={room.status}>
      <summary className="flex cursor-pointer list-none items-center gap-2 px-2 py-1.5 [&::-webkit-details-marker]:hidden">
        <span className="w-4 shrink-0 text-center font-pixel-art text-[9px] text-white/50">{room.room}</span>
        <ItemIcon slot={room.slot} tier={room.tier} pixel={2} label={itemLabel(room, locale, dict)} pips />
        <span className="min-w-0 flex-1 truncate text-xs text-white/80">{room.category[locale]}</span>
        <TierTag tier={room.tier} locale={locale} dict={dict} gs={room.gs} />
        <span className="text-white/40 transition-transform group-open:rotate-90" aria-hidden>
          ›
        </span>
      </summary>
      <div className="space-y-2 border-t border-white/10 px-2 py-2 text-xs">
        <p className="text-white/80">{room.category[locale]}</p>
        <p data-testid="result-answer">
          <AnswerLine room={room} dict={dict} />
        </p>
        <RevealLists room={room} locale={locale} dict={dict} />
        <ReportButtons room={room} dict={dict} onReport={onReport} />
      </div>
    </details>
  );
}
