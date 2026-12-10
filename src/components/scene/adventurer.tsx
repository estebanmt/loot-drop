import { ADVENTURER_FRAMES, ADVENTURER_SIZE, frameBounds, PLAIN_PALETTE, type Frame } from "./adventurer-frames";
import { lookPalette, REGULAR_LOOK, type Look } from "./looks";
import { PixelSvg, Sprite, type Palette } from "./sprite";

/**
 * The adventurer (original character, DECISIONS L1) in rooms 1–7: idle, a two-frame walk and the open-chest pose,
 * never wearing loot (every slot letter at its default colour). The pixels live in `adventurer-frames.ts`, shared
 * with the fighter. A 13 × 21 box, facing right; frames may reach outside it.
 */

export type AdventurerPose = "idle" | "walk" | "reach";

export { ADVENTURER_SIZE };

/** The frames each pose shows: a walk swaps between idle and walk. */
const POSE_FRAMES: Record<AdventurerPose, readonly Frame[]> = {
  idle: [ADVENTURER_FRAMES.idle],
  walk: [ADVENTURER_FRAMES.idle, ADVENTURER_FRAMES.walk],
  reach: [ADVENTURER_FRAMES.reach],
};

/** One frame drawn for a box whose top-left is at (x, y). */
export function FrameSprite({ frame, palette, x, y, className }: { frame: Frame; palette: Palette; x: number; y: number; className?: string }) {
  return <Sprite rows={frame.rows} palette={palette} x={x + frame.dx} y={y + frame.dy} className={className} />;
}

/** The SVG transform that mirrors a box at x around its centre (gear and wide frames mirror with it). */
export const mirrorBox = (x: number) => `translate(${x * 2 + ADVENTURER_SIZE.width} 0) scale(-1 1)`;

/**
 * The adventurer as an SVG group with its box's top-left at (x, y). `animated` runs the idle bob or the walk cycle.
 * `look` draws another character (`looks.ts`; same frames and layout), the regular adventurer by default.
 */
export function AdventurerSprite({ pose, x = 0, y = 0, animated = true, facing = "right", look = REGULAR_LOOK }: {
  pose: AdventurerPose;
  x?: number;
  y?: number;
  animated?: boolean;
  facing?: "left" | "right";
  look?: Look;
}) {
  const flip = facing === "left" ? mirrorBox(x) : undefined;
  const frames = look.frames;
  const palette = look === REGULAR_LOOK ? PLAIN_PALETTE : lookPalette(look);
  let body;
  if (pose === "walk" && animated) {
    body = (
      <>
        <FrameSprite frame={frames.idle} palette={palette} x={x} y={y} className="scene-frame-a" />
        <FrameSprite frame={frames.walk} palette={palette} x={x} y={y} className="scene-frame-b" />
      </>
    );
  } else {
    body = <FrameSprite frame={frames[pose]} palette={palette} x={x} y={y} className={pose === "idle" && animated ? "scene-bob" : undefined} />;
  }
  return <g transform={flip}>{body}</g>;
}

/** The adventurer on its own, sized to the frames the pose shows (plus 1 px of headroom for the idle bob). */
export function Adventurer({ pose = "idle", pixel = 4, animated = true, facing, label, className }: {
  pose?: AdventurerPose;
  pixel?: number;
  animated?: boolean;
  facing?: "left" | "right";
  label: string;
  className?: string;
}) {
  const b = frameBounds(POSE_FRAMES[pose]);
  // Facing left mirrors around the box's centre, so the frames' overhang swaps sides.
  const left = facing === "left" ? b.x1 - ADVENTURER_SIZE.width : -b.x0;
  return (
    <PixelSvg width={b.x1 - b.x0} height={b.y1 - b.y0 + 1} pixel={pixel} label={label} className={className}>
      <AdventurerSprite pose={pose} x={left} y={1 - b.y0} animated={animated} facing={facing} />
    </PixelSvg>
  );
}
