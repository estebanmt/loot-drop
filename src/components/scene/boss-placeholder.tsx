import { PixelSvg, Sprite, type Palette } from "./sprite";

/** A stand-in for the boss (24 × 22) until its design lab (step 16): a horned shadow with glowing eyes. */

export const BOSS_SIZE = { width: 24, height: 22 } as const;

export const BOSS_PALETTE: Palette = { o: "#0b0812", b: "#2a1f3d", B: "#3b2c55", h: "#d9d2c3", e: "#ff3b3b", E: "#ffd0d0", t: "#f5f5f5" };

export const BOSS_ROWS = [
  "..hh................hh..",
  "..hhh..............hhh..",
  "...hhh....oooo....hhh...",
  "....hhhooobbbbooohhh....",
  ".....hobbbbbbbbbboh.....",
  ".....obbbbbbbbbbbbo.....",
  "....obbEebbbbbbeEbbo....",
  "....obbeebbbbbbeebbo....",
  "....obbbbbbbbbbbbbbo....",
  "....obbbtbtbtbtbbbbo....",
  "...oobbbbbbbbbbbbbboo...",
  "..obbobbbbbbbbbbbbobbo..",
  ".obbbobBBBBBBBBBBobbbbo.",
  ".obbo.oBBBBBBBBBBo.obbo.",
  ".obo..oBBBBBBBBBBo..obo.",
  ".oo...obbbbbbbbbbo...oo.",
  "......obbbbbbbbbbo......",
  "......obbbo..obbbo......",
  "......obbbo..obbbo......",
  ".....obbbbo..obbbbo.....",
  ".....oooooo..oooooo.....",
  "........................",
];

export function BossSprite({ x = 0, y = 0, animated = true }: { x?: number; y?: number; animated?: boolean }) {
  return <Sprite rows={BOSS_ROWS} palette={BOSS_PALETTE} x={x} y={y} className={animated ? "scene-bob" : undefined} />;
}

export function BossPlaceholder({ pixel = 4, label, animated = true, className }: { pixel?: number; label: string; animated?: boolean; className?: string }) {
  return (
    <PixelSvg width={BOSS_SIZE.width} height={BOSS_SIZE.height} pixel={pixel} label={label} className={className}>
      <BossSprite animated={animated} />
    </PixelSvg>
  );
}
