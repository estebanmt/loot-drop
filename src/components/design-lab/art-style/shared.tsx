import type { Tier } from "@/lib/rarity/tiers";

/** What every art-style variant draws (PLAN.md step 10). Scenes share one layout: a 320 × 200 room. */
export interface ArtProps {
  /** The adventurer walks across the room (loop) instead of idling. */
  walking: boolean;
  chestOpen: boolean;
  /** Items glow in their tier colour. */
  glow: boolean;
  /** The tier of the item rising from the open chest. */
  tier: Tier;
  /** The category on the banner. */
  banner: string;
}

export type ItemKind = "boots" | "shield" | "helm" | "sword" | "amulet";

/** One item per tier for the lab's item row (any slot can drop any tier in the game). */
export const TIER_ITEMS: Record<Tier, ItemKind> = {
  common: "boots",
  uncommon: "shield",
  rare: "helm",
  epic: "sword",
  legendary: "amulet",
};

/** Tier colours (spec §4: grey, green, blue, purple, orange). */
export const TIER_COLORS: Record<Tier, { base: string; light: string; dark: string }> = {
  common: { base: "#a1a1aa", light: "#e4e4e7", dark: "#52525b" },
  uncommon: { base: "#22c55e", light: "#86efac", dark: "#166534" },
  rare: { base: "#3b82f6", light: "#93c5fd", dark: "#1e3a8a" },
  epic: { base: "#a855f7", light: "#d8b4fe", dark: "#581c87" },
  legendary: { base: "#f97316", light: "#fdba74", dark: "#9a3412" },
};

/** A soft coloured halo (SVG filter, since CSS filters on SVG children aren't reliable everywhere). */
export function GlowFilter({ id, color, strength = 1 }: { id: string; color: string; strength?: number }) {
  return (
    <filter id={id} x="-100%" y="-100%" width="300%" height="300%">
      <feGaussianBlur in="SourceAlpha" stdDeviation={2.5 * strength} result="blur" />
      <feFlood floodColor={color} floodOpacity="0.95" />
      <feComposite in2="blur" operator="in" result="halo" />
      <feMerge>
        <feMergeNode in="halo" />
        <feMergeNode in="halo" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>
  );
}

/** Legendary's extra effect: light rays turning behind the item. */
export function Rays({ cx, cy, color, className }: { cx: number; cy: number; color: string; className?: string }) {
  return (
    <g transform={`translate(${cx} ${cy})`}>
      <g className={className}>
        {Array.from({ length: 12 }, (_, i) => (
          <path key={i} d="M0 0 L-3 -34 L3 -34 Z" fill={color} opacity={i % 2 ? 0.25 : 0.45} transform={`rotate(${i * 30})`} />
        ))}
      </g>
    </g>
  );
}

/** Splits a banner into at most `maxLines` lines of about `maxChars`, ending with "…" if it still doesn't fit. */
export function wrapBanner(text: string, maxChars: number, maxLines = 2): string[] {
  const lines: string[] = [];
  let current = "";
  for (const word of text.trim().split(/\s+/)) {
    const next = current ? `${current} ${word}` : word;
    if (next.length <= maxChars || !current) current = next;
    else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  const last = `${kept[maxLines - 1]} ${lines.slice(maxLines).join(" ")}`;
  kept[maxLines - 1] = last.length > maxChars ? `${last.slice(0, maxChars - 1).trimEnd()}…` : last;
  return kept;
}

/** SVG banner text: one line centred on `y`, or two lines around it. */
export function BannerText({ text, maxChars, y, size, gap, fill, fontFamily, fontWeight }: {
  text: string;
  maxChars: number;
  y: number;
  size: number;
  gap: number;
  fill: string;
  fontFamily: string;
  fontWeight?: number;
}) {
  const lines = wrapBanner(text, maxChars);
  const fontSize = lines.length > 1 ? size * 0.88 : size;
  const first = lines.length > 1 ? y - gap / 2 : y;
  return (
    <text x="160" textAnchor="middle" dominantBaseline="middle" fill={fill} fontSize={fontSize} fontWeight={fontWeight} style={{ fontFamily }}>
      {lines.map((line, i) => (
        <tspan key={i} x="160" y={first + i * gap}>
          {line}
        </tspan>
      ))}
    </text>
  );
}
