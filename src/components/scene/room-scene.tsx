"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

import type { Slot } from "@/lib/items/names";
import type { Tier } from "@/lib/rarity/tiers";
import { pixelScale, type StageFit } from "@/lib/viewport/geometry";

import { AdventurerSprite, type AdventurerPose } from "./adventurer";
import { ChestSprite } from "./chest";
import { ROOM_COLORS, TIER_COLORS } from "./colors";
import { DoorSprite } from "./door";
import { ItemSprite } from "./item-icon";
import { FLOOR_Y, RoomBackgroundSprite, SCENE } from "./room-background";
import { GlowFilter, svgId } from "./sprite";

/**
 * A room as the player sees it (PLAN.md step 13, DECISIONS L1–L2): drawn at a whole-number pixel scale inside
 * whatever box the layout gives it, with the brick wall and floor continued around it. What happens in the room
 * (where the adventurer is, the chest, the loot, the door, the fade) comes from `scene`; moves are CSS transitions
 * of `moveMs`, so the room screen only changes the state at each phase.
 */

export const SCENE_X = {
  /** Just outside the left edge. */
  entry: -14,
  /** Waiting beside the chest. */
  idle: 26,
  /** Kneeling at the chest. */
  chest: 35,
  /** In the doorway. */
  door: 96,
} as const;

export const CHEST = { x: 48, y: FLOOR_Y - 10, width: 16 };
const DOOR = { x: 94, y: FLOOR_Y - 22 };

export interface SceneState {
  adventurerX: number;
  pose: AdventurerPose;
  /** Duration of the move to `adventurerX`; 0 jumps. */
  moveMs: number;
  chest: "closed" | "open" | "rattle";
  /** The loot shown above the open chest. */
  item: { slot: Slot; tier: Tier } | null;
  /** The loot has risen out of the chest (animated over `moveMs` of the opening). */
  itemUp: boolean;
  doorOpen: boolean;
  /** The room is faded to black (between rooms). */
  dark: boolean;
  fadeMs: number;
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
  chest: "closed",
  item: null,
  itemUp: false,
  doorOpen: false,
  dark: false,
  fadeMs: 0,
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
}: {
  scene?: SceneState;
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
  const uid = svgId(useId(), "room");
  const room = { width: size.width, height: Math.max(0, size.height - reserveBottom) };
  const scale = pixelScale(room, SCENE, fit, min);
  const w = SCENE.width * scale;
  const h = SCENE.height * scale;
  const left = Math.round((size.width - w) / 2);
  const top = anchor === "bottom" ? room.height - h : Math.round((room.height - h) / 2);
  const position = /\b(absolute|fixed)\b/.test(className) ? "" : "relative";
  const tierColor = scene.item ? TIER_COLORS[scene.item.tier].base : undefined;
  const itemMs = scene.itemUp ? Math.max(scene.moveMs, 200) : 0;

  return (
    <div
      ref={box}
      data-scale={scale}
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
            style={{ left, top }}
            shapeRendering="crispEdges"
            aria-hidden
          >
            <defs>
              {tierColor && <GlowFilter id={`${uid}-glow`} color={tierColor} strength={scene.item?.tier === "legendary" ? 1.6 : 1.1} />}
              {tierColor && <GlowFilter id={`${uid}-chest`} color={tierColor} strength={1.4} />}
            </defs>
            <RoomBackgroundSprite ambient={scene.chest === "open" ? tierColor : undefined} ambientId={`${uid}-ambient`} />
            <DoorSprite open={scene.doorOpen} x={DOOR.x} y={DOOR.y} />
            <g className={scene.chest === "rattle" ? "scene-rattle" : undefined}>
              <ChestSprite
                state={scene.chest === "open" ? "open" : "closed"}
                tier={scene.chest === "open" ? (scene.item?.tier ?? null) : null}
                x={CHEST.x}
                y={CHEST.y}
                glowId={scene.chest === "open" && tierColor ? `${uid}-chest` : undefined}
              />
            </g>
            {scene.item && (
              <g
                style={{
                  transform: `translateY(${scene.itemUp ? -14 : 0}px)`,
                  opacity: scene.itemUp ? 1 : 0,
                  transition: `transform ${itemMs}ms ease-out, opacity ${itemMs}ms ease-out`,
                }}
              >
                <g className={scene.itemUp ? "scene-float" : undefined}>
                  <ItemSprite slot={scene.item.slot} tier={scene.item.tier} x={CHEST.x + 3} y={CHEST.y} glowId={`${uid}-glow`} />
                </g>
              </g>
            )}
            <g style={{ transform: `translateX(${scene.adventurerX}px)`, transition: `transform ${scene.moveMs}ms linear` }}>
              <AdventurerSprite pose={scene.pose} y={FLOOR_Y - 14} />
            </g>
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
