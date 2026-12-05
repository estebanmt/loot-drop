import { useId } from "react";

import { TIERS, type Tier } from "@/lib/rarity/tiers";

import s from "./art.module.css";
import { BannerText, TIER_COLORS, TIER_ITEMS, type ArtProps, type ItemKind } from "./shared";

/**
 * Option 4: hand-drawn look. Ink outlines distorted by a turbulence filter whose seed changes a few times a
 * second (a "boiling line"), watercolour-like translucent fills on paper, hatching for shadows.
 */

const INK = "#2b2118";

function Defs({ uid }: { uid: string }) {
  return (
    <>
      <filter id={`${uid}-rough`} x="-10%" y="-10%" width="120%" height="120%">
        <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="1" result="noise">
          <animate attributeName="seed" values="1;2;3;4" dur="0.6s" repeatCount="indefinite" calcMode="discrete" />
        </feTurbulence>
        <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.6" xChannelSelector="R" yChannelSelector="G" />
      </filter>
      <filter id={`${uid}-paper`}>
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="3" seed="7" />
        <feColorMatrix values="0 0 0 0 0.55  0 0 0 0 0.45  0 0 0 0 0.3  0 0 0 0.09 0" />
        <feComposite in2="SourceGraphic" operator="in" />
      </filter>
      <filter id={`${uid}-wash`} x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="5" />
      </filter>
      <pattern id={`${uid}-hatch`} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(40)">
        <line x1="0" y1="0" x2="0" y2="5" stroke={INK} strokeWidth="0.9" opacity="0.45" />
      </pattern>
    </>
  );
}

function ItemSketch({ kind, tier }: { kind: ItemKind; tier: Tier }) {
  const fill = TIER_COLORS[tier].base;
  const line = { stroke: INK, strokeWidth: 1.8, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  switch (kind) {
    case "sword":
      return (
        <g transform="rotate(40)">
          <path d="M-3 -24 L0 -29 L3 -24 L3 3 L-3 3 Z" fill={fill} fillOpacity="0.7" {...line} />
          <path d="M-9 4 L9 4 M0 4 L0 16" {...line} strokeWidth="3" />
          <circle cx="0" cy="18" r="2.5" fill={fill} {...line} />
        </g>
      );
    case "shield":
      return <path d="M0 -18 Q12 -13 16 -14 Q16 6 0 19 Q-16 6 -16 -14 Q-12 -13 0 -18 Z M0 -12 L0 12" fill={fill} fillOpacity="0.7" {...line} />;
    case "helm":
      return <path d="M-15 12 Q-16 -14 0 -13 Q16 -14 15 12 Z M-10 3 L10 3 M0 -13 L0 -19" fill={fill} fillOpacity="0.7" {...line} />;
    case "boots":
      return <path d="M-9 -16 L2 -16 L2 5 Q15 6 15 15 L-9 15 Z M-9 -10 L2 -10" fill={fill} fillOpacity="0.7" {...line} />;
    case "amulet":
      return (
        <g>
          <path d="M-12 -20 Q0 4 12 -20" fill="none" {...line} strokeWidth="1.2" />
          <path d="M0 -6 L10 6 L0 19 L-10 6 Z M-10 6 L10 6" fill={fill} fillOpacity="0.75" {...line} />
        </g>
      );
  }
}

function Halo({ tier, uid, cx, cy }: { tier: Tier; uid: string; cx: number; cy: number }) {
  return (
    <g className={s.pulse}>
      <circle cx={cx} cy={cy} r={tier === "legendary" ? 26 : 18} fill={TIER_COLORS[tier].base} opacity={tier === "legendary" ? 0.75 : 0.55} filter={`url(#${uid}-wash)`} />
    </g>
  );
}

function Hero({ walking }: { walking: boolean }) {
  const line = { stroke: INK, strokeWidth: 1.8, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  return (
    <g>
      <g className={walking ? s.swingA : undefined}>
        <path d="M-4 28 L-5 43 L-10 44" fill="none" {...line} />
      </g>
      <g className={walking ? s.swingB : undefined}>
        <path d="M3 28 L4 43 L9 44" fill="none" {...line} />
      </g>
      <path d="M-10 30 Q-11 10 0 6 Q11 10 10 30 Z" fill="#6aa86f" fillOpacity="0.75" {...line} />
      <path d="M-10 24 L10 24" {...line} />
      <circle cx="0" cy="-5" r="10" fill="#f6dcc0" {...line} />
      {/* pointy hood */}
      <path d="M-11 -4 Q-12 -18 2 -20 Q12 -20 17 -26 Q14 -12 11 -5 Q2 -10 -11 -4 Z" fill="#c0453a" fillOpacity="0.8" {...line} />
      <circle cx="5" cy="-3" r="1.2" fill={INK} />
      <path d="M3 3 Q5 4.5 7 3" fill="none" {...line} strokeWidth="1.2" />
    </g>
  );
}

function Room({ uid, banner }: { uid: string; banner: string }) {
  const line = { stroke: INK, strokeWidth: 1.6, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  const stones: React.ReactNode[] = [];
  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 8; col++) {
      if ((row * 5 + col * 3) % 4) continue;
      const x = col * 42 + (row % 2 ? 20 : 0) + 6;
      stones.push(<rect key={`${row}-${col}`} x={x} y={52 + row * 18} width="30" height="12" rx="3" fill="none" {...line} strokeWidth="1" opacity="0.55" />);
    }
  }
  return (
    <g>
      <rect width="320" height="200" fill="#f3ead4" />
      <rect width="320" height="200" filter={`url(#${uid}-paper)`} fill="#fff" />
      <g filter={`url(#${uid}-rough)`}>
        {stones}
        {/* floor */}
        <path d="M0 162 L320 160" {...line} strokeWidth="2.2" />
        <rect x="0" y="162" width="320" height="38" fill={`url(#${uid}-hatch)`} />
        {/* door */}
        <path d="M264 161 L264 104 Q283 82 302 104 L302 160" fill="#a7774a" fillOpacity="0.55" {...line} strokeWidth="2" />
        <path d="M276 160 L276 98 M290 160 L290 98" {...line} strokeWidth="1" opacity="0.6" />
        <circle cx="295" cy="132" r="2" fill={INK} />
        {/* torches */}
        {[28, 240].map((x) => (
          <g key={x}>
            <path d={`M${x} 118 L${x + 3} 98`} {...line} strokeWidth="2.4" />
            <g className={s.flicker}>
              <path d={`M${x + 3} 97 Q${x - 4} 88 ${x + 4} 78 Q${x + 11} 88 ${x + 3} 97 Z`} fill="#f59e0b" fillOpacity="0.7" {...line} strokeWidth="1.2" />
            </g>
          </g>
        ))}
        {/* banner on a rod */}
        <path d="M44 12 L276 12" {...line} strokeWidth="2.4" />
        <path d="M56 13 L264 13 L264 40 L254 34 L244 40 L76 40 L66 34 L56 40 Z" fill="#e7c879" fillOpacity="0.85" {...line} />
      </g>
      <BannerText text={banner} maxChars={34} y={26} size={13} gap={11} fill={INK} fontFamily="var(--font-hand), cursive" />
    </g>
  );
}

function Chest({ open, uid }: { open: boolean; uid: string }) {
  const line = { stroke: INK, strokeWidth: 1.8, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  return (
    <g filter={`url(#${uid}-rough)`}>
      <path d="M137 168 L183 168 L182 140 L138 140 Z" fill="#b07a46" fillOpacity="0.7" {...line} />
      <rect x="137" y="156" width="46" height="12" fill={`url(#${uid}-hatch)`} />
      <path d="M137 150 L183 150 M154 145 L166 145 L166 156 L154 156 Z" {...line} fill="#e6b84f" fillOpacity="0.8" />
      {open ? (
        <path d="M138 140 L130 116 Q150 106 168 112 L182 140" fill="#c48d55" fillOpacity="0.6" {...line} />
      ) : (
        <path d="M136 141 Q136 126 160 124 Q184 126 184 141 Z" fill="#c48d55" fillOpacity="0.7" {...line} />
      )}
    </g>
  );
}

export function HandDrawnScene({ walking, chestOpen, glow, tier, banner }: ArtProps) {
  const uid = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 320 200" className="block h-auto w-full" role="img" aria-label="Hand-drawn scene">
      <defs>
        <Defs uid={uid} />
      </defs>
      <Room uid={uid} banner={banner} />
      <Chest open={chestOpen} uid={uid} />
      {chestOpen && (
        <g key={tier} className={s.rise}>
          <g className={s.float}>
            {glow && <Halo tier={tier} uid={uid} cx={160} cy={102} />}
            <g transform="translate(160 102) scale(0.9)" filter={`url(#${uid}-rough)`}>
              <ItemSketch kind={TIER_ITEMS[tier]} tier={tier} />
            </g>
          </g>
        </g>
      )}
      <g className={walking ? s.walker : undefined}>
        <g transform={`translate(${walking ? -30 : 96} 120)`}>
          <g className={walking ? undefined : s.bob} filter={`url(#${uid}-rough)`}>
            <Hero walking={walking} />
          </g>
        </g>
      </g>
    </svg>
  );
}

export function HandDrawnItems({ glow }: { glow: boolean }) {
  const uid = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 320 52" className="block h-auto w-full" role="img" aria-label="Hand-drawn items">
      <defs>
        <Defs uid={uid} />
      </defs>
      <rect width="320" height="52" fill="#f3ead4" />
      {TIERS.map((t, i) => (
        <g key={t}>
          {glow && <Halo tier={t} uid={uid} cx={34 + i * 63} cy={26} />}
          <g transform={`translate(${34 + i * 63} 26) scale(0.85)`} filter={`url(#${uid}-rough)`}>
            <ItemSketch kind={TIER_ITEMS[t]} tier={t} />
          </g>
        </g>
      ))}
    </svg>
  );
}
