import type { CSSProperties } from "react";

import { TIERS, type Tier } from "@/lib/rarity/tiers";

import c from "./css-only.module.css";
import { TIER_COLORS, TIER_ITEMS, type ArtProps } from "./shared";

/** Option 3: CSS-only shapes. Divs with gradients, pseudo-elements and clip-paths; no SVG, no images. */

const tierVars = (tier: Tier) =>
  ({ "--c": TIER_COLORS[tier].base, "--l": TIER_COLORS[tier].light, "--d": TIER_COLORS[tier].dark }) as CSSProperties;

function Item({ tier, glow, style }: { tier: Tier; glow: boolean; style?: CSSProperties }) {
  return <div className={`${c.item} ${c[TIER_ITEMS[tier]]} ${glow ? c.glow : ""}`} style={{ ...tierVars(tier), ...style }} />;
}

export function CssScene({ walking, chestOpen, glow, tier, banner }: ArtProps) {
  return (
    <div className={c.wrap}>
      <div className={c.scene} role="img" aria-label="CSS-only scene">
        <div className={c.floor} />
        <div className={c.door} />
        <div className={c.torch} style={{ left: "8%" }} />
        <div className={c.torch} style={{ left: "75%" }} />
        <div className={c.banner}>
          <span className={c.bannerText}>{banner}</span>
        </div>
        <div className={`${c.chest} ${chestOpen ? c.open : ""}`}>
          <div className={c.chestBody} />
          <div className={c.chestGlow} />
          <div className={c.chestLid} />
        </div>
        {chestOpen && (
          <div key={tier} className={`${c.itemSlot} ${c.rise}`}>
            <div className={c.float}>
              {tier === "legendary" && glow && <div className={c.rays} />}
              <Item tier={tier} glow={glow} />
            </div>
          </div>
        )}
        <div className={`${c.heroTrack} ${walking ? c.walking : c.idle}`}>
          <div className={c.hero}>
            <div className={c.legs} />
            <div className={c.body} />
            <div className={c.head} />
          </div>
        </div>
      </div>
    </div>
  );
}

export function CssItems({ glow }: { glow: boolean }) {
  return (
    <div className={c.wrap}>
      <div className={`${c.scene} ${c.row}`} role="img" aria-label="CSS-only items">
        {TIERS.map((t, i) => (
          <div key={t} className={c.rowCell} style={{ left: `${((34 + i * 63) / 320) * 100}%` }}>
            <Item tier={t} glow={glow} style={{ scale: "0.8" }} />
          </div>
        ))}
      </div>
    </div>
  );
}
