import { useId } from "react";

import { ROOM_COLORS as R } from "./colors";
import { PixelSvg, Sprite, svgId } from "./sprite";

/**
 * The dungeon room (DECISIONS L1): brick wall, plank floor and two flickering torches. Scenes are
 * 112 × 70 sprite pixels; the floor starts at FLOOR_Y. `ambient` washes the room in a colour (a tier's light).
 */

export const SCENE = { width: 112, height: 70 } as const;
export const FLOOR_Y = 56;

const TORCH_STICK = ["w", "w", "w", "w"];
const TORCH_FLAME = [".f.", "fFf", "FyF", ".F."];

export function TorchSprite({ x, y, animated = true }: { x: number; y: number; animated?: boolean }) {
  return (
    <g>
      <Sprite rows={TORCH_STICK} palette={{ w: "#6b4a2b" }} x={x + 1} y={y + 4} />
      <g className={animated ? "scene-flicker" : undefined}>
        <Sprite rows={TORCH_FLAME} palette={{ f: "#ffb347", F: "#ff7b25", y: "#fff1a8" }} x={x} y={y} />
      </g>
    </g>
  );
}

export function RoomBackgroundSprite({ ambient, ambientId, animated = true }: { ambient?: string; ambientId?: string; animated?: boolean }) {
  const bricks = [];
  for (let row = 0; row * 5 < FLOOR_Y; row++) {
    for (let col = -1; col * 8 < SCENE.width; col++) {
      const x = col * 8 + (row % 2 ? 4 : 0);
      const light = (row * 7 + col * 3) % 5 === 0;
      bricks.push(<rect key={`${row}-${col}`} x={x} y={row * 5} width={7} height={4} fill={light ? R.brickLight : R.brick} />);
    }
  }
  const planks = [];
  for (let i = 0; i * 9 < SCENE.width; i++) planks.push(<rect key={i} x={i * 9 + (i % 2)} y={FLOOR_Y} width={8} height={1} fill={R.floorLight} />);
  return (
    <g>
      <g shapeRendering="crispEdges">
        <rect width={SCENE.width} height={SCENE.height} fill={R.night} />
        {bricks}
        <rect y={FLOOR_Y} width={SCENE.width} height={SCENE.height - FLOOR_Y} fill={R.floor} />
        {planks}
        <rect y={FLOOR_Y + 4} width={SCENE.width} height={1} fill={R.floorDark} />
        <rect y={FLOOR_Y + 9} width={SCENE.width} height={1} fill={R.floorDark} />
      </g>
      <TorchSprite x={8} y={26} animated={animated} />
      <TorchSprite x={78} y={26} animated={animated} />
      {ambient && ambientId && (
        <>
          <radialGradient id={ambientId} cx="0.5" cy="0.75" r="0.55">
            <stop offset="0" stopColor={ambient} stopOpacity="0.28" />
            <stop offset="1" stopColor={ambient} stopOpacity="0" />
          </radialGradient>
          <rect width={SCENE.width} height={SCENE.height} fill={`url(#${ambientId})`} />
        </>
      )}
    </g>
  );
}

/** The empty room on its own. */
export function RoomBackground({ ambient, pixel = 3, label, animated = true, className }: {
  ambient?: string;
  pixel?: number;
  label: string;
  animated?: boolean;
  className?: string;
}) {
  const ambientId = svgId(useId(), "ambient");
  return (
    <PixelSvg width={SCENE.width} height={SCENE.height} pixel={pixel} label={label} className={className}>
      <RoomBackgroundSprite ambient={ambient} ambientId={ambientId} animated={animated} />
    </PixelSvg>
  );
}
