"use client";

import { useState } from "react";

import { BossPortrait } from "@/components/scene/boss";
import { bossFightPlan } from "@/components/scene/boss-fight";
import { ItemIcon } from "@/components/scene/item-icon";
import { format } from "@/i18n";
import { slotLabel } from "@/lib/items/names";

import styles from "./result.module.css";
import {
  anim,
  animated,
  AnswerLine,
  BLOOD,
  Doll,
  EMPTY_HEX,
  GOLD,
  GsMeter,
  ItemName,
  marginText,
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

/**
 * Layout B, inventory grid (PLAN.md step 18): an RPG inventory. The adventurer's portrait and the score on top, then
 * eight cells, four by two: the seven items in room order and the boss. Tapping a cell opens its details below (on
 * desktop, beside): the item, the room's category, the answer and the reveal; the boss's cell shows each strike.
 */

type Pick = number | "boss";

export function InventoryLayout(props: LayoutProps) {
  const { r, locale, reduced } = props;
  const { dict, copy, share, wide, bossName } = useView(props);
  const [pick, setPick] = useState<Pick>(1);
  const icon = wide ? 4 : 3;

  const cells = (
    <div className="grid grid-cols-4 gap-2" role="listbox" aria-label={copy.inventory}>
      {r.rooms.map((room) => {
        const color = room.tier ? TIER_HEX[room.tier] : EMPTY_HEX;
        const a = anim("pop", 350 + (room.room - 1) * 120, reduced);
        const selected = pick === room.room;
        return (
          <button
            key={room.room}
            type="button"
            role="option"
            aria-selected={selected}
            onClick={() => setPick(room.room)}
            className="flex min-w-0 flex-col items-center gap-1 text-center"
            data-testid={`inventory-cell-${room.room}`}
          >
            <span
              className={`relative grid aspect-square w-full place-items-center rounded-md border-2 bg-[#1d1729] ${room.tier ? "" : "border-dashed"} ${selected ? "ring-2 ring-white ring-offset-2 ring-offset-[#14101f]" : ""} ${a.className}`}
              style={{ ...a.style, borderColor: color, ["--tier" as string]: color }}
            >
              <span className="absolute top-0.5 left-1 font-pixel-art text-[8px] text-white/40">{room.room}</span>
              <ItemIcon slot={room.slot} tier={room.tier} glow={!!room.tier} pixel={icon} label={room.itemName?.[locale] ?? `${slotLabel(room.slot, locale)}: ${dict.run.empty}`} />
              <span className="absolute right-1 bottom-0.5 font-pixel-art text-[8px] tabular-nums" style={{ color }}>
                {room.gs}
              </span>
            </span>
            <ItemName room={room} locale={locale} className={`line-clamp-3 ${wide ? "text-xs" : "text-[10px]"} leading-tight`} />
          </button>
        );
      })}
      <button
        type="button"
        role="option"
        aria-selected={pick === "boss"}
        onClick={() => setPick("boss")}
        className="flex min-w-0 flex-col items-center gap-1 text-center"
        data-testid="inventory-cell-boss"
      >
        <span
          className={`relative grid aspect-square w-full place-items-center overflow-hidden rounded-md border-2 bg-[#2a1014] ${pick === "boss" ? "ring-2 ring-white ring-offset-2 ring-offset-[#14101f]" : ""} ${anim("pop", 350 + 7 * 120, reduced).className}`}
          style={{ ...anim("pop", 350 + 7 * 120, reduced).style, borderColor: r.won ? GOLD : BLOOD }}
        >
          <BossPortrait design={r.boss} look={r.won ? "idle" : "laugh"} pixel={wide ? 2 : 1} label={bossName} className={r.won ? "opacity-40 grayscale" : ""} />
          {r.won && (
            <span className="absolute inset-0 grid place-items-center font-pixel-art text-2xl" style={{ color: GOLD }} aria-hidden>
              ✕
            </span>
          )}
        </span>
        <span className={`${wide ? "text-xs" : "text-[10px]"} leading-tight`} style={{ color: r.won ? GOLD : BLOOD }}>
          {copy.bossCell}
        </span>
      </button>
    </div>
  );

  const room = typeof pick === "number" ? r.rooms[pick - 1] : null;
  const details = (
    <section key={String(pick)} {...animated("space-y-2 rounded-md border border-white/15 bg-white/[0.04] p-3 text-xs", "fade", 0, reduced, 180)} data-testid="inventory-details">
      {room ? (
        <>
          <div className="flex items-start gap-2">
            <ItemIcon slot={room.slot} tier={room.tier} glow={!!room.tier} pixel={3} label={slotLabel(room.slot, locale)} />
            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="text-[10px] text-white/50">
                {format(copy.room, { room: room.room })} · {slotLabel(room.slot, locale)}
              </p>
              <ItemName room={room} locale={locale} className="text-sm font-medium leading-tight" />
            </div>
            <TierTag tier={room.tier} locale={locale} gs={room.gs} />
          </div>
          <p className="text-white/80">{room.category[locale]}</p>
          <p>
            <AnswerLine room={room} copy={copy} />
          </p>
          <RevealLists room={room} copy={copy} />
          {room.status === "wrong" && <ReportButton copy={copy} />}
        </>
      ) : (
        <BossDetails props={props} />
      )}
    </section>
  );

  const top = (
    <div {...animated("flex items-center gap-3", "rise", 0, reduced)}>
      <div className={`shrink-0 rounded-md border-2 border-white/15 p-1 ${styles.stone}`}>
        <Doll r={r} locale={locale} pixel={wide ? 4 : 3} />
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        <p className={`font-pixel-art ${wide ? "text-sm" : "text-[11px]"} leading-snug text-balance`} style={{ color: r.won ? GOLD : BLOOD }} data-testid="result-outcome" data-won={r.won}>
          {outcomeText(r.won, dict)}
        </p>
        <GsMeter r={r} locale={locale} reduced={reduced} at={200} />
      </div>
    </div>
  );

  const shareBlock = (
    <section {...animated("space-y-2", "rise", 1400, reduced)}>
      <div className="flex items-stretch gap-2">
        <SharePreview text={share} className="min-w-0 flex-1 rounded-md bg-white/[0.04] px-3 py-2 text-xs leading-5" />
      </div>
      <ShareAction text={share} dict={dict} className="w-full rounded-md border-2 border-[#e0b04a] bg-[#e0b04a]/15 px-4 py-2.5 font-pixel-art text-xs text-[#e0b04a] hover:bg-[#e0b04a]/25" />
      <NextLinks r={r} locale={locale} className="text-white/70" linkClassName="text-white underline underline-offset-4" />
    </section>
  );

  return (
    <div className="min-h-full bg-[#14101f] p-3 text-white" data-testid="result-layout-inventory">
      <header className={`mb-3 flex items-baseline justify-between text-xs text-white/60 ${wide ? "mx-auto max-w-5xl" : ""}`}>
        <span className="font-pixel-art text-[10px] text-white/80">{copy.inventory}</span>
        <span>
          Loot Drop #{r.puzzleNumber} · {dict.common[r.mode]}
        </span>
      </header>
      {wide ? (
        <div className="mx-auto grid max-w-5xl grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] gap-6">
          <div className="space-y-4">
            {top}
            {cells}
          </div>
          <div className="space-y-4">
            {details}
            {shareBlock}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {top}
          {cells}
          <p className="text-center text-[10px] text-white/40">{copy.tapItem}</p>
          {details}
          {shareBlock}
        </div>
      )}
    </div>
  );
}

/** The boss's cell: every strike in room order, its damage, and how the fight ended. */
function BossDetails({ props }: { props: LayoutProps }) {
  const { r, locale } = props;
  const { dict, copy, bossName } = useView(props);
  const plan = bossFightPlan({ loadout: r.loadout, health: r.requirement, won: r.won });
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <BossPortrait design={r.boss} pixel={2} label={bossName} />
        <div>
          <p className="text-sm font-medium">{bossName}</p>
          <p style={{ color: r.won ? GOLD : BLOOD }}>{outcomeText(r.won, dict)}</p>
          <p className="text-white/60">
            GS {r.gs} / {r.requirement} · {marginText(r, copy)}
          </p>
        </div>
      </div>
      <p className="text-white/60">{copy.fightSummary}</p>
      <ol className="space-y-0.5">
        {plan.strikes.map((s) => (
          <li key={s.slot} className="flex items-center gap-2">
            <ItemIcon slot={s.slot} tier={s.tier} pixel={1} label={slotLabel(s.slot, locale)} />
            <span className="w-24 text-white/70">{slotLabel(s.slot, locale)}</span>
            <span className="tabular-nums" style={{ color: s.tier ? TIER_HEX[s.tier] : EMPTY_HEX }}>
              −{s.damage}
            </span>
            <span className="ml-auto text-white/40 tabular-nums">{s.left}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
