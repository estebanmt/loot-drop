"use client";

import { useRunCharacter } from "@/lib/character/run-character";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

import type { Slot } from "@/lib/items/names";
import { pixelScale, type StageFit } from "@/lib/viewport/geometry";

import { ADVENTURER_SIZE, AdventurerSprite, type AdventurerPose } from "./adventurer";
import { Boss, BossRoom } from "./boss";
import type { BossFightPlan, Loadout } from "./boss-fight";
import { BossFightLayer } from "./boss-fight-frame";
import type { BossDesignId } from "./bosses";
import { ChestSprite } from "./chest";
import { ROOM_COLORS } from "./colors";
import { DOOR_SIZE, DoorSprite } from "./door";
import { Fighter } from "./fighter";
import { revealLayers } from "./reveal";
import { FLOOR_Y, RoomBackgroundSprite, SCENE } from "./room-background";
import { CHEST, DOOR, SCENE_X } from "./room-layout";
import type { ChestPlay, RevealTimeline } from "./sequence";
import { svgId } from "./sprite";

/**
 * A room as the player sees it (PLAN.md step 13, DECISIONS L1–L2): drawn at a whole-number pixel scale inside
 * whatever box the layout gives it, with the brick wall and floor continued around it. What happens in the room
 * (where the adventurer is, the chest, the loot, the door, the fade) comes from `scene`; moves are CSS transitions
 * of `moveMs`, so the room screen only changes the state at each phase. A `reveal` (step 15) replaces the chest
 * and the loot with the chest sequence: its effects run on their own timeline from the moment it is set.
 */

export { CHEST, SCENE_X } from "./room-layout";

export interface SceneState {
  adventurerX: number;
  pose: AdventurerPose;
  /** Duration of the move to `adventurerX`; 0 jumps. */
  moveMs: number;
  doorOpen: boolean;
  /** The room is faded to black (between rooms). */
  dark: boolean;
  fadeMs: number;
  /** The chest sequence after an answer (DECISIONS L3); the chest stands closed while there is none. */
  reveal: SceneReveal | null;
  /** The boss room after room 7 (step 17): drawn instead of the room, its door and its chest. */
  boss: SceneBoss | null;
}

export interface SceneBoss {
  design: BossDesignId;
  /** What the adventurer wears into the fight. */
  loadout: Loadout;
  /** The fight, once it starts (it plays on its own clock from then); null while the adventurer walks in. */
  plan: BossFightPlan | null;
}

export interface SceneReveal {
  play: ChestPlay;
  slot: Slot;
  timeline: RevealTimeline;
  reduced: boolean;
  /** The item has left the room for its inventory slot. */
  flown: boolean;
  /** Changes for each new reveal, so its animations play from the start. */
  key: string | number;
}

/** Where the room is drawn inside its box, for HTML laid over it at scene positions. */
export interface StageGeometry {
  scale: number;
  /** The room's top-left corner in the box (may be negative when cropped). */
  left: number;
  top: number;
  /** The box. */
  width: number;
  height: number;
}

export const IDLE_SCENE: SceneState = {
  adventurerX: SCENE_X.idle,
  pose: "idle",
  moveMs: 0,
  doorOpen: false,
  dark: false,
  fadeMs: 0,
  reveal: null,
  boss: null,
};

function useBoxSize() {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize({ width: Math.round(width), height: Math.round(height) });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, size] as const;
}

export function RoomScene({
  scene = IDLE_SCENE,
  fit = "contain",
  anchor = "bottom",
  min = 1,
  overlay,
  className = "",
  label,
  reserveBottom = 0,
  doorGlow = false,
}: {
  scene?: SceneState;
  /** The open door glows, inviting the adventurer on (step 29 lab, B). */
  doorGlow?: boolean;
  /** Keep this many pixels at the bottom free of the room (the floor continues there), e.g. for a dialogue box. */
  reserveBottom?: number;
  fit?: StageFit;
  anchor?: "center" | "bottom";
  min?: number;
  /**
   * HTML laid over the room (the category banner, the outcome), so text stays legible at any scale; a function
   * gets the room's geometry to place things at scene positions.
   */
  overlay?: ReactNode | ((geometry: StageGeometry) => ReactNode);
  className?: string;
  /** Accessible description of the room; decorative when absent. */
  label?: string;
}) {
  const [box, size] = useBoxSize();
  const look = useRunCharacter();
  const uid = svgId(useId(), "room");
  const room = { width: size.width, height: Math.max(0, size.height - reserveBottom) };
  const scale = pixelScale(room, SCENE, fit, min);
  const w = SCENE.width * scale;
  const h = SCENE.height * scale;
  const left = Math.round((size.width - w) / 2);
  const top = anchor === "bottom" ? room.height - h : Math.round((room.height - h) / 2);
  const position = /\b(absolute|fixed)\b/.test(className) ? "" : "relative";
  const reveal = scene.reveal;
  const layers =
    reveal &&
    revealLayers({
      play: reveal.play,
      slot: reveal.slot,
      t: reveal.timeline,
      reduced: reveal.reduced,
      flown: reveal.flown,
      ids: { item: `${uid}-reveal-item`, chest: `${uid}-reveal-chest` },
    });

  return (
    <div
      ref={box}
      data-scale={scale}
      data-look={look.id}
      className={`${position} min-h-0 overflow-hidden bg-[#211b30] ${className}`}
      {...(label ? { role: "img", "aria-label": label } : {})}
    >
      {size.width > 0 && (
        <>
          <svg className="absolute inset-0" width={size.width} height={size.height} aria-hidden shapeRendering="crispEdges">
            <defs>
              <pattern id={`${uid}-wall`} width={8} height={10} patternUnits="userSpaceOnUse" patternTransform={`translate(${left} ${top}) scale(${scale})`}>
                <rect width={8} height={10} fill={ROOM_COLORS.night} />
                <rect width={7} height={4} fill={ROOM_COLORS.brick} />
                <rect x={-4} y={5} width={7} height={4} fill={ROOM_COLORS.brick} />
                <rect x={4} y={5} width={7} height={4} fill={ROOM_COLORS.brick} />
              </pattern>
            </defs>
            <rect width={size.width} height={size.height} fill={`url(#${uid}-wall)`} />
            <rect y={top + FLOOR_Y * scale} width={size.width} height={size.height} fill={ROOM_COLORS.floor} />
          </svg>
          <svg
            viewBox={`0 0 ${SCENE.width} ${SCENE.height}`}
            width={w}
            height={h}
            className="absolute"
            style={{ left, top, overflow: "visible" }}
            shapeRendering="crispEdges"
            aria-hidden
          >
            <defs>
              {/* Only the reveal's light and long rays reach past the scene, into the wall continued around it. */}
              <clipPath id={`${uid}-scene`}>
                <rect width={SCENE.width} height={SCENE.height} />
              </clipPath>
            </defs>
            {scene.boss ? (
              <g clipPath={`url(#${uid}-scene)`} data-testid="boss-room">
                <BossRoom ambientId={`${uid}-boss-light`} />
                {scene.boss.plan ? (
                  <BossFightLayer plan={scene.boss.plan} design={scene.boss.design} loadout={scene.boss.loadout} uid={`${uid}-fight`} />
                ) : (
                  <>
                    <Boss design={scene.boss.design} />
                    <g style={{ transform: `translateX(${scene.adventurerX}px)`, transition: `transform ${scene.moveMs}ms linear` }}>
                      <Fighter pose={scene.pose === "walk" ? "walk" : "idle"} x={0} loadout={scene.boss.loadout} animated look={look} />
                    </g>
                  </>
                )}
              </g>
            ) : (
              <>
                <g clipPath={`url(#${uid}-scene)`}>
                  <RoomBackgroundSprite />
                </g>
                {doorGlow && <DoorGlow />}
                <DoorSprite open={scene.doorOpen} x={DOOR.x} y={DOOR.y} />
                {layers ? (
                  <g key={`${reveal.key}-under`} data-testid="chest-reveal" data-play={reveal.play.kind === "loot" ? reveal.play.tier : reveal.play.kind}>
                    <defs>{layers.defs}</defs>
                    {layers.back}
                    {layers.chest}
                  </g>
                ) : (
                  <ChestSprite state="closed" x={CHEST.x} y={CHEST.y} />
                )}
                <g clipPath={`url(#${uid}-scene)`}>
                  <g style={{ transform: `translateX(${scene.adventurerX}px)`, transition: `transform ${scene.moveMs}ms linear` }}>
                    <AdventurerSprite pose={scene.pose} y={FLOOR_Y - ADVENTURER_SIZE.height} look={look} />
                  </g>
                </g>
                {layers && (
                  <g key={`${reveal.key}-over`}>
                    {layers.front}
                    {layers.item && <g data-testid="reveal-item">{layers.item}</g>}
                    {layers.overlay}
                  </g>
                )}
              </>
            )}
          </svg>
        </>
      )}
      {typeof overlay === "function" ? size.width > 0 && overlay({ scale, left, top, width: size.width, height: size.height }) : overlay}
      <div
        className="pointer-events-none absolute inset-0 bg-black"
        style={{ opacity: scene.dark ? 1 : 0, transition: `opacity ${scene.fadeMs}ms linear` }}
        aria-hidden
      />
    </div>
  );
}

/**
 * The open door's glow (step 29 lab, B): a pulsing ring of light around its frame, in whole scene pixels, and the
 * doorway's light spilling onto the floor in front of it.
 */
function DoorGlow() {
  const { x, y } = DOOR;
  const w = DOOR_SIZE.width;
  const h = DOOR_SIZE.height;
  return (
    <g data-testid="door-glow" aria-hidden>
      <g className="scene-twinkle" fill="#f6c453" opacity={0.55}>
        <rect x={x + 1} y={y - 2} width={w - 2} height={1} />
        <rect x={x - 1} y={y} width={1} height={h} />
        <rect x={x + w} y={y} width={1} height={h} />
        <rect x={x} y={y - 1} width={1} height={1} />
        <rect x={x + w - 1} y={y - 1} width={1} height={1} />
      </g>
      <g fill="#fff1a8">
        <rect x={x + 2} y={FLOOR_Y} width={w - 4} height={1} opacity={0.35} />
        <rect x={x} y={FLOOR_Y + 1} width={w} height={2} opacity={0.22} />
        <rect x={x - 3} y={FLOOR_Y + 3} width={w + 6} height={2} opacity={0.12} />
      </g>
    </g>
  );
}
