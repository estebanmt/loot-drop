"use client";

import { ItemIcon } from "@/components/scene/item-icon";
import { format } from "@/i18n";
import { slotLabel, type Slot } from "@/lib/items/names";

import styles from "./result.module.css";
import {
  anim,
  animated,
  AnswerLine,
  Doll,
  EMPTY_HEX,
  GOLD,
  BLOOD,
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
 * Layout A, character sheet (PLAN.md step 18): the adventurer as a paper doll in the middle, the body's slots down
 * one side (helm, armour, gloves, boots, head to feet) and the hands' and neck's down the other (weapon, off-hand,
 * trinket), each with its item's name in its tier's colour. Below, room by room, each row opening to its reveal.
 */

const LEFT: Slot[] = ["helm", "chestArmour", "gloves", "boots"];
const RIGHT: Slot[] = ["weapon", "offHand", "trinket"];

export function SheetLayout(props: LayoutProps) {
  const { r, locale, reduced } = props;
  const { dict, copy, share, wide, bossName } = useView(props);
  const roomOf = (slot: Slot) => r.rooms.find((x) => x.slot === slot)!;

  const slotCard = (slot: Slot, side: "left" | "right") => {
    const room = roomOf(slot);
    const color = room.tier ? TIER_HEX[room.tier] : EMPTY_HEX;
    const a = anim("pop", 500 + (room.room - 1) * 110, reduced);
    return (
      <div key={slot} className={`flex min-w-0 flex-col gap-1 ${side === "left" ? "items-end text-right" : "items-start text-left"}`} data-testid={`sheet-slot-${slot}`}>
        <div className={`flex items-center gap-1.5 ${side === "left" ? "flex-row-reverse" : ""}`}>
          <span
            className={`grid shrink-0 place-items-center rounded-sm border-2 bg-[#14101f] ${a.className} ${room.tier ? "" : "border-dashed"}`}
            style={{ ...a.style, borderColor: color, ["--tier" as string]: color }}
          >
            <ItemIcon slot={slot} tier={room.tier} glow={!!room.tier} pixel={wide ? 3 : 2} label={room.itemName?.[locale] ?? `${slotLabel(slot, locale)}: ${dict.run.empty}`} />
          </span>
          <span className="text-[10px] leading-tight text-white/50">
            {slotLabel(slot, locale)}
            <br />
            <b className="tabular-nums" style={{ color }}>
              {room.gs} GS
            </b>
          </span>
        </div>
        <ItemName room={room} locale={locale} className={`${wide ? "text-sm" : "text-[11px]"} leading-tight`} />
      </div>
    );
  };

  const banner = anim("drop", 0, reduced);
  const sheet = (
    <section className="space-y-3" aria-label={copy.sheet}>
      <div className={`rounded-md border-2 px-3 py-2 text-center ${banner.className}`} style={{ ...banner.style, borderColor: r.won ? GOLD : BLOOD, background: r.won ? "#2a2110" : "#2a1014" }} data-testid="result-outcome" data-won={r.won}>
        <p className={`font-pixel-art ${wide ? "text-base" : "text-[13px]"} leading-snug`} style={{ color: r.won ? GOLD : BLOOD }}>
          {outcomeText(r.won, dict)}
        </p>
        <p className="mt-1 text-[11px] text-white/60">{format(copy.boss, { name: bossName })}</p>
      </div>
      <GsMeter r={r} locale={locale} reduced={reduced} at={300} />
      <div className={`grid items-center gap-2 rounded-md p-2 ${styles.stone}`} style={{ gridTemplateColumns: "minmax(0,1fr) auto minmax(0,1fr)" }}>
        <div className="flex flex-col justify-between gap-3 self-stretch py-1">{LEFT.map((s) => slotCard(s, "left"))}</div>
        <Doll r={r} locale={locale} pixel={wide ? 6 : 4} />
        <div className="flex flex-col justify-around gap-3 self-stretch py-1">{RIGHT.map((s) => slotCard(s, "right"))}</div>
      </div>
    </section>
  );

  const rows = (
    <section className="space-y-1.5" aria-label={copy.roomByRoom}>
      <h3 className="font-pixel-art text-[11px] text-white/80">{copy.roomByRoom}</h3>
      {r.rooms.map((room) => (
        <RoomRow key={room.room} room={room} props={props} at={1300 + room.room * 60} />
      ))}
    </section>
  );

  const shareBlock = (
    <section {...animated("space-y-2 rounded-md border border-white/15 p-3", "rise", 1800, reduced)}>
      <SharePreview text={share} />
      <ShareAction text={share} dict={dict} className="w-full rounded-md bg-[#e0b04a] px-4 py-2.5 font-pixel-art text-xs text-[#14101f] hover:brightness-110" />
      <NextLinks r={r} locale={locale} className="pt-1 text-white/70" linkClassName="text-white underline underline-offset-4" />
    </section>
  );

  return (
    <div className="min-h-full bg-[#14101f] p-3 text-white" data-testid="result-layout-sheet">
      <header className={`mb-3 flex items-baseline justify-between text-xs text-white/60 ${wide ? "mx-auto max-w-5xl" : ""}`}>
        <span className="font-pixel-art text-[10px] text-white/80">{copy.sheet}</span>
        <span>
          Loot Drop #{r.puzzleNumber} · {dict.common[r.mode]}
        </span>
      </header>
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

function RoomRow({ room, props, at }: { room: ResultRoom; props: LayoutProps; at: number }) {
  const { locale, reduced } = props;
  const { dict, copy } = useView(props);
  const a = anim("rise", at, reduced);
  return (
    <details className={`group rounded-md border border-white/10 bg-white/[0.03] open:bg-white/[0.06] ${a.className}`} style={a.style} data-testid={`sheet-room-${room.room}`}>
      <summary className="flex cursor-pointer list-none items-center gap-2 px-2 py-1.5 [&::-webkit-details-marker]:hidden">
        <span className="w-4 shrink-0 text-center font-pixel-art text-[9px] text-white/50">{room.room}</span>
        <ItemIcon slot={room.slot} tier={room.tier} pixel={2} label={room.itemName?.[locale] ?? `${slotLabel(room.slot, locale)}: ${dict.run.empty}`} />
        <span className="min-w-0 flex-1 truncate text-xs text-white/80">{room.category[locale]}</span>
        <TierTag tier={room.tier} locale={locale} gs={room.gs} />
        <span className="text-white/40 transition-transform group-open:rotate-90" aria-hidden>
          ›
        </span>
      </summary>
      <div className="space-y-2 border-t border-white/10 px-2 py-2 text-xs">
        <p className="text-white/80">{room.category[locale]}</p>
        <p>
          <AnswerLine room={room} copy={copy} />
        </p>
        <RevealLists room={room} copy={copy} />
        {room.status === "wrong" && <ReportButton copy={copy} />}
      </div>
    </details>
  );
}
