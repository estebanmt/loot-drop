"use client";

import { useId, type ReactNode } from "react";

import { ADVENTURER_SIZE, AdventurerSprite } from "@/components/scene/adventurer";
import { TIER_COLORS } from "@/components/scene/colors";
import { DoorSprite } from "@/components/scene/door";
import { ItemSprite } from "@/components/scene/item-icon";
import {
  anim,
  CHEST_MOUTH as MOUTH,
  fan,
  REVEAL_REST as REST,
  RevealChest,
  revealLayers,
  RisingItem,
  RoomFlash,
  Sparks,
} from "@/components/scene/reveal";
import { FLOOR_Y, RoomBackgroundSprite, SCENE } from "@/components/scene/room-background";
import { DOOR, SCENE_X } from "@/components/scene/room-layout";
import { GlowFilter, svgId } from "@/components/scene/sprite";
import { itemName, SLOTS, type Slot } from "@/lib/items/names";
import type { Tier } from "@/lib/rarity/tiers";

import s from "./chest.module.css";
import { chestPlayOf, LEVEL, SAMPLE_GAMES, spins, throwsCoins, throwsSparks, timeline, type Play, type SetId, type Timeline } from "./sets";

/**
 * One animation set playing one tier or failure in a room (PLAN.md step 14). Everything is a CSS animation with
 * its own delay, so the parent replays it by changing `key`. Set E (the one chosen, DECISIONS L3) and set D are
 * drawn by the game's own reveal (`src/components/scene/reveal.tsx`); A–C keep their own effects here.
 */

/** The inventory row the item flies to (7 boxes along the top). */
const BOX = 12;
const GAP = 2;
const ROW_X = Math.round((SCENE.width - (SLOTS.length * BOX + (SLOTS.length - 1) * GAP)) / 2);
const ROW_Y = 2;
const boxX = (i: number) => ROW_X + i * (BOX + GAP);

export function ChestStage({
  set,
  play,
  slot = "helm",
  pixel = 4,
  reduced = false,
  extraTime = false,
}: {
  set: SetId;
  play: Play;
  slot?: Slot;
  pixel?: number;
  reduced?: boolean;
  extraTime?: boolean;
}) {
  const uid = useId();
  const t = timeline(play, extraTime, reduced);
  const slotIndex = SLOTS.indexOf(slot);
  const tier = play.kind === "tier" ? play.tier : null;
  const ids = { item: svgId(uid, "item"), chest: svgId(uid, "chest") };

  const shared = set === "rays" || set === "raysPlus" || play.kind === "fail";
  const layers = shared
    ? revealLayers({ play: chestPlayOf(play), slot, t, reduced, ids, flown: true, effects: set === "rays" ? { spin: false, sparks: 0 } : undefined })
    : null;
  const effects = tier && !shared ? effectLayers({ set, tier, t, reduced, uid }) : null;
  const shakes = !reduced && set === "burst" && tier === "legendary";

  const label =
    play.kind === "tier"
      ? { text: itemName(play.tier, slot, SAMPLE_GAMES[slotIndex], "es-CL"), color: TIER_COLORS[play.tier].light }
      : { text: play.failure === "locked" ? "Locked: the slot stays empty" : "Dust: the slot stays empty", color: "#d4d4d8" };
  const labelFrom = play.kind === "tier" ? t.labelAt : t.openAt;
  const labelTo = play.kind === "tier" ? t.flyEnd : t.holdEnd + 300;

  return (
    <div className="relative inline-block overflow-hidden rounded-sm bg-black" style={{ width: SCENE.width * pixel, height: SCENE.height * pixel }}>
      <svg viewBox={`0 0 ${SCENE.width} ${SCENE.height}`} width={SCENE.width * pixel} height={SCENE.height * pixel} shapeRendering="crispEdges" aria-hidden>
        <defs>
          {layers?.defs}
          {tier && !shared && <GlowFilter id={ids.item} color={TIER_COLORS[tier].base} strength={[0.6, 0.8, 1, 1.3, 1.7][LEVEL[tier]]} />}
          {tier && !shared && <GlowFilter id={ids.chest} color={TIER_COLORS[tier].base} strength={1.4} />}
          {tier && (
            <linearGradient id={svgId(uid, "beam")} x1="0" y1="1" x2="0" y2="0">
              <stop offset="0" stopColor={TIER_COLORS[tier].light} stopOpacity="0.95" />
              <stop offset="0.7" stopColor={TIER_COLORS[tier].base} stopOpacity="0.45" />
              <stop offset="1" stopColor={TIER_COLORS[tier].base} stopOpacity="0" />
            </linearGradient>
          )}
        </defs>
        <g className={shakes ? s.shake : undefined} style={anim(t.openAt, 320)}>
          <RoomBackgroundSprite />
          <DoorSprite x={DOOR.x} y={DOOR.y} />
          <InventoryRow slotIndex={slotIndex} tier={tier} t={t} reduced={reduced} />
          <AdventurerSprite pose="reach" x={SCENE_X.chest} y={FLOOR_Y - ADVENTURER_SIZE.height} />
          {/* Behind the chest: beams and rays. */}
          {layers?.back}
          {effects?.back}
          {layers ? layers.chest : <RevealChest play={chestPlayOf(play)} t={t} reduced={reduced} glowId={ids.chest} hop={set !== "pillar"} />}
          {layers?.front}
          {effects?.front}
          {tier && <FlyingItem slot={slot} slotIndex={slotIndex} tier={tier} set={set} t={t} reduced={reduced} glowId={ids.item} />}
          {layers?.overlay}
          {effects?.overlay}
        </g>
      </svg>
      <div
        className={`pointer-events-none absolute inset-x-2 bottom-2 mx-auto w-fit max-w-[90%] rounded bg-black/80 px-2 py-1 text-center ${s.label}`}
        style={anim(labelFrom, labelTo - labelFrom)}
      >
        <p className="text-xs font-semibold" style={{ color: label.color }}>
          {label.text}
        </p>
      </div>
    </div>
  );
}

/** The 7 inventory boxes; the target box fills when the item lands (and flashes). */
function InventoryRow({ slotIndex, tier, t, reduced }: { slotIndex: number; tier: Tier | null; t: Timeline; reduced: boolean }) {
  return (
    <g>
      {SLOTS.map((slot, i) => (
        <g key={slot}>
          <rect x={boxX(i)} y={ROW_Y} width={BOX} height={BOX} fill="#14101f" opacity={0.85} />
          <rect x={boxX(i) + 0.5} y={ROW_Y + 0.5} width={BOX - 1} height={BOX - 1} fill="none" stroke={i === slotIndex ? "#e8dcc0" : "#4a4360"} strokeWidth={1} />
          <ItemSprite slot={slot} tier={null} x={boxX(i) + 1} y={ROW_Y + 1} animated={false} />
        </g>
      ))}
      {tier && reduced && (
        <g className="reveal-fade-in" style={anim(t.holdEnd, 0)}>
          <rect x={boxX(slotIndex) + 1} y={ROW_Y + 1} width={BOX - 2} height={BOX - 2} fill="#14101f" />
          <ItemSprite slot={SLOTS[slotIndex]} tier={tier} x={boxX(slotIndex) + 1} y={ROW_Y + 1} animated={false} />
        </g>
      )}
      {tier && !reduced && (
        <rect
          x={boxX(slotIndex) - 1.5}
          y={ROW_Y - 1.5}
          width={BOX + 3}
          height={BOX + 3}
          fill="none"
          stroke={TIER_COLORS[tier].light}
          strokeWidth={1}
          className="reveal-flash"
          style={anim(t.flyEnd, 400, { "--peak": 1 })}
        />
      )}
    </g>
  );
}

/** The item: rises in the set's way, holds, then flies to its slot (inside the room, unlike the game's HUD). */
function FlyingItem({ slot, slotIndex, tier, set, t, reduced, glowId }: {
  slot: Slot;
  slotIndex: number;
  tier: Tier;
  set: SetId;
  t: Timeline;
  reduced: boolean;
  glowId: string;
}) {
  if (reduced) {
    return (
      <g transform={`translate(${REST.x} ${REST.y})`}>
        <g className="reveal-hide" style={anim(t.holdEnd, 0)}>
          <RisingItem slot={slot} tier={tier} t={t} reduced rise="pop" glowId={glowId} />
        </g>
      </g>
    );
  }
  const riseMs = t.riseEnd - t.openAt + (set === "pillar" ? 160 : 0);
  const rise = set === "pillar" ? "float" : spins(set, LEVEL[tier]) ? "spin" : "pop";
  const fly = { "--fx": `${boxX(slotIndex) + 1 - REST.x}px`, "--fy": `${ROW_Y + 1 - REST.y}px` };
  return (
    <g transform={`translate(${REST.x} ${REST.y})`}>
      <g className={s.fly} style={anim(t.holdEnd, t.flyEnd - t.holdEnd, fly)}>
        <RisingItem slot={slot} tier={tier} t={t} reduced={false} rise={rise} glowId={glowId} riseMs={riseMs} />
      </g>
    </g>
  );
}

/** Sets A–C: their light and particles, split into layers behind the chest, in front of it, and over everything. */
function effectLayers({ set, tier, t, reduced, uid }: { set: SetId; tier: Tier; t: Timeline; reduced: boolean; uid: string }): {
  back: ReactNode;
  front: ReactNode;
  overlay: ReactNode;
} {
  const level = LEVEL[tier];
  const c = TIER_COLORS[tier];
  const lit = t.flyEnd - t.openAt;
  // The room's tier light: every set has some, strongest in Pop and glow.
  const washPeak = (set === "pop" ? [0, 0.1, 0.18, 0.26, 0.36] : [0, 0.05, 0.1, 0.15, 0.22])[level];
  const wash =
    washPeak > 0 &&
    (reduced ? (
      <g className="reveal-fade-in" style={anim(0, 0)}>
        <rect width={SCENE.width} height={SCENE.height} fill={c.base} opacity={washPeak} />
      </g>
    ) : (
      <rect width={SCENE.width} height={SCENE.height} fill={c.base} className="reveal-wash" style={anim(t.openAt, lit, { "--peak": washPeak })} />
    ));
  const flash = (peak: number, color = "#ffffff") => !reduced && <RoomFlash at={t.openAt} peak={peak} color={color} />;

  if (reduced) return { back: null, front: null, overlay: wash };

  if (set === "pop") {
    return { back: null, front: null, overlay: <>{wash}{level === 4 && flash(0.55)}</> };
  }

  if (set === "pillar") {
    const w = [4, 6, 8, 12, 18][level];
    const h = [14, 22, 34, 46, MOUTH.y][level];
    return {
      back: (
        <g className={s.beam} style={anim(t.openAt, lit)}>
          <rect x={MOUTH.x - w / 2} y={MOUTH.y - h} width={w} height={h} fill={`url(#${svgId(uid, "beam")})`} />
          {level >= 3 && <rect x={MOUTH.x - w / 6} y={MOUTH.y - h} width={w / 3} height={h} fill={c.gem} opacity={0.7} className={s.pulse} style={anim(t.openAt, 0)} />}
        </g>
      ),
      front: null,
      overlay: <>{wash}{level === 4 && flash(0.45, c.gem)}</>,
    };
  }

  // Burst: sparks at every tier, gold coins from Epic, a shockwave on Legendary.
  const coins =
    throwsCoins(set, level) &&
    fan(level === 4 ? 10 : 6, 160).map(({ dx, dy, i }) => (
      <rect key={`c${i}`} x={MOUTH.x - 1} y={MOUTH.y - 2} width={2} height={2} fill="#e0b04a" className={s.coin} style={anim(t.openAt + 60 + i * 25, 800, { "--dx": `${dx * 26}px`, "--dy": `${dy * 18}px` })} />
    ));
  return {
    back: null,
    front: (
      <>
        {throwsSparks(set, level) && <Sparks tier={tier} count={[6, 10, 16, 24, 36][level]} reach={[10, 14, 18, 24, 34][level]} at={t.openAt} />}
        {coins}
        {level === 4 && (
          <rect x={MOUTH.x - 4} y={MOUTH.y - 6} width={8} height={8} fill="none" stroke={c.light} strokeWidth={1} className={s.ring} style={anim(t.openAt, 500)} />
        )}
      </>
    ),
    overlay: <>{wash}{level === 4 && flash(0.35)}</>,
  };
}

