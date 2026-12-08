import { PixelSvg, Sprite, type Palette } from "./sprite";

/**
 * The adventurer (original character, DECISIONS L1): idle, a two-frame walk and the open-chest pose.
 * 12 × 14 sprite pixels, facing right.
 */

export type AdventurerPose = "idle" | "walk" | "reach";

export const ADVENTURER_SIZE = { width: 12, height: 14 } as const;

export const ADVENTURER_PALETTE: Palette = {
  h: "#6b3f1d", // hair
  s: "#f1c27d", // skin
  e: "#1b1b2f", // eye
  c: "#b23a48", // scarf
  t: "#2f9e8f", // tunic
  T: "#22756a", // tunic shade
  b: "#7a4a1e", // belt
  y: "#f6d04d", // buckle
  p: "#3d3a5c", // trousers
  k: "#4a2c17", // boots
};

const HEAD = ["...hhhh.....", "..hhhhhhh...", "..hhsssss...", "..hssesse...", "..hsssss....", "...cccc....."];

const BODY_IDLE = ["..tttttts...", ".sTttttts...", ".s.tbybt....", "...pppp....."];
const BODY_REACH = ["..ttttttss..", "..Tttttt.ss.", "...tbybt....", "...pppp....."];

const LEGS_STAND = ["...p..p.....", "...p..p.....", "..kk..kk....", "..kk..kk...."];
const LEGS_STRIDE = ["..p....p....", ".p......p...", ".kk.....kk..", "kk.......kk."];
const LEGS_KNEEL = ["...pppp.....", "..pp..pp....", "..kk...kk...", ".kk.....kk.."];

export const ADVENTURER_FRAMES = {
  idle: [...HEAD, ...BODY_IDLE, ...LEGS_STAND],
  walkB: [...HEAD, ...BODY_IDLE, ...LEGS_STRIDE],
  reach: [...HEAD, ...BODY_REACH, ...LEGS_KNEEL],
} as const;

/** The adventurer as an SVG group at (x, y), for composing scenes. `animated` runs the idle bob or the walk cycle. */
export function AdventurerSprite({ pose, x = 0, y = 0, animated = true, facing = "right" }: {
  pose: AdventurerPose;
  x?: number;
  y?: number;
  animated?: boolean;
  facing?: "left" | "right";
}) {
  const flip = facing === "left" ? `translate(${x * 2 + ADVENTURER_SIZE.width} 0) scale(-1 1)` : undefined;
  let body;
  if (pose === "walk" && animated) {
    body = (
      <>
        <Sprite rows={ADVENTURER_FRAMES.idle} palette={ADVENTURER_PALETTE} x={x} y={y} className="scene-frame-a" />
        <Sprite rows={ADVENTURER_FRAMES.walkB} palette={ADVENTURER_PALETTE} x={x} y={y} className="scene-frame-b" />
      </>
    );
  } else {
    const rows = pose === "reach" ? ADVENTURER_FRAMES.reach : pose === "walk" ? ADVENTURER_FRAMES.walkB : ADVENTURER_FRAMES.idle;
    body = <Sprite rows={rows} palette={ADVENTURER_PALETTE} x={x} y={y} className={pose === "idle" && animated ? "scene-bob" : undefined} />;
  }
  return <g transform={flip}>{body}</g>;
}

/** The adventurer on its own. */
export function Adventurer({ pose = "idle", pixel = 4, animated = true, facing, label, className }: {
  pose?: AdventurerPose;
  pixel?: number;
  animated?: boolean;
  facing?: "left" | "right";
  label: string;
  className?: string;
}) {
  return (
    <PixelSvg width={ADVENTURER_SIZE.width} height={ADVENTURER_SIZE.height + 1} pixel={pixel} label={label} className={className}>
      <AdventurerSprite pose={pose} y={1} animated={animated} facing={facing} />
    </PixelSvg>
  );
}
