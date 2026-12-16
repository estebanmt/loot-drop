"use client";

import { ItemIcon } from "@/components/scene/item-icon";
import { GAME_CONFIG } from "@/config/game";
import type { Dictionary } from "@/i18n";
import { format } from "@/i18n/format";
import { slotLabel, type Slot } from "@/lib/items/names";
import type { Locale } from "@/lib/site";

import { anim, Doll, EMPTY_HEX, ItemName, itemLabel, stoneClass, TIER_HEX } from "./result-parts";
import type { ResultModel } from "./result-model";

/**
 * The character sheet (DECISIONS L6): the adventurer as a paper doll in the middle, the body's slots down one side
 * (helm, armour, gloves, boots, head to feet) and the hands' and neck's down the other (weapon, off-hand, trinket),
 * each with its item's name in its tier's colour; an empty slot has a dashed frame.
 */

const LEFT: Slot[] = ["helm", "chestArmour", "gloves", "boots"];
const RIGHT: Slot[] = ["weapon", "offHand", "trinket"];
const R = GAME_CONFIG.result;

export function CharacterSheet({ r, locale, dict, reduced, wide }: { r: ResultModel; locale: Locale; dict: Dictionary; reduced: boolean; wide: boolean }) {
  const slot = (s: Slot, side: "left" | "right") => {
    const room = r.rooms.find((x) => x.slot === s)!;
    const color = room.tier ? TIER_HEX[room.tier] : EMPTY_HEX;
    const a = anim("pop", R.slotsAtMs + (room.room - 1) * R.slotEveryMs, reduced);
    return (
      <div key={s} className={`flex min-w-0 flex-col gap-1 ${side === "left" ? "items-end text-right" : "items-start text-left"}`} data-testid="sheet-slot" data-slot={s} data-tier={room.tier ?? "empty"}>
        <div className={`flex items-center gap-1.5 ${side === "left" ? "flex-row-reverse" : ""}`}>
          <span
            className={`grid shrink-0 place-items-center rounded-sm border-2 bg-[#14101f] ${a.className} ${room.tier ? "" : "border-dashed"}`}
            style={{ ...a.style, borderColor: color, ["--tier" as string]: color }}
          >
            <ItemIcon slot={s} tier={room.tier} glow={!!room.tier} pixel={wide ? 3 : 2} label={itemLabel(room, locale, dict)} pips />
          </span>
          <span className="text-[10px] leading-tight text-white/50">
            {slotLabel(s, locale)}
            <br />
            <b className="tabular-nums" style={{ color }}>
              {format(dict.run.auraAmount, { gs: room.gs })}
            </b>
          </span>
        </div>
        <ItemName room={room} locale={locale} dict={dict} className={`${wide ? "text-sm" : "text-[11px]"} leading-tight`} />
      </div>
    );
  };
  return (
    <div className={`grid items-center gap-2 rounded-md p-2 ${stoneClass}`} style={{ gridTemplateColumns: "minmax(0,1fr) auto minmax(0,1fr)" }} data-testid="character-sheet">
      <div className="flex flex-col justify-between gap-3 self-stretch py-1">{LEFT.map((s) => slot(s, "left"))}</div>
      <Doll r={r} locale={locale} dict={dict} pixel={wide ? 6 : 4} />
      <div className="flex flex-col justify-around gap-3 self-stretch py-1">{RIGHT.map((s) => slot(s, "right"))}</div>
    </div>
  );
}
