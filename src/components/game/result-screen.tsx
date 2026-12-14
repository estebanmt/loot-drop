"use client";

import { useSyncExternalStore } from "react";

import { BOSS_DESIGNS } from "@/components/scene/bosses";
import { GAME_CONFIG } from "@/config/game";
import { format } from "@/i18n/format";
import type { Dictionary } from "@/i18n";
import { buildShareText } from "@/lib/share/share-text";
import type { Locale } from "@/lib/site";
import { useViewportBox } from "@/lib/viewport/use-viewport-box";

import { CharacterSheet } from "./character-sheet";
import type { ReportFn } from "./report-answer";
import { animated, anim, BLOOD, GOLD, GsMeter, NextLinks, outcomeText, SharePreview } from "./result-parts";
import type { ResultModel } from "./result-model";
import { RoomRow } from "./room-reveal";
import { ShareButton } from "./share-button";

const R = GAME_CONFIG.result;
const subscribeNever = () => () => {};

/**
 * The result screen (spec §8, DECISIONS L6: layout A, the character sheet). On top the outcome and the day's boss,
 * then GS against the requirement and the sheet: the adventurer wearing the seven items. A row per room opens to its
 * reveal. Phones: one column, sheet, then sharing, then the rooms. From 768 px wide (as the room screen, L2): two
 * columns, the sheet on the left, the rooms and sharing on the right.
 */
export function ResultScreen({
  r,
  locale,
  dict,
  reduced,
  otherModeHref,
  onReport,
  site,
}: {
  r: ResultModel;
  locale: Locale;
  dict: Dictionary;
  reduced: boolean;
  otherModeHref: string;
  onReport: ReportFn;
  /** The address the share text ends with; the page's own host by default. */
  site?: string;
}) {
  const box = useViewportBox();
  const wide = box.width >= GAME_CONFIG.ui.wideLayoutFromPx;
  const host = useSyncExternalStore(subscribeNever, () => window.location.host, () => "");
  const share = buildShareText({ puzzleNumber: r.puzzleNumber, date: r.date, mode: r.mode, rooms: r.rooms.map((x) => x.tier), locale, site: site ?? (host || "loot-drop") });
  const banner = anim("drop", R.bannerAtMs, reduced);

  const sheet = (
    <section className="space-y-3" aria-label={dict.result.sheet}>
      <div
        className={`rounded-md border-2 px-3 py-2 text-center ${banner.className}`}
        style={{ ...banner.style, borderColor: r.won ? GOLD : BLOOD, background: r.won ? "#2a2110" : "#2a1014" }}
        data-testid="result-outcome"
        data-won={r.won}
      >
        <p className={`font-pixel-art ${wide ? "text-base" : "text-xs"} leading-snug text-balance`} style={{ color: r.won ? GOLD : BLOOD }}>
          {outcomeText(r.won, dict)}
        </p>
        <p className="mt-1 text-[11px] text-white/60">{format(dict.result.boss, { name: BOSS_DESIGNS[r.design].name[locale] })}</p>
      </div>
      <GsMeter r={r} dict={dict} reduced={reduced} />
      <CharacterSheet r={r} locale={locale} dict={dict} reduced={reduced} wide={wide} />
    </section>
  );

  const rows = (
    <section className="space-y-1.5" aria-label={dict.result.roomByRoom}>
      <h3 className="font-pixel-art text-[11px] text-white/80">{dict.result.roomByRoom}</h3>
      {r.rooms.map((room) => (
        <RoomRow key={room.room} room={room} locale={locale} dict={dict} reduced={reduced} at={R.rowsAtMs + (room.room - 1) * R.rowEveryMs} onReport={onReport} />
      ))}
    </section>
  );

  const shareBlock = (
    <section {...animated("space-y-2 rounded-md border border-white/15 p-3", "rise", R.shareAtMs, reduced)}>
      <SharePreview text={share} />
      <ShareButton text={share} label={dict.result.share} copiedLabel={dict.result.copied} className="w-full rounded-md bg-[#e0b04a] px-4 py-2.5 font-pixel-art text-xs text-[#14101f] hover:brightness-110" />
      <NextLinks r={r} dict={dict} otherModeHref={otherModeHref} className="pt-1 text-white/70" linkClassName="text-white underline underline-offset-4" />
    </section>
  );

  return (
    <div className="rounded-lg bg-[#14101f] p-3 text-white" data-testid="result" data-layout={wide ? "wide" : "phone"}>
      {wide ? (
        <div className="mx-auto grid max-w-5xl grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] gap-6">
          {sheet}
          <div className="space-y-4">
            {rows}
            {shareBlock}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {sheet}
          {shareBlock}
          {rows}
        </div>
      )}
    </div>
  );
}
