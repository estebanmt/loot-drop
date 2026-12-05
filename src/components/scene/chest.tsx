import { useId } from "react";

import type { Tier } from "@/lib/rarity/tiers";

import { TIER_COLORS } from "./colors";
import { GlowFilter, PixelSvg, Sprite, svgId, type Palette } from "./sprite";

/** The treasure chest (16 × 10): closed, or open with light in the tier's colour spilling out. */

export type ChestState = "closed" | "open";

export const CHEST_SIZE = { width: 16, height: 10 } as const;

const BASE: Palette = { w: "#2a1a0e", d: "#8b5a2b", D: "#6d4320", g: "#e0b04a", y: "#fff1a8", k: "#140c06" };

const CLOSED = [
  "..wwwwwwwwwwww..",
  ".wddddddddddddw.",
  ".wDDDDDDDDDDDDw.",
  "wggggggggggggggw",
  "wddddddgyygddddw",
  "wDDDDDDgyygDDDDw",
  "wddddddggggddddw",
  "wggggggggggggggw",
  "wDDDDDDDDDDDDDDw",
  "wwwwwwwwwwwwwwww",
];

const OPEN = [
  ".wwwwwwwwwwwwww.",
  ".wddddddddddddw.",
  ".wggggggggggggw.",
  ".wDDDDDDDDDDDDw.",
  "wwwwwwwwwwwwwwww",
  "wkllLLLLLLLLllkw",
  "wggggggggggggggw",
  "wddddddggggddddw",
  "wDDDDDDDDDDDDDDw",
  "wwwwwwwwwwwwwwww",
];

export const CHEST_ROWS = { closed: CLOSED, open: OPEN } as const;

/** Light inside an open chest: the tier's colours, or warm gold before the tier is known. */
const lightPalette = (tier: Tier | null): Palette =>
  tier ? { l: TIER_COLORS[tier].base, L: TIER_COLORS[tier].gem } : { l: "#f6c453", L: "#fff1a8" };

export function ChestSprite({ state, tier = null, x = 0, y = 0, glowId }: { state: ChestState; tier?: Tier | null; x?: number; y?: number; glowId?: string }) {
  const palette = { ...BASE, ...lightPalette(tier) };
  if (state === "closed") return <Sprite rows={CLOSED} palette={palette} x={x} y={y} />;
  return (
    <g>
      {glowId && <rect x={x + 3} y={y + 4} width={10} height={2} fill={tier ? TIER_COLORS[tier].base : "#f6c453"} filter={`url(#${glowId})`} opacity={0.9} />}
      <Sprite rows={OPEN} palette={palette} x={x} y={y} />
    </g>
  );
}

/** The chest on its own; an open chest glows in the tier's colour. */
export function Chest({ state = "closed", tier = null, pixel = 4, label, className }: {
  state?: ChestState;
  tier?: Tier | null;
  pixel?: number;
  label: string;
  className?: string;
}) {
  const glowId = svgId(useId(), "chest-glow");
  const color = tier ? TIER_COLORS[tier].base : "#f6c453";
  return (
    <PixelSvg
      width={CHEST_SIZE.width + 4}
      height={CHEST_SIZE.height + 4}
      pixel={pixel}
      label={label}
      className={className}
      defs={<GlowFilter id={glowId} color={color} strength={1.4} />}
    >
      <ChestSprite state={state} tier={tier} x={2} y={3} glowId={state === "open" ? glowId : undefined} />
    </PixelSvg>
  );
}
