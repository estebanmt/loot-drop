"use client";

import { useId, type CSSProperties, type ReactNode } from "react";

import { AdventurerSprite } from "@/components/scene/adventurer";
import { CHEST_ROWS, ChestSprite } from "@/components/scene/chest";
import { TIER_COLORS } from "@/components/scene/colors";
import { DoorSprite } from "@/components/scene/door";
import { ITEM_SIZE, ItemSprite } from "@/components/scene/item-icon";
import { FLOOR_Y, RoomBackgroundSprite, SCENE } from "@/components/scene/room-background";
import { CHEST, SCENE_X } from "@/components/scene/room-scene";
import { GlowFilter, Sprite, svgId } from "@/components/scene/sprite";
import { itemName, SLOTS, type Slot } from "@/lib/items/names";
import type { Tier } from "@/lib/rarity/tiers";

import s from "./chest.module.css";
import { LEVEL, SAMPLE_GAMES, spins, throwsCoins, throwsSparks, timeline, type Play, type SetId, type Timeline } from "./sets";

/**
 * One animation set playing one tier or failure in a room (PLAN.md step 14). Everything is a CSS animation with
 * its own delay, so the parent replays it by changing `key`.
 */

/** Where the item rests above the open chest, and the inventory row it flies to (7 boxes along the top). */
const REST = { x: CHEST.x + 3, y: CHEST.y - 14 };
const BOX = 12;
const GAP = 2;
const ROW_X = Math.round((SCENE.width - (SLOTS.length * BOX + (SLOTS.length - 1) * GAP)) / 2);
const ROW_Y = 2;
const boxX = (i: number) => ROW_X + i * (BOX + GAP);
/** The chest's mouth, where light and sparks come from. */
const MOUTH = { x: CHEST.x + CHEST.width / 2, y: CHEST.y + 4 };

const ms = (n: number) => `${Math.round(n)}ms`;
const anim = (at: number, dur: number, extra: Record<string, string | number> = {}) => ({ "--at": ms(at), "--dur": ms(dur), ...extra }) as CSSProperties;

const PADLOCK = [".sss.", "s...s", "s...s", "bbbbb", "bbkbb", "bbbbb"];
const PADLOCK_PALETTE = { s: "#cbd5e1", b: "#e0b04a", k: "#140c06" };

/** A deterministic spread of `n` directions in an upward fan (no randomness: server and client render alike). */
function fan(n: number, spread = 200): { dx: number; dy: number; i: number }[] {
  return Array.from({ length: n }, (_, i) => {
    const angle = ((-90 - spread / 2 + (spread * (i + 0.5)) / n) * Math.PI) / 180;
    const reach = 0.55 + (((i * 37) % 10) / 10) * 0.45;
    return { dx: Math.cos(angle) * reach, dy: Math.sin(angle) * reach, i };
  });
}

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
  const t = timeline(play, extraTime);
  const slotIndex = SLOTS.indexOf(slot);
  const tier = play.kind === "tier" ? play.tier : null;

  const effects = play.kind === "tier" ? effectLayers({ set, tier: play.tier, t, reduced, uid }) : null;
  const failure = play.kind === "fail" ? <FailureEffects failure={play.failure} t={t} reduced={reduced} /> : null;
  const shakes = !reduced && set === "burst" && tier === "legendary";

  const label =
    play.kind === "tier"
      ? { text: itemName(play.tier, slot, SAMPLE_GAMES[slotIndex], "es-CL"), sub: play.tier, color: TIER_COLORS[play.tier].light }
      : { text: play.failure === "locked" ? "Locked: the slot stays empty" : "Dust: the slot stays empty", sub: null, color: "#d4d4d8" };

  return (
    <div className="relative inline-block overflow-hidden rounded-sm bg-black" style={{ width: SCENE.width * pixel, height: SCENE.height * pixel }}>
      <svg viewBox={`0 0 ${SCENE.width} ${SCENE.height}`} width={SCENE.width * pixel} height={SCENE.height * pixel} shapeRendering="crispEdges" aria-hidden>
        <defs>
          {tier && <GlowFilter id={svgId(uid, "item")} color={TIER_COLORS[tier].base} strength={[0.6, 0.8, 1, 1.3, 1.7][LEVEL[tier]]} />}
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
          <DoorSprite x={94} y={FLOOR_Y - 22} />
          <InventoryRow slotIndex={slotIndex} tier={tier} t={t} reduced={reduced} />
          <AdventurerSprite pose="reach" x={SCENE_X.chest} y={FLOOR_Y - 14} />
          {/* Behind the chest: beams and rays. */}
          {effects && <g>{effects.back}</g>}
          <Chest play={play} set={set} t={t} reduced={reduced} uid={uid} />
          {failure}
          {effects && <g>{effects.front}</g>}
          {tier && <FlyingItem slot={slot} slotIndex={slotIndex} tier={tier} set={set} t={t} reduced={reduced} glowId={svgId(uid, "item")} />}
          {effects && <g>{effects.overlay}</g>}
        </g>
      </svg>
      <div
        className={`pointer-events-none absolute inset-x-2 bottom-2 mx-auto w-fit max-w-[90%] rounded bg-black/80 px-2 py-1 text-center ${s.label}`}
        style={anim(play.kind === "tier" ? t.riseEnd - 100 : t.openAt, (play.kind === "tier" ? t.flyEnd : t.holdEnd + 300) - (play.kind === "tier" ? t.riseEnd - 100 : t.openAt))}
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
        <g className={s.fadeIn} style={anim(t.holdEnd, 0)}>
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
          className={s.flash}
          style={anim(t.flyEnd, 400, { "--peak": 1 })}
        />
      )}
    </g>
  );
}

/** The chest: closed, then open with the tier's light (or a dark, empty inside for dust). */
function Chest({ play, set, t, reduced, uid }: { play: Play; set: SetId; t: Timeline; reduced: boolean; uid: string }) {
  const glowId = svgId(uid, "chest");
  if (play.kind === "fail" && play.failure === "locked") {
    return (
      <g className={reduced ? undefined : s.rattle} style={anim(120, 240)}>
        <ChestSprite state="closed" x={CHEST.x} y={CHEST.y} />
      </g>
    );
  }
  const tier = play.kind === "tier" ? play.tier : null;
  const openAt = reduced ? 0 : t.openAt;
  return (
    <g>
      {tier && <defs><GlowFilter id={glowId} color={TIER_COLORS[tier].base} strength={1.4} /></defs>}
      <g className={!reduced && set !== "pillar" ? s.hop : undefined}>
        <g className={s.hide} style={anim(openAt, 0)}>
          <ChestSprite state="closed" x={CHEST.x} y={CHEST.y} />
        </g>
        <g className={s.show} style={anim(openAt, 0)}>
          {tier ? (
            <ChestSprite state="open" tier={tier} x={CHEST.x} y={CHEST.y} glowId={glowId} />
          ) : (
            <Sprite rows={CHEST_ROWS.open} palette={{ w: "#2a1a0e", d: "#6b5a4a", D: "#544536", g: "#8a7a5a", y: "#a89a7a", k: "#0a0806", l: "#27272a", L: "#3f3f46" }} x={CHEST.x} y={CHEST.y} />
          )}
        </g>
      </g>
    </g>
  );
}

/** The item: rises in the set's way, holds, then flies to its slot. */
function FlyingItem({ slot, slotIndex, tier, set, t, reduced, glowId }: {
  slot: Slot;
  slotIndex: number;
  tier: Tier;
  set: SetId;
  t: Timeline;
  reduced: boolean;
  glowId: string;
}) {
  const sprite = <ItemSprite slot={slot} tier={tier} glowId={glowId} />;
  if (reduced) {
    return (
      <g transform={`translate(${REST.x} ${REST.y})`}>
        <g className={s.fadeIn} style={anim(0, 0)}>
          <g className={s.hide} style={anim(t.holdEnd, 0)}>
            {sprite}
          </g>
        </g>
      </g>
    );
  }
  const riseDur = t.riseEnd - t.openAt + (set === "pillar" ? 160 : 0);
  const spinning = spins(set, LEVEL[tier]);
  const rise = set === "pillar" ? s.float : spinning ? s.spinRise : s.pop;
  const fly = { "--fx": `${boxX(slotIndex) + 1 - REST.x}px`, "--fy": `${ROW_Y + 1 - REST.y}px` };
  return (
    <g transform={`translate(${REST.x} ${REST.y})`}>
      <g className={s.fly} style={anim(t.holdEnd, t.flyEnd - t.holdEnd, fly)}>
        <g className={rise} style={anim(t.openAt, riseDur)}>
          {spinning ? (
            <g className={s.spin} style={anim(t.openAt, riseDur)}>
              {sprite}
            </g>
          ) : (
            sprite
          )}
        </g>
      </g>
    </g>
  );
}

/** Each set's light and particles, split into layers behind the chest, in front of it, and over everything. */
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
      <g className={s.fadeIn} style={anim(0, 0)}>
        <rect width={SCENE.width} height={SCENE.height} fill={c.base} opacity={washPeak} />
      </g>
    ) : (
      <rect width={SCENE.width} height={SCENE.height} fill={c.base} className={s.wash} style={anim(t.openAt, lit, { "--peak": washPeak })} />
    ));
  const flash = (peak: number, color = "#ffffff") =>
    !reduced && <rect width={SCENE.width} height={SCENE.height} fill={color} className={s.flash} style={anim(t.openAt, 260, { "--peak": peak })} />;

  if (reduced) return { back: null, front: null, overlay: wash };

  // Gold coins thrown out of the chest (Burst, Epic and Legendary).
  const coins =
    throwsCoins(set, level) &&
    fan(level === 4 ? 10 : 6, 160).map(({ dx, dy, i }) => (
      <rect key={`c${i}`} x={MOUTH.x - 1} y={MOUTH.y - 2} width={2} height={2} fill="#e0b04a" className={s.coin} style={anim(t.openAt + 60 + i * 25, 800, { "--dx": `${dx * 26}px`, "--dy": `${dy * 18}px` })} />
    ));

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

  // Sparks in the tier's colours (Burst at every tier, set E from Epic).
  const sparks =
    throwsSparks(set, level) &&
    fan([6, 10, 16, 24, 36][level]).map(({ dx, dy, i }) => {
      const reach = [10, 14, 18, 24, 34][level];
      return (
        <rect
          key={i}
          x={MOUTH.x}
          y={MOUTH.y - 1}
          width={i % 3 === 0 ? 2 : 1}
          height={i % 3 === 0 ? 2 : 1}
          fill={i % 2 ? c.light : c.base}
          className={s.spark}
          style={anim(t.openAt + (i % 4) * 30, 650, { "--dx": `${dx * reach}px`, "--dy": `${dy * reach}px` })}
        />
      );
    });

  if (set === "burst") {
    return {
      back: null,
      front: (
        <>
          {sparks}
          {coins}
          {level === 4 && (
            <rect x={MOUTH.x - 4} y={MOUTH.y - 6} width={8} height={8} fill="none" stroke={c.light} strokeWidth={1} className={s.ring} style={anim(t.openAt, 500)} />
          )}
        </>
      ),
      overlay: <>{wash}{level === 4 && flash(0.35)}</>,
    };
  }

  // Rays (D), and rays with spin and sparks (E).
  if (level === 0) {
    return {
      back: null,
      front: fan(5, 160).map(({ dx, dy, i }) => (
        <rect key={i} x={MOUTH.x} y={MOUTH.y - 1} width={2} height={2} fill="#9ca3af" className={s.dust} style={anim(t.openAt, 600, { "--dx": `${dx * 8}px`, "--dy": `${dy * 6}px` })} />
      )),
      overlay: wash,
    };
  }
  const count = [0, 6, 8, 10, 14][level];
  const length = [0, 12, 16, 22, 70][level];
  const half = (Math.PI / count) * 0.45;
  const center = { x: REST.x + ITEM_SIZE / 2, y: REST.y + ITEM_SIZE / 2 };
  const rays = Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2;
    const p = (r: number, d: number) => `${(Math.cos(a + d) * r).toFixed(2)},${(Math.sin(a + d) * r).toFixed(2)}`;
    return <polygon key={i} points={`0,0 ${p(length, -half)} ${p(length, half)}`} fill={i % 2 ? c.light : c.base} opacity={0.55} />;
  });
  return {
    back: (
      <g transform={`translate(${center.x} ${center.y})`}>
        <g className={s.wash} style={anim(t.openAt, t.holdEnd + 150 - t.openAt, { "--peak": 1 })}>
          <g className={s.rays} style={anim(t.openAt, t.holdEnd - t.openAt)}>
            {rays}
          </g>
        </g>
      </g>
    ),
    front: sparks || null,
    overlay: <>{wash}{level === 4 && flash(0.5, c.gem)}</>,
  };
}

/** The two ways a chest can fail: it rattles and stays locked, or opens to dust. */
function FailureEffects({ failure, t, reduced }: { failure: "locked" | "dust"; t: Timeline; reduced: boolean }) {
  const until = t.holdEnd + 300;
  if (failure === "locked") {
    return (
      <g>
        <g transform={`translate(${MOUTH.x - 3} ${CHEST.y - 9})`}>
          <g className={reduced ? s.fadeIn : s.padlock} style={anim(150, until - 150)}>
            <Sprite rows={PADLOCK} palette={PADLOCK_PALETTE} />
          </g>
        </g>
        {!reduced &&
          fan(4, 120).map(({ dx, i }) => (
            <rect key={i} x={CHEST.x + 2 + i * 4} y={FLOOR_Y - 1} width={1} height={1} fill="#9ca3af" className={s.dust} style={anim(150 + i * 120, 500, { "--dx": `${dx * 4}px`, "--dy": "-3px" })} />
          ))}
      </g>
    );
  }
  const dim = reduced ? (
    <g className={s.fadeIn} style={anim(0, 0)}>
      <rect width={SCENE.width} height={SCENE.height} fill="#000" opacity={0.25} />
    </g>
  ) : (
    <rect width={SCENE.width} height={SCENE.height} fill="#000" className={s.wash} style={anim(t.openAt, until - t.openAt, { "--peak": 0.25 })} />
  );
  if (reduced) {
    return (
      <g>
        {dim}
        <g className={s.fadeIn} style={anim(0, 0)}>
          {[0, 1, 2, 3, 4].map((i) => (
            <rect key={i} x={MOUTH.x - 6 + i * 3} y={MOUTH.y - 6 - (i % 2) * 3} width={2} height={2} fill="#9ca3af" opacity={0.7} />
          ))}
        </g>
      </g>
    );
  }
  return (
    <g>
      {fan(14, 150).map(({ dx, dy, i }) => (
        <rect key={i} x={MOUTH.x - 1} y={MOUTH.y - 1} width={i % 3 === 0 ? 2 : 1} height={i % 3 === 0 ? 2 : 1} fill={i % 2 ? "#9ca3af" : "#6b7280"} className={s.dust} style={anim(t.openAt + (i % 5) * 50, 900, { "--dx": `${dx * 14}px`, "--dy": `${dy * 20}px` })} />
      ))}
      {[-1, 1].map((side, i) => (
        <rect key={side} x={MOUTH.x + side * 2} y={MOUTH.y - 2} width={2} height={1} fill="#d6d3d1" className={s.moth} style={anim(t.openAt + 120 + i * 140, 900, { "--dx": `${side * 10}px` })} />
      ))}
      {dim}
    </g>
  );
}
