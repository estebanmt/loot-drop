import { useId } from "react";

import { TIERS, type Tier } from "@/lib/rarity/tiers";

import s from "./art.module.css";
import { BannerText, GlowFilter, Rays, TIER_COLORS, TIER_ITEMS, type ArtProps, type ItemKind } from "./shared";

/**
 * Option 1: pixel art drawn in code. Sprites are strings of palette letters rendered as crisp SVG rects
 * (one rect per run of equal pixels), so they scale without blur at any size.
 */

type Palette = Record<string, string>;

function Sprite({ rows, palette, x, y, px = 3, className }: { rows: string[]; palette: Palette; x: number; y: number; px?: number; className?: string }) {
  const rects: React.ReactNode[] = [];
  rows.forEach((row, ry) => {
    let start = 0;
    for (let rx = 1; rx <= row.length; rx++) {
      if (rx === row.length || row[rx] !== row[start]) {
        const color = palette[row[start]];
        if (color) rects.push(<rect key={`${ry}-${start}`} x={x + start * px} y={y + ry * px} width={(rx - start) * px} height={px} fill={color} />);
        start = rx;
      }
    }
  });
  return (
    <g className={className} shapeRendering="crispEdges">
      {rects}
    </g>
  );
}

const HERO_PALETTE: Palette = {
  h: "#6b3f1d", // hair
  s: "#f1c27d", // skin
  e: "#1b1b2f", // eye
  t: "#2f9e8f", // tunic
  T: "#22756a", // tunic shade
  b: "#7a4a1e", // belt
  y: "#f6d04d", // buckle
  p: "#3d3a5c", // trousers
  k: "#4a2c17", // boots
  c: "#b23a48", // scarf
};

const HERO_TOP = [
  "...hhhh....",
  "..hhhhhhh..",
  "..hhsssss..",
  "..hssesse..",
  "..hsssss...",
  "...cccc....",
  "..tttttts..",
  ".sTttttts..",
  ".s.tbybt...",
  "...pppp....",
];
const HERO_A = [...HERO_TOP, "...p..p....", "...p..p....", "..kk..kk...", "..kk..kk..."];
const HERO_B = [...HERO_TOP, "..p....p...", ".p......p..", ".kk.....kk.", "kk.......kk"];

const CHEST_PALETTE: Palette = { w: "#2a1a0e", d: "#8b5a2b", D: "#6d4320", g: "#e0b04a", y: "#fff1a8", k: "#140c06", l: "#ffe9a3" };
const CHEST_CLOSED = [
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
const CHEST_OPEN = [
  ".wwwwwwwwwwwwww.",
  ".wddddddddddddw.",
  ".wggggggggggggw.",
  ".wDDDDDDDDDDDDw.",
  "wwwwwwwwwwwwwwww",
  "wkllllllllllllkw",
  "wggggggggggggggw",
  "wddddddggggddddw",
  "wDDDDDDDDDDDDDDw",
  "wwwwwwwwwwwwwwww",
];

const ITEMS: Record<ItemKind, string[]> = {
  sword: ["......lm", ".....lmo", "....lmo.", ".o.lmo..", "..oro...", "..rro...", ".r.o....", "r......."],
  shield: [".oooooo.", "omllmmmo", "omlmmmmo", "ommmmmmo", "ommmmmmo", ".ommmmo.", "..ommo..", "...oo..."],
  helm: ["..oooo..", ".ollmmo.", "olmmmmmo", "ommmmmmo", "omoooomo", "omo..omo", "oo....oo", "........"],
  boots: [".ooo....", ".olo....", ".omo....", ".omo....", ".ommoo..", ".ommmmo.", ".oooooo.", "........"],
  amulet: ["o......o", ".o....o.", "..o..o..", "...oo...", "..ollo..", ".olmmmo.", ".ommmmo.", "..oooo.."],
};

const itemPalette = (tier: Tier): Palette => ({ m: TIER_COLORS[tier].base, l: TIER_COLORS[tier].light, o: "#14101f", r: "#7a4a1e" });

function Item({ kind, tier, x, y, px = 3, glowId }: { kind: ItemKind; tier: Tier; x: number; y: number; px?: number; glowId?: string }) {
  return (
    <g filter={glowId ? `url(#${glowId})` : undefined}>
      <Sprite rows={ITEMS[kind]} palette={itemPalette(tier)} x={x} y={y} px={px} />
    </g>
  );
}

const TORCH = ["..f..", ".fFf.", ".FyF.", "..F..", ".www.", "..w..", "..w.."];

function Room({ banner }: { banner: string }) {
  const bricks: React.ReactNode[] = [];
  for (let row = 0; row < 11; row++) {
    for (let col = -1; col < 21; col++) {
      const x = col * 16 + (row % 2 ? 8 : 0);
      bricks.push(<rect key={`${row}-${col}`} x={x + 1} y={row * 14 + 1} width={14} height={12} fill={(row * 7 + col * 3) % 5 === 0 ? "#3a3150" : "#332b47"} />);
    }
  }
  return (
    <g shapeRendering="crispEdges">
      <rect width="320" height="200" fill="#211b30" />
      {bricks}
      {/* floor */}
      <rect y="160" width="320" height="40" fill="#4a3b2a" />
      {Array.from({ length: 20 }, (_, i) => (
        <rect key={i} x={i * 16 + (i % 2) * 2} y="160" width="14" height="3" fill="#5c4a35" />
      ))}
      <rect y="172" width="320" height="2" fill="#3a2e20" />
      {/* door */}
      <rect x="262" y="96" width="40" height="64" fill="#140f1c" />
      <rect x="266" y="92" width="32" height="4" fill="#140f1c" />
      <rect x="266" y="100" width="32" height="60" fill="#5b3a1f" />
      {[272, 280, 288].map((x) => (
        <rect key={x} x={x} y="100" width="2" height="60" fill="#47301a" />
      ))}
      <rect x="290" y="128" width="4" height="4" fill="#e0b04a" />
      {/* torches */}
      {[24, 238].map((x) => (
        <g key={x}>
          <Sprite rows={TORCH.slice(4)} palette={{ w: "#6b4a2b" }} x={x} y={96} px={3} />
          <g className={s.flicker}>
            <Sprite rows={TORCH.slice(0, 4)} palette={{ f: "#ffb347", F: "#ff7b25", y: "#fff1a8" }} x={x} y={84} px={3} />
          </g>
        </g>
      ))}
      {/* banner */}
      <rect x="54" y="10" width="212" height="30" fill="#1a1426" />
      <rect x="56" y="12" width="208" height="26" fill="#8f2d3a" />
      <rect x="56" y="12" width="208" height="3" fill="#b23a48" />
      <rect x="50" y="8" width="220" height="4" fill="#6b4a2b" />
      <BannerText text={banner} maxChars={32} y={26} size={6.6} gap={10} fill="#fff4d6" fontFamily="var(--font-pixel), monospace" />
    </g>
  );
}

export function PixelScene({ walking, chestOpen, glow, tier, banner }: ArtProps) {
  const uid = useId().replace(/:/g, "");
  const glowId = `${uid}-glow`;
  return (
    <svg viewBox="0 0 320 200" className="block h-auto w-full" role="img" aria-label="Pixel art scene">
      <defs>
        <GlowFilter id={glowId} color={TIER_COLORS[tier].base} strength={tier === "legendary" ? 1.6 : 1} />
      </defs>
      <Room banner={banner} />
      {/* chest */}
      <Sprite rows={chestOpen ? CHEST_OPEN : CHEST_CLOSED} palette={CHEST_PALETTE} x={136} y={130} px={3} />
      {chestOpen && (
        <g key={tier} className={s.rise}>
          <g className={s.float}>
            {tier === "legendary" && glow && <Rays cx={160} cy={103} color={TIER_COLORS.legendary.light} className={s.spin} />}
            <Item kind={TIER_ITEMS[tier]} tier={tier} x={148} y={91} px={3} glowId={glow ? glowId : undefined} />
          </g>
        </g>
      )}
      {/* adventurer */}
      <g className={walking ? s.walker : undefined}>
        <g transform={`translate(${walking ? -40 : 82} 116)`}>
          <g className={walking ? undefined : s.bob}>
            {walking ? (
              <>
                <Sprite rows={HERO_A} palette={HERO_PALETTE} x={0} y={2} className={s.frameA} />
                <Sprite rows={HERO_B} palette={HERO_PALETTE} x={0} y={2} className={s.frameB} />
              </>
            ) : (
              <Sprite rows={HERO_A} palette={HERO_PALETTE} x={0} y={2} />
            )}
          </g>
        </g>
      </g>
    </svg>
  );
}

export function PixelItems({ glow }: { glow: boolean }) {
  const uid = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 320 52" className="block h-auto w-full" role="img" aria-label="Pixel art items">
      <defs>
        {TIERS.map((t) => (
          <GlowFilter key={t} id={`${uid}-${t}`} color={TIER_COLORS[t].base} strength={t === "legendary" ? 1.4 : 0.9} />
        ))}
      </defs>
      <rect width="320" height="52" fill="#211b30" />
      {TIERS.map((t, i) => (
        <g key={t}>
          <Item kind={TIER_ITEMS[t]} tier={t} x={20 + i * 62} y={12} px={3.5} glowId={glow ? `${uid}-${t}` : undefined} />
        </g>
      ))}
    </svg>
  );
}
