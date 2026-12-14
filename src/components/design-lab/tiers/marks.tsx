import { TIER_COLORS } from "@/components/scene/colors";
import { Sprite } from "@/components/scene/sprite";
import { TIERS, type Tier } from "@/lib/rarity/tiers";

/**
 * Tier marks for the step 26 lab: three ways to show a tier by more than its colour, drawn on the item icons'
 * pixel grid. Each mark is a small sprite; `o` is the dark outline, `f` the tier's light colour.
 */

export type MarkId = "pips" | "gems" | "numerals";

export const MARKS: { id: MarkId; title: string; blurb: string }[] = [
  {
    id: "pips",
    title: "A · Pips (1–5)",
    blurb: "A row of 1 to 5 pips under the icon, like a rank: Common one, Legendary five. Reads as order without learning anything, the same in both languages; needs 2 pixels of height under each icon.",
  },
  {
    id: "gems",
    title: "B · Gem shapes",
    blurb: "A small badge on the icon's corner, one silhouette per tier: dot, triangle, diamond, cut gem, crown. Fits inside the icon's box; the shapes must be learned (a legend in the stats and the result).",
  },
  {
    id: "numerals",
    title: "C · Roman numerals",
    blurb: "A dark tag on the corner with I to V. Ordered like the pips, a little RPG; tiny numerals are harder to read at the phone row's size.",
  },
];

const PIP_ROW = (n: number) => Array.from({ length: 5 }, (_, i) => (i < n ? "f" : "e")).join(".");

/** Pips: `n` lit pips of 5 (the rest faint), each 1 pixel with a 1-pixel gap, in a 9 × 1 strip under the icon. */
export const PIPS = Object.fromEntries(TIERS.map((t, i) => [t, [PIP_ROW(i + 1)]])) as unknown as Record<Tier, readonly string[]>;

/** Gems: 5 × 5 silhouettes with an outline. */
export const GEMS: Record<Tier, readonly string[]> = {
  common: [".ooo.", "offfo", "offfo", "offfo", ".ooo."],
  uncommon: ["..o..", ".ofo.", ".ofo.", "offfo", "ooooo"],
  rare: ["..o..", ".ofo.", "offfo", ".ofo.", "..o.."],
  epic: [".ooo.", "offfo", "offfo", ".ofo.", "..o.."],
  legendary: ["o.o.o", "ofofo", "offfo", "offfo", "ooooo"],
};

/** Numerals: I–V on a dark tag, 5 rows tall with a 1-pixel border. */
export const NUMERALS: Record<Tier, readonly string[]> = {
  common: ["ooo", "ofo", "ofo", "ofo", "ooo"],
  uncommon: ["ooooo", "ofofo", "ofofo", "ofofo", "ooooo"],
  rare: ["ooooooo", "ofofofo", "ofofofo", "ofofofo", "ooooooo"],
  epic: ["ooooooo", "ofofofo", "ofofofo", "ofoofoo", "ooooooo"],
  legendary: ["ooooo", "ofofo", "ofofo", "oofoo", "ooooo"],
};

const width = (rows: readonly string[]) => Math.max(...rows.map((r) => r.length));

export function markRows(mark: MarkId, tier: Tier): readonly string[] {
  return mark === "pips" ? PIPS[tier] : mark === "gems" ? GEMS[tier] : NUMERALS[tier];
}

export const markSize = (mark: MarkId, tier: Tier) => ({ w: width(markRows(mark, tier)), h: markRows(mark, tier).length });

/** The mark as an SVG group at (x, y) in sprite pixels. */
export function MarkSprite({ mark, tier, x, y }: { mark: MarkId; tier: Tier; x: number; y: number }) {
  return <Sprite rows={markRows(mark, tier)} palette={{ o: "#14101f", f: TIER_COLORS[tier].light, e: "rgba(255,255,255,0.22)" }} x={x} y={y} />;
}
