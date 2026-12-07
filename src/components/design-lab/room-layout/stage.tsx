"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import { AdventurerSprite } from "@/components/scene/adventurer";
import { ChestSprite } from "@/components/scene/chest";
import { DoorSprite } from "@/components/scene/door";
import { ROOM_COLORS } from "@/components/scene/colors";
import { FLOOR_Y, RoomBackgroundSprite, SCENE } from "@/components/scene/room-background";
import { pixelScale, type StageFit } from "@/lib/viewport/geometry";

/**
 * The room drawn at a whole-number pixel scale inside whatever box the layout gives it (DECISIONS L1: crisp
 * pixels). "contain" shows the whole room; "cover" fills the box and crops; "width" spans the width. Space the
 * room doesn't cover continues its brick wall and floor, so the room never floats in a box. The category banner
 * is HTML laid over the scene (`overlay`), so it stays legible at any scale.
 */
export function PixelStage({
  fit = "contain",
  anchor = "bottom",
  min = 1,
  overlay,
  className = "",
}: {
  fit?: StageFit;
  anchor?: "center" | "bottom";
  min?: number;
  overlay?: ReactNode;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize({ width: Math.round(width), height: Math.round(height) });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const scale = pixelScale(size, SCENE, fit, min);
  const w = SCENE.width * scale;
  const h = SCENE.height * scale;
  const left = Math.round((size.width - w) / 2);
  const position = /\b(absolute|fixed)\b/.test(className) ? "" : "relative";
  const top = anchor === "bottom" ? size.height - h : Math.round((size.height - h) / 2);
  const patternId = `wall-${scale}-${left}-${top}`;
  return (
    <div ref={box} data-stage={scale} className={`${position} min-h-0 overflow-hidden bg-[#211b30] ${className}`}>
      {size.width > 0 && (
        <svg className="absolute inset-0" width={size.width} height={size.height} aria-hidden shapeRendering="crispEdges">
          <defs>
            <pattern id={patternId} width={8} height={10} patternUnits="userSpaceOnUse" patternTransform={`translate(${left} ${top}) scale(${scale})`}>
              <rect width={8} height={10} fill={ROOM_COLORS.night} />
              <rect width={7} height={4} fill={ROOM_COLORS.brick} />
              <rect x={-4} y={5} width={7} height={4} fill={ROOM_COLORS.brick} />
              <rect x={4} y={5} width={7} height={4} fill={ROOM_COLORS.brick} />
            </pattern>
          </defs>
          <rect width={size.width} height={size.height} fill={`url(#${patternId})`} />
          <rect y={top + FLOOR_Y * scale} width={size.width} height={size.height} fill={ROOM_COLORS.floor} />
        </svg>
      )}
      {size.width > 0 && (
        <svg
          viewBox={`0 0 ${SCENE.width} ${SCENE.height}`}
          width={w}
          height={h}
          className="absolute"
          style={{ left, top }}
          shapeRendering="crispEdges"
          aria-hidden
        >
          <RoomBackgroundSprite />
          <DoorSprite x={94} y={FLOOR_Y - 22} />
          <ChestSprite state="closed" x={48} y={FLOOR_Y - 10} />
          <AdventurerSprite pose="idle" x={30} y={FLOOR_Y - 14} />
        </svg>
      )}
      {overlay}
      <span className="pointer-events-none absolute right-1 bottom-1 rounded bg-black/50 px-1 font-mono text-[9px] text-white/70">{scale}×</span>
    </div>
  );
}
