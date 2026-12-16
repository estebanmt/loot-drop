"use client";

import type { CSSProperties } from "react";

import type { Slot } from "@/lib/items/names";
import type { Tier } from "@/lib/rarity/tiers";

import { ITEM_SIZE, ItemIcon } from "./item-icon";

/**
 * The item flying from above the chest to its inventory slot (PLAN.md step 15, DECISIONS L3). The inventory is
 * HTML outside the room (a row on phones, the side panel on desktop), so the flight is HTML too: an item icon at
 * the item's place in the room, moved and shrunk onto the slot's icon on a slight arc.
 */

export interface Box {
  left: number;
  top: number;
  width: number;
}

export interface Flight {
  key: string | number;
  slot: Slot;
  tier: Tier;
  /** Boxes of the item in the room and of the slot's icon, relative to the room screen. */
  from: Box;
  to: Box;
  ms: number;
}

/**
 * The item's box in the room (`[data-reveal-anchor]`) and the slot's icon for `room` in the HUD, or null, relative
 * to `container` (the room screen, which the flight is drawn in: the screen of a phone, or a design lab's frame).
 */
export function measureFlight(container: HTMLElement, room: number): { from: Box; to: Box } | null {
  const from = container.querySelector("[data-reveal-anchor]")?.getBoundingClientRect();
  const to = container.querySelector(`[data-testid="hud-inventory"] [data-room="${room}"] svg`)?.getBoundingClientRect();
  if (!from || !to || from.width === 0 || to.width === 0) return null;
  const origin = container.getBoundingClientRect();
  return {
    from: { left: from.left - origin.left, top: from.top - origin.top, width: from.width },
    to: { left: to.left - origin.left, top: to.top - origin.top, width: to.width },
  };
}

/** Glow padding around the icon, in sprite pixels (as `ItemIcon glow` draws it). */
const PAD = 2;

export function FlyToSlot({ flight }: { flight: Flight | null }) {
  if (!flight) return null;
  const { from, to } = flight;
  const pixel = Math.max(1, Math.round(from.width / ITEM_SIZE));
  const pad = PAD * pixel;
  const style = {
    left: from.left - pad,
    top: from.top - pad,
    transformOrigin: `${pad}px ${pad}px`,
    "--dur": `${flight.ms}ms`,
    "--fx": `${to.left - from.left}px`,
    "--fy": `${to.top - from.top}px`,
    "--s": to.width / (ITEM_SIZE * pixel),
    "--lift": `${4 * pixel}px`,
  } as CSSProperties;
  return (
    <div className="reveal-fly pointer-events-none absolute z-50" style={style} data-testid="fly-to-slot" data-tier={flight.tier} aria-hidden>
      <ItemIcon slot={flight.slot} tier={flight.tier} glow pixel={pixel} label="" />
    </div>
  );
}
