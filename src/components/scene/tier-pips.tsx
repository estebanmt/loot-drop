import { TIERS, type Tier } from "@/lib/rarity/tiers";

import { TIER_COLORS } from "./colors";
import { PixelSvg, Sprite } from "./sprite";

/**
 * Tier pips (DECISIONS L8, step 26): a tier also reads without its colour, as 1 to 5 lit pips of 5, Common one and
 * Legendary five, the rest faint. One sprite pixel each with a one-pixel gap: a 9 × 1 strip drawn under an item icon
 * (`ItemIcon`'s `pips`) or on its own as a bullet or legend (`TierPips`).
 */

export const PIPS_SIZE = { width: 9, height: 1 } as const;
/** Sprite pixels an icon grows by to hold its pips: a one-pixel gap, then the strip. */
export const PIPS_EXTRA_HEIGHT = 2;
/** Unlit pips: faint, so the count reads as "n of 5". */
export const UNLIT_PIP = "rgba(255,255,255,0.22)";

/** 1 (Common) to 5 (Legendary). */
export const tierRank = (tier: Tier): number => TIERS.indexOf(tier) + 1;

export const pipRows = (tier: Tier): readonly string[] => [Array.from({ length: TIERS.length }, (_, i) => (i < tierRank(tier) ? "f" : "e")).join(".")];

/** The strip as an SVG group at (x, y), in sprite pixels. `unlit` colours the faint pips (darker on a light page). */
export function PipsSprite({ tier, x = 0, y = 0, lit = TIER_COLORS[tier].light, unlit = UNLIT_PIP }: { tier: Tier; x?: number; y?: number; lit?: string; unlit?: string }) {
  return <Sprite rows={pipRows(tier)} palette={{ f: lit, e: unlit }} x={x} y={y} />;
}

/** The strip on its own (reveal bullets, the stats legend). `label` names it ("Raro, 3 de 5"); without one it's decorative. */
export function TierPips({ tier, pixel = 2, label, lit, unlit, className }: { tier: Tier; pixel?: number; label?: string; lit?: string; unlit?: string; className?: string }) {
  return (
    <PixelSvg width={PIPS_SIZE.width} height={PIPS_SIZE.height} pixel={pixel} label={label} decorative={!label} className={className}>
      <PipsSprite tier={tier} lit={lit} unlit={unlit} />
    </PixelSvg>
  );
}
