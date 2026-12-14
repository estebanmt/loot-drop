import { useId } from "react";

import type { Slot } from "@/lib/items/names";
import type { Tier } from "@/lib/rarity/tiers";

import { TIER_COLORS } from "./colors";
import { GlowFilter, PixelSvg, Sprite, svgId, type Palette } from "./sprite";
import { PIPS_EXTRA_HEIGHT, PipsSprite } from "./tier-pips";

/**
 * The 7 slot items (10 × 10), coloured by tier: metal in the tier's colours, a gem that brightens from Epic up,
 * and twinkling sparkles on Legendary. `tier = null` draws the empty slot's faint silhouette.
 */

export const ITEM_SIZE = 10;

// o outline · l light · m main · d dark · g gem · r leather · c chain · k visor
export const ITEM_ROWS: Record<Slot, readonly string[]> = {
  weapon: [
    "....oo....",
    "...olmo...",
    "...olmo...",
    "...olmo...",
    "...olmo...",
    "...olmo...",
    ".oddggddo.",
    "...orro...",
    "...orro...",
    "...oddo...",
  ],
  offHand: [
    ".oooooooo.",
    "olllmmmmdo",
    "olmmmmmmdo",
    "olmmggmmdo",
    "olmmggmmdo",
    "olmmmmmmdo",
    ".olmmmmdo.",
    ".ommmmmdo.",
    "..ommmdo..",
    "...oooo...",
  ],
  helm: [
    "...oooo...",
    "..ollmmo..",
    ".ollmmmdo.",
    "olmmggmmdo",
    "olmmmmmmdo",
    "olkkkkkkdo",
    "olmo..omdo",
    "olmo..omdo",
    "oddo..oddo",
    "oooo..oooo",
  ],
  chestArmour: [
    ".ooo..ooo.",
    "olldoodmmo",
    "olmmmmmmmo",
    ".olmggmmo.",
    ".olmggmmo.",
    ".olmmmmdo.",
    ".olmmmmdo.",
    ".orrrrrro.",
    ".olmmmmdo.",
    "..oooooo..",
  ],
  gloves: [
    "..oooooo..",
    ".olmlmlmo.",
    ".olmlmlmo.",
    ".ommmmmmo.",
    ".ommmmmmoo",
    ".ommmmmmlo",
    ".ommmmmmo.",
    ".oggmmmmo.",
    ".orrrrrro.",
    ".oooooooo.",
  ],
  boots: [
    ".oooo.....",
    ".ogdo.....",
    ".olmo.....",
    ".olmo.....",
    ".olmo.....",
    ".olmmoo...",
    ".olmmmmoo.",
    ".olmmmmmdo",
    ".orrrrrrro",
    ".ooooooooo",
  ],
  trinket: [
    ".c......c.",
    "..c....c..",
    "...c..c...",
    "....cc....",
    "...oooo...",
    "..olmmdo..",
    ".olmggmdo.",
    ".ommggmdo.",
    "..ommmdo..",
    "...oooo...",
  ],
};

const SPARKLES = [
  [0, 1],
  [9, 8],
  [8, 0],
] as const;

export function itemPalette(tier: Tier | null): Palette {
  if (tier === null) {
    const faint = "#3b3452";
    return { o: "#7d7598", l: faint, m: faint, d: faint, g: faint, r: faint, c: "#7d7598", k: faint };
  }
  const c = TIER_COLORS[tier];
  const brightGem = tier === "epic" || tier === "legendary";
  return { o: "#14101f", l: c.light, m: c.base, d: c.dark, g: brightGem ? c.gem : c.light, r: "#7a4a1e", c: "#cbd5e1", k: "#14101f" };
}

/** An item as an SVG group at (x, y), in sprite pixels. */
export function ItemSprite({ slot, tier, x = 0, y = 0, glowId, animated = true }: {
  slot: Slot;
  tier: Tier | null;
  x?: number;
  y?: number;
  glowId?: string;
  animated?: boolean;
}) {
  return (
    <g>
      <g filter={glowId && tier ? `url(#${glowId})` : undefined}>
        <Sprite rows={ITEM_ROWS[slot]} palette={itemPalette(tier)} x={x} y={y} />
      </g>
      {tier === "legendary" && (
        <g className={animated ? "scene-twinkle" : undefined}>
          {SPARKLES.map(([sx, sy]) => (
            <rect key={`${sx}-${sy}`} x={x + sx} y={y + sy} width={1} height={1} fill={TIER_COLORS.legendary.gem} />
          ))}
        </g>
      )}
    </g>
  );
}

/**
 * An item icon on its own (inventory, result, reveal). `glow` adds the tier's halo. `pips` adds the tier's pips under
 * it (DECISIONS L8); the room for them is kept on empty and pending slots too, so a row of icons stays aligned.
 */
export function ItemIcon({ slot, tier, glow = false, pixel = 3, label, animated = true, pips = false, className }: {
  slot: Slot;
  tier: Tier | null;
  glow?: boolean;
  pixel?: number;
  label: string;
  animated?: boolean;
  pips?: boolean;
  className?: string;
}) {
  const glowId = svgId(useId(), "item-glow");
  const pad = glow ? 2 : 0;
  const extra = pips ? PIPS_EXTRA_HEIGHT : 0;
  return (
    <PixelSvg
      width={ITEM_SIZE + pad * 2}
      height={ITEM_SIZE + pad * 2 + extra}
      pixel={pixel}
      label={label}
      className={className}
      defs={glow && tier ? <GlowFilter id={glowId} color={TIER_COLORS[tier].base} strength={tier === "legendary" ? 1.5 : 1} /> : undefined}
    >
      <ItemSprite slot={slot} tier={tier} x={pad} y={pad} glowId={glow && tier ? glowId : undefined} animated={animated} />
      {pips && tier && <PipsSprite tier={tier} x={pad} y={pad + ITEM_SIZE + 1} />}
    </PixelSvg>
  );
}
