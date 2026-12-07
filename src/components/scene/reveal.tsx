import type { CSSProperties, ReactNode } from "react";

import { GAME_CONFIG } from "@/config/game";
import type { Slot } from "@/lib/items/names";
import type { Tier } from "@/lib/rarity/tiers";

import { CHEST_ROWS, ChestSprite } from "./chest";
import { TIER_COLORS } from "./colors";
import { ITEM_SIZE, ItemSprite } from "./item-icon";
import { FLOOR_Y, SCENE } from "./room-background";
import { CHEST } from "./room-layout";
import type { ChestPlay, RevealTimeline, RevealTimings } from "./sequence";
import { GlowFilter, Sprite } from "./sprite";

/**
 * The chest and item reveal drawn inside a room's SVG (PLAN.md step 15, DECISIONS L3 set E "rays, spin and
 * sparks", built in the step 14 lab). Every element is a CSS animation (`reveal-*` in `globals.css`) with its own
 * delay (`--at`) and duration (`--dur`) from the reveal timeline, so mounting the layers plays the whole reveal;
 * remounting (a new `key`) replays it. With reduced motion everything appears with fades only.
 */

/** Where the item rests above the open chest, and the chest's mouth, where light and sparks come from. */
export const REVEAL_REST = { x: CHEST.x + 3, y: CHEST.y - 14 };
export const CHEST_MOUTH = { x: CHEST.x + CHEST.width / 2, y: CHEST.y + 4 };

export const ms = (n: number) => `${Math.round(n)}ms`;
/** Inline style for one animated element: when it starts, how long it lasts, and any custom properties. */
export const anim = (at: number, dur: number, extra: Record<string, string | number> = {}) => ({ "--at": ms(at), "--dur": ms(dur), ...extra }) as CSSProperties;

/**
 * Light and darkness over the whole room: larger than the scene, so a room drawn inside a bigger box (its wall
 * continued around it, as in the game) is lit to its edges; the box clips it.
 */
const ROOM_WIDE = { x: -SCENE.width * 4, y: -SCENE.height * 4, width: SCENE.width * 9, height: SCENE.height * 9 };

export const PADLOCK_ROWS = [".sss.", "s...s", "s...s", "bbbbb", "bbkbb", "bbbbb"];
const PADLOCK_PALETTE = { s: "#cbd5e1", b: "#e0b04a", k: "#140c06" };
const DARK_CHEST_PALETTE = { w: "#2a1a0e", d: "#6b5a4a", D: "#544536", g: "#8a7a5a", y: "#a89a7a", k: "#0a0806", l: "#27272a", L: "#3f3f46" };

/** A deterministic spread of `n` directions in an upward fan (no randomness: server and client render alike). */
export function fan(n: number, spread = 200): { dx: number; dy: number; i: number }[] {
  return Array.from({ length: n }, (_, i) => {
    const angle = ((-90 - spread / 2 + (spread * (i + 0.5)) / n) * Math.PI) / 180;
    const reach = 0.55 + (((i * 37) % 10) / 10) * 0.45;
    return { dx: Math.cos(angle) * reach, dy: Math.sin(angle) * reach, i };
  });
}

/** One tier's effects (`GAME_CONFIG.reveal.tiers`); the lab's set D turns the spin and the sparks off. */
export type TierEffects = RevealTimings["tiers"][Tier];

export const tierEffects = (tier: Tier, r: RevealTimings = GAME_CONFIG.reveal): TierEffects => r.tiers[tier];

export interface RevealLayers {
  defs: ReactNode;
  /** Behind the chest: the rays. */
  back: ReactNode;
  chest: ReactNode;
  /** In front of the chest (and of the adventurer): sparks, dust, the padlock, moths. */
  front: ReactNode;
  /** The rising item, until it leaves for its slot. */
  item: ReactNode;
  /** Over the whole room: the tier's light, the flash, the timeout's darkness. */
  overlay: ReactNode;
}

/**
 * The reveal's layers for a room SVG. `flown`: the item has left the scene (the room screen flies it to the HUD).
 * `ids` names the item and chest glow filters, unique per SVG.
 */
export function revealLayers({
  play,
  slot,
  t,
  reduced,
  ids,
  flown = false,
  effects,
  r = GAME_CONFIG.reveal,
}: {
  play: ChestPlay;
  slot: Slot;
  t: RevealTimeline;
  reduced: boolean;
  ids: { item: string; chest: string };
  flown?: boolean;
  effects?: Partial<TierEffects>;
  r?: RevealTimings;
}): RevealLayers {
  const tier = play.kind === "loot" ? play.tier : null;
  const fx = tier ? { ...tierEffects(tier, r), ...effects } : null;
  return {
    defs: tier && fx && (
      <>
        <GlowFilter id={ids.item} color={TIER_COLORS[tier].base} strength={fx.glow} />
        <GlowFilter id={ids.chest} color={TIER_COLORS[tier].base} strength={1.4} />
      </>
    ),
    back: tier && fx && !reduced ? <Rays tier={tier} fx={fx} t={t} r={r} /> : null,
    chest: <RevealChest play={play} t={t} reduced={reduced} glowId={ids.chest} r={r} />,
    front: tier && fx ? <LootParticles tier={tier} fx={fx} t={t} reduced={reduced} r={r} /> : <FailureEffects failure={play.kind === "locked" ? "locked" : "dust"} t={t} reduced={reduced} r={r} />,
    item:
      tier && fx && !flown ? (
        <g transform={`translate(${REVEAL_REST.x} ${REVEAL_REST.y})`}>
          {/* The item's resting box, measured by the room screen to fly the item from there to its slot. */}
          <rect width={ITEM_SIZE} height={ITEM_SIZE} fill="none" data-reveal-anchor="" />
          <RisingItem slot={slot} tier={tier} t={t} reduced={reduced} rise={fx.spin ? "spin" : "pop"} glowId={ids.item} />
        </g>
      ) : null,
    overlay: tier && fx ? <LootLight tier={tier} fx={fx} t={t} reduced={reduced} r={r} /> : null,
  };
}

/** The chest: a locked one rattles shut; otherwise it hops and opens, with the tier's light (or dark and empty). */
export function RevealChest({ play, t, reduced, glowId, hop = true, r = GAME_CONFIG.reveal }: {
  play: ChestPlay;
  t: RevealTimeline;
  reduced: boolean;
  glowId?: string;
  hop?: boolean;
  r?: RevealTimings;
}) {
  if (play.kind === "locked") {
    return (
      <g className={reduced ? undefined : "reveal-rattle"} style={anim(r.rattleAtMs, r.rattleShakeMs)} data-reveal="locked">
        <ChestSprite state="closed" x={CHEST.x} y={CHEST.y} />
      </g>
    );
  }
  const tier = play.kind === "loot" ? play.tier : null;
  return (
    <g className={!reduced && hop ? "reveal-hop" : undefined} data-reveal={tier ?? "dust"}>
      <g className="reveal-hide" style={anim(t.openAt, 0)}>
        <ChestSprite state="closed" x={CHEST.x} y={CHEST.y} />
      </g>
      <g className="reveal-show" style={anim(t.openAt, 0)}>
        {tier ? (
          <ChestSprite state="open" tier={tier} x={CHEST.x} y={CHEST.y} glowId={glowId} />
        ) : (
          <Sprite rows={CHEST_ROWS.open} palette={DARK_CHEST_PALETTE} x={CHEST.x} y={CHEST.y} />
        )}
      </g>
    </g>
  );
}

/** The item rising out of the chest at (0, 0): popping up, floating, or spinning as it rises (Rare and up). */
export function RisingItem({ slot, tier, t, reduced, rise, glowId, riseMs }: {
  slot: Slot;
  tier: Tier;
  t: RevealTimeline;
  reduced: boolean;
  rise: "pop" | "float" | "spin";
  glowId?: string;
  /** Defaults to the timeline's rise. */
  riseMs?: number;
}) {
  const sprite = <ItemSprite slot={slot} tier={tier} glowId={glowId} />;
  if (reduced) {
    return (
      <g className="reveal-fade-in" style={anim(0, 0)} data-reveal="item">
        {sprite}
      </g>
    );
  }
  const dur = riseMs ?? t.riseEnd - t.openAt;
  const cls = rise === "float" ? "reveal-float" : rise === "spin" ? "reveal-spin-rise" : "reveal-pop";
  return (
    <g className={cls} style={anim(t.openAt, dur)} data-reveal="item">
      {rise === "spin" ? (
        <g className="reveal-spin" style={anim(t.openAt, dur)}>
          {sprite}
        </g>
      ) : (
        sprite
      )}
    </g>
  );
}

/** Rays in the tier's colours turning behind the item; more and longer with the tier (none for Common). */
function Rays({ tier, fx, t, r }: { tier: Tier; fx: TierEffects; t: RevealTimeline; r: RevealTimings }) {
  if (fx.rays === 0) return null;
  const c = TIER_COLORS[tier];
  const half = (Math.PI / fx.rays) * 0.45;
  const center = { x: REVEAL_REST.x + ITEM_SIZE / 2, y: REVEAL_REST.y + ITEM_SIZE / 2 };
  return (
    <g transform={`translate(${center.x} ${center.y})`} data-reveal="rays" data-count={fx.rays}>
      <g className="reveal-wash" style={anim(t.openAt, t.holdEnd + r.raysFadeMs - t.openAt, { "--peak": 1 })}>
        <g className="reveal-rays" style={anim(t.openAt, t.holdEnd - t.openAt)}>
          {Array.from({ length: fx.rays }, (_, i) => {
            const a = (i / fx.rays) * Math.PI * 2;
            const p = (d: number) => `${(Math.cos(a + d) * fx.rayLength).toFixed(2)},${(Math.sin(a + d) * fx.rayLength).toFixed(2)}`;
            return <polygon key={i} points={`0,0 ${p(-half)} ${p(half)}`} fill={i % 2 ? c.light : c.base} opacity={0.55} />;
          })}
        </g>
      </g>
    </g>
  );
}

/** Common's puff of dust; sparks in the tier's colours from Epic up. */
function LootParticles({ tier, fx, t, reduced, r }: { tier: Tier; fx: TierEffects; t: RevealTimeline; reduced: boolean; r: RevealTimings }) {
  if (reduced) return null;
  if (fx.rays === 0) {
    return (
      <g data-reveal="puff">
        {fan(5, 160).map(({ dx, dy, i }) => (
          <rect key={i} x={CHEST_MOUTH.x} y={CHEST_MOUTH.y - 1} width={2} height={2} fill="#9ca3af" className="reveal-dust" style={anim(t.openAt, r.puffMs, { "--dx": `${dx * 8}px`, "--dy": `${dy * 6}px` })} />
        ))}
      </g>
    );
  }
  if (fx.sparks === 0) return null;
  return <Sparks tier={tier} count={fx.sparks} reach={fx.sparkReach} at={t.openAt} r={r} />;
}

/** `count` sparks in the tier's colours flying up to `reach` scene pixels out of the chest. */
export function Sparks({ tier, count, reach, at, r = GAME_CONFIG.reveal }: { tier: Tier; count: number; reach: number; at: number; r?: RevealTimings }) {
  const c = TIER_COLORS[tier];
  return (
    <g data-reveal="sparks" data-count={count}>
      {fan(count).map(({ dx, dy, i }) => (
        <rect
          key={i}
          x={CHEST_MOUTH.x}
          y={CHEST_MOUTH.y - 1}
          width={i % 3 === 0 ? 2 : 1}
          height={i % 3 === 0 ? 2 : 1}
          fill={i % 2 ? c.light : c.base}
          className="reveal-spark"
          style={anim(at + (i % 4) * r.sparkWaveMs, r.sparkMs, { "--dx": `${dx * reach}px`, "--dy": `${dy * reach}px` })}
        />
      ))}
    </g>
  );
}

/** The room's light in the tier's colour, and Legendary's flash. */
function LootLight({ tier, fx, t, reduced, r }: { tier: Tier; fx: TierEffects; t: RevealTimeline; reduced: boolean; r: RevealTimings }) {
  const c = TIER_COLORS[tier];
  if (reduced) {
    return fx.wash > 0 ? (
      <g className="reveal-fade-in" style={anim(0, 0)}>
        <rect {...ROOM_WIDE} fill={c.base} opacity={fx.wash} />
      </g>
    ) : null;
  }
  return (
    <>
      {fx.wash > 0 && <rect {...ROOM_WIDE} fill={c.base} className="reveal-wash" style={anim(t.openAt, t.flyEnd - t.openAt, { "--peak": fx.wash })} />}
      {fx.flash > 0 && <RoomFlash at={t.openAt} peak={fx.flash} color={c.gem} r={r} />}
    </>
  );
}

export function RoomFlash({ at, peak, color = "#ffffff", r = GAME_CONFIG.reveal }: { at: number; peak: number; color?: string; r?: RevealTimings }) {
  return <rect {...ROOM_WIDE} fill={color} className="reveal-flash" style={anim(at, r.flashMs, { "--peak": peak })} data-reveal="flash" />;
}

/** The two failures: the chest rattles and a padlock pops up (wrong answer), or it opens dark, to dust and moths (timeout). */
export function FailureEffects({ failure, t, reduced, r = GAME_CONFIG.reveal }: { failure: "locked" | "dust"; t: RevealTimeline; reduced: boolean; r?: RevealTimings }) {
  const until = t.holdEnd + r.failLingerMs;
  if (failure === "locked") {
    return (
      <g data-reveal="padlock">
        <g transform={`translate(${CHEST_MOUTH.x - 3} ${CHEST.y - 9})`}>
          <g className={reduced ? "reveal-fade-in" : "reveal-padlock"} style={anim(r.padlockAtMs, until - r.padlockAtMs)}>
            <Sprite rows={PADLOCK_ROWS} palette={PADLOCK_PALETTE} />
          </g>
        </g>
        {!reduced &&
          fan(4, 120).map(({ dx, i }) => (
            <rect key={i} x={CHEST.x + 2 + i * 4} y={FLOOR_Y - 1} width={1} height={1} fill="#9ca3af" className="reveal-dust" style={anim(r.padlockAtMs + i * 120, 500, { "--dx": `${dx * 4}px`, "--dy": "-3px" })} />
          ))}
      </g>
    );
  }
  if (reduced) {
    return (
      <g data-reveal="dust">
        <g className="reveal-fade-in" style={anim(0, 0)}>
          <rect {...ROOM_WIDE} fill="#000" opacity={0.25} />
        </g>
        <g className="reveal-fade-in" style={anim(0, 0)}>
          {[0, 1, 2, 3, 4].map((i) => (
            <rect key={i} x={CHEST_MOUTH.x - 6 + i * 3} y={CHEST_MOUTH.y - 6 - (i % 2) * 3} width={2} height={2} fill="#9ca3af" opacity={0.7} />
          ))}
        </g>
      </g>
    );
  }
  return (
    <g data-reveal="dust">
      {fan(14, 150).map(({ dx, dy, i }) => (
        <rect
          key={i}
          x={CHEST_MOUTH.x - 1}
          y={CHEST_MOUTH.y - 1}
          width={i % 3 === 0 ? 2 : 1}
          height={i % 3 === 0 ? 2 : 1}
          fill={i % 2 ? "#9ca3af" : "#6b7280"}
          className="reveal-dust"
          style={anim(t.openAt + (i % 5) * 50, r.dustMs, { "--dx": `${dx * 14}px`, "--dy": `${dy * 20}px` })}
        />
      ))}
      {[-1, 1].map((side, i) => (
        <rect key={side} x={CHEST_MOUTH.x + side * 2} y={CHEST_MOUTH.y - 2} width={2} height={1} fill="#d6d3d1" className="reveal-moth" style={anim(t.openAt + 120 + i * 140, r.mothMs, { "--dx": `${side * 10}px` })} />
      ))}
      <rect {...ROOM_WIDE} fill="#000" className="reveal-wash" style={anim(t.openAt, until - t.openAt, { "--peak": 0.25 })} />
    </g>
  );
}
