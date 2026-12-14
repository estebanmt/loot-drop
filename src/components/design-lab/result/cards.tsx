"use client";

import { ItemIcon } from "@/components/scene/item-icon";
import { SCENE } from "@/components/scene/room-background";
import { format } from "@/i18n/format";
import { slotLabel } from "@/lib/items/names";

import {
  anim,
  animated,
  AnswerLine,
  BLOOD,
  BossTableau,
  EMPTY_HEX,
  GOLD,
  GsMeter,
  ItemName,
  NextLinks,
  outcomeText,
  ReportButton,
  RevealLists,
  ShareAction,
  SharePreview,
  TIER_HEX,
  TierTag,
  useView,
  type LayoutProps,
} from "./shared";
import type { ResultRoom } from "./samples";

/**
 * Layout D, a card per room (PLAN.md step 18): the boss room as the fight ended (the adventurer, wearing the loot,
 * over the boss's dust, or fallen before it) with the outcome and the score, then seven cards in room order, each
 * with its item, category, answer and reveal, always open. On phones the share button stays docked at the bottom.
 */

/** The tableau's scale: the largest whole number that fits the width (L1: whole pixels only). */
const tableauPixel = (width: number, wide: boolean) => (wide ? 3 : Math.max(2, Math.floor((width - 24) / SCENE.width)));

export function CardsLayout(props: LayoutProps) {
  const { r, locale, reduced } = props;
  const { dict, copy, share, wide, width, bossName } = useView(props);
  const pixel = tableauPixel(width, wide);

  const hero = (
    <section {...animated("space-y-2", "fade", 0, reduced, 400)}>
      <div className="relative w-fit overflow-hidden rounded-md border-2" style={{ borderColor: r.won ? GOLD : BLOOD }}>
        <BossTableau r={r} locale={locale} pixel={pixel} className="block" />
        {/* On the floor strip, below the fighters and clear of the boss's health bar. */}
        <div {...animated("absolute inset-x-0 bottom-1 mx-auto w-fit max-w-[96%] rounded bg-black/75 px-3 py-1 text-center", "drop", 300, reduced)}>
          <p className="font-pixel-art text-[11px] leading-snug whitespace-nowrap" style={{ color: r.won ? GOLD : BLOOD }} data-testid="result-outcome" data-won={r.won}>
            {outcomeText(r.won, dict)}
          </p>
          <p className="mt-0.5 text-[10px] text-white/70">{format(dict.result.boss, { name: bossName })}</p>
        </div>
      </div>
      <div style={{ width: SCENE.width * pixel + 4 }} className="max-w-full">
        <GsMeter r={r} locale={locale} reduced={reduced} at={500} />
      </div>
    </section>
  );

  const cards = (
    <section className={wide ? "grid grid-cols-2 gap-3" : "space-y-2.5"} aria-label={dict.result.roomByRoom}>
      {r.rooms.map((room) => (
        <RoomCard key={room.room} room={room} props={props} at={700 + room.room * 90} />
      ))}
    </section>
  );

  const shareButton = <ShareAction text={share} dict={dict} className="w-full rounded-md bg-[#e0b04a] px-4 py-3 font-pixel-art text-xs text-[#14101f] hover:brightness-110" />;

  if (wide) {
    return (
      <div className="min-h-full bg-[#14101f] p-4 text-white" data-testid="result-layout-cards">
        <div className="mx-auto grid max-w-6xl grid-cols-[auto_minmax(0,1fr)] gap-6">
          <div className="sticky top-4 h-fit w-[340px] space-y-4">
            <p className="text-xs text-white/60">
              Loot Drop #{r.puzzleNumber} · {dict.common[r.mode]}
            </p>
            {hero}
            <div {...animated("space-y-2 rounded-md border border-white/15 p-3", "rise", 900, reduced)}>
              <SharePreview text={share} />
              {shareButton}
              <NextLinks r={r} locale={locale} className="text-white/70" linkClassName="text-white underline underline-offset-4" />
            </div>
          </div>
          <div className="space-y-2">
            <h3 className="font-pixel-art text-[11px] text-white/80">{dict.result.roomByRoom}</h3>
            {cards}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-full flex-col bg-[#14101f] text-white" data-testid="result-layout-cards">
      <div className="flex-1 space-y-4 p-3">
        <p className="text-xs text-white/60">
          Loot Drop #{r.puzzleNumber} · {dict.common[r.mode]}
        </p>
        {hero}
        <h3 className="font-pixel-art text-[11px] text-white/80">{dict.result.roomByRoom}</h3>
        {cards}
        <div className="space-y-2 rounded-md border border-white/15 p-3">
          <p className="text-[10px] tracking-wide text-white/50 uppercase">{copy.shareText}</p>
          <SharePreview text={share} />
        </div>
        <NextLinks r={r} locale={locale} className="text-white/70" linkClassName="text-white underline underline-offset-4" />
      </div>
      <div className="sticky bottom-0 border-t border-white/10 bg-[#14101f]/95 p-3 backdrop-blur" data-testid="cards-dock">
        {shareButton}
      </div>
    </div>
  );
}

function RoomCard({ room, props, at }: { room: ResultRoom; props: LayoutProps; at: number }) {
  const { locale, reduced } = props;
  const { dict, copy } = useView(props);
  const color = room.tier ? TIER_HEX[room.tier] : EMPTY_HEX;
  const a = anim("slide", at, reduced);
  return (
    <article
      className={`space-y-2 rounded-md border border-l-4 border-white/10 p-3 text-xs ${room.tier ? "bg-[#1d1729]" : "bg-[#17131f]"} ${a.className}`}
      style={{ ...a.style, borderLeftColor: color }}
      data-testid={`card-room-${room.room}`}
    >
      <div className="flex items-start gap-2">
        <ItemIcon slot={room.slot} tier={room.tier} glow={!!room.tier} pixel={3} label={room.itemName?.[locale] ?? `${slotLabel(room.slot, locale)}: ${dict.run.empty}`} className="shrink-0" />
        <div className="min-w-0 flex-1 space-y-0.5">
          <p className="text-[10px] text-white/50">
            {format(copy.room, { room: room.room })} · {slotLabel(room.slot, locale)}
          </p>
          <ItemName room={room} locale={locale} className="text-[13px] font-medium leading-tight" />
        </div>
        <TierTag tier={room.tier} locale={locale} gs={room.gs} />
      </div>
      <p className="text-white/80">{room.category[locale]}</p>
      <p>
        <AnswerLine room={room} dict={dict} />
      </p>
      <RevealLists room={room} locale={locale} dict={dict} />
      <ReportButton room={room} dict={dict} />
    </article>
  );
}
