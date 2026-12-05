import { useId } from "react";

import { TIERS, type Tier } from "@/lib/rarity/tiers";

import s from "./art.module.css";
import { BannerText, GlowFilter, Rays, TIER_COLORS, TIER_ITEMS, type ArtProps, type ItemKind } from "./shared";

/** Option 2: flat vector SVG. Clean geometric shapes, a limited palette and soft blurred shadows. */

function ItemShape({ kind, tier }: { kind: ItemKind; tier: Tier }) {
  const c = TIER_COLORS[tier];
  switch (kind) {
    case "sword":
      return (
        <g transform="rotate(45)">
          <path d="M-3 -22 L0 -27 L3 -22 L3 4 L-3 4 Z" fill={c.light} />
          <path d="M0 -27 L3 -22 L3 4 L0 4 Z" fill={c.base} />
          <rect x="-9" y="4" width="18" height="4" rx="2" fill={c.dark} />
          <rect x="-2" y="8" width="4" height="10" rx="1.5" fill="#7c4a2d" />
          <circle cx="0" cy="20" r="3" fill={c.dark} />
        </g>
      );
    case "shield":
      return (
        <g>
          <path d="M0 -18 C8 -14 14 -14 16 -14 C16 4 10 14 0 19 C-10 14 -16 4 -16 -14 C-14 -14 -8 -14 0 -18 Z" fill={c.base} />
          <path d="M0 -18 C8 -14 14 -14 16 -14 C16 4 10 14 0 19 Z" fill={c.dark} opacity="0.35" />
          <path d="M0 -10 L0 12 M-9 -2 L9 -2" stroke={c.light} strokeWidth="3" strokeLinecap="round" />
        </g>
      );
    case "helm":
      return (
        <g>
          <path d="M-15 8 C-15 -12 15 -12 15 8 L15 14 L-15 14 Z" fill={c.base} />
          <path d="M0 -12 C10 -12 15 -4 15 8 L15 14 L0 14 Z" fill={c.dark} opacity="0.3" />
          <rect x="-11" y="2" width="22" height="4" rx="2" fill="#1e293b" />
          <path d="M-3 -12 C-3 -20 3 -20 3 -12" fill={c.light} />
        </g>
      );
    case "boots":
      return (
        <g>
          <path d="M-10 -16 L2 -16 L2 6 L14 8 C16 9 16 16 14 16 L-10 16 Z" fill={c.base} />
          <path d="M-10 -16 L2 -16 L2 -10 L-10 -10 Z" fill={c.light} />
          <path d="M-10 12 L15 12 L15 16 L-10 16 Z" fill={c.dark} />
        </g>
      );
    case "amulet":
      return (
        <g>
          <path d="M-12 -20 Q0 2 12 -20" stroke="#cbd5e1" strokeWidth="2" fill="none" />
          <path d="M0 -6 L11 6 L0 20 L-11 6 Z" fill={c.base} />
          <path d="M0 -6 L11 6 L0 6 Z" fill={c.light} />
          <path d="M0 6 L11 6 L0 20 Z" fill={c.dark} opacity="0.5" />
        </g>
      );
  }
}

function Hero({ walking }: { walking: boolean }) {
  return (
    <g>
      <ellipse cx="0" cy="46" rx="14" ry="3" fill="#000" opacity="0.35" filter="url(#vec-soft)" />
      {/* cape */}
      <path d="M-8 4 C-16 18 -16 32 -12 40 L4 36 L2 4 Z" fill="#1d4ed8" />
      {/* legs */}
      <g className={walking ? s.swingA : undefined}>
        <rect x="-6" y="28" width="5" height="16" rx="2.5" fill="#334155" />
        <rect x="-7" y="40" width="8" height="5" rx="2" fill="#7c4a2d" />
      </g>
      <g className={walking ? s.swingB : undefined}>
        <rect x="1" y="28" width="5" height="16" rx="2.5" fill="#475569" />
        <rect x="1" y="40" width="8" height="5" rx="2" fill="#92400e" />
      </g>
      {/* body */}
      <rect x="-8" y="6" width="16" height="25" rx="6" fill="#0ea5e9" />
      <rect x="-8" y="21" width="16" height="4" fill="#78350f" />
      <rect x="-2" y="21" width="4" height="4" fill="#fbbf24" />
      {/* arm */}
      <g className={walking ? s.swingB : undefined}>
        <rect x="-2" y="8" width="5" height="15" rx="2.5" fill="#0284c7" />
        <circle cx="0.5" cy="23" r="2.6" fill="#f2c9a0" />
      </g>
      {/* head */}
      <circle cx="0" cy="-4" r="10" fill="#f2c9a0" />
      <path d="M-10 -5 C-10 -17 10 -17 10 -6 C6 -9 2 -10 -2 -9 C-5 -8 -8 -6 -10 -5 Z" fill="#7c2d12" />
      <circle cx="5" cy="-3" r="1.4" fill="#0f172a" />
      <path d="M3 2 Q5.5 3.5 7.5 2" stroke="#9a3412" strokeWidth="1" fill="none" strokeLinecap="round" />
    </g>
  );
}

function Room({ banner }: { banner: string }) {
  return (
    <g>
      <defs>
        <linearGradient id="vec-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1e293b" />
          <stop offset="1" stopColor="#273449" />
        </linearGradient>
        <radialGradient id="vec-light" cx="0.5" cy="0.8" r="0.6">
          <stop offset="0" stopColor="#fbbf24" stopOpacity="0.18" />
          <stop offset="1" stopColor="#fbbf24" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="320" height="200" fill="url(#vec-wall)" />
      {/* arches */}
      {[40, 120, 200].map((x) => (
        <path key={x} d={`M${x} 160 L${x} 80 Q${x + 30} 50 ${x + 60} 80 L${x + 60} 160 Z`} fill="#172033" />
      ))}
      {[30, 110, 190, 270].map((x) => (
        <rect key={x} x={x} y="60" width="12" height="100" rx="2" fill="#334155" />
      ))}
      <rect width="320" height="200" fill="url(#vec-light)" />
      {/* floor */}
      <rect y="160" width="320" height="40" fill="#3f3a4a" />
      <rect y="160" width="320" height="3" fill="#5b5468" />
      {/* door */}
      <path d="M262 160 L262 104 Q282 84 302 104 L302 160 Z" fill="#0b1220" />
      <path d="M266 160 L266 106 Q282 90 298 106 L298 160 Z" fill="#7c4a2d" />
      <path d="M282 92 L282 160" stroke="#5f3820" strokeWidth="2" />
      <circle cx="290" cy="132" r="2.5" fill="#fbbf24" />
      {/* banner */}
      <g filter="url(#vec-soft-drop)">
        <path d="M48 16 L60 16 L60 42 L48 42 L54 29 Z" fill="#7f1d1d" />
        <path d="M272 16 L260 16 L260 42 L272 42 L266 29 Z" fill="#7f1d1d" />
        <rect x="58" y="12" width="204" height="30" rx="4" fill="#b91c1c" />
        <rect x="58" y="12" width="204" height="6" rx="3" fill="#dc2626" />
      </g>
      <BannerText text={banner} maxChars={34} y={28} size={11} gap={12} fill="#fff7ed" fontWeight={600} fontFamily="var(--font-rounded), sans-serif" />
    </g>
  );
}

function Chest({ open }: { open: boolean }) {
  return (
    <g>
      <ellipse cx="160" cy="171" rx="26" ry="3.5" fill="#000" opacity="0.35" filter="url(#vec-soft)" />
      {/* open: the lid stands raised behind the chest, seen from inside */}
      <path d="M140 140 L137 118 Q160 110 183 118 L180 140 Z" fill="#5c2d0c" opacity={open ? 1 : 0} style={{ transition: "opacity 0.25s" }} />
      {open && <ellipse cx="160" cy="141" rx="19" ry="5" fill="#fde68a" opacity="0.95" />}
      <rect x="138" y="140" width="44" height="30" rx="4" fill="#92400e" />
      <rect x="138" y="150" width="44" height="4" fill="#fbbf24" />
      <rect x="156" y="146" width="8" height="10" rx="2" fill="#fde047" />
      <rect x="138" y="140" width="44" height="6" rx="3" fill="#78350f" />
      <g opacity={open ? 0 : 1} style={{ transition: "opacity 0.2s" }}>
        <path d="M136 141 L136 132 Q160 118 184 132 L184 141 Z" fill="#b45309" />
        <path d="M136 141 L136 137 L184 137 L184 141 Z" fill="#fbbf24" />
      </g>
    </g>
  );
}

const SharedDefs = () => (
  <>
    <filter id="vec-soft" x="-50%" y="-200%" width="200%" height="500%">
      <feGaussianBlur stdDeviation="2" />
    </filter>
    <filter id="vec-soft-drop" x="-10%" y="-30%" width="120%" height="180%">
      <feDropShadow dx="0" dy="3" stdDeviation="2.5" floodColor="#000" floodOpacity="0.45" />
    </filter>
  </>
);

export function VectorScene({ walking, chestOpen, glow, tier, banner }: ArtProps) {
  const uid = useId().replace(/:/g, "");
  const glowId = `${uid}-glow`;
  return (
    <svg viewBox="0 0 320 200" className="block h-auto w-full" role="img" aria-label="Flat vector scene">
      <defs>
        <SharedDefs />
        <GlowFilter id={glowId} color={TIER_COLORS[tier].base} strength={tier === "legendary" ? 1.8 : 1.2} />
      </defs>
      <Room banner={banner} />
      <Chest open={chestOpen} />
      {chestOpen && (
        <g key={tier} className={s.rise}>
          <g className={s.float}>
            {tier === "legendary" && glow && <Rays cx={160} cy={104} color={TIER_COLORS.legendary.light} className={s.spin} />}
            <g transform="translate(160 104) scale(0.9)" filter={glow ? `url(#${glowId})` : undefined}>
              <ItemShape kind={TIER_ITEMS[tier]} tier={tier} />
            </g>
          </g>
        </g>
      )}
      <g className={walking ? s.walker : undefined}>
        <g transform={`translate(${walking ? -30 : 96} 124)`}>
          <g className={walking ? undefined : s.bob}>
            <Hero walking={walking} />
          </g>
        </g>
      </g>
    </svg>
  );
}

export function VectorItems({ glow }: { glow: boolean }) {
  const uid = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 320 52" className="block h-auto w-full" role="img" aria-label="Flat vector items">
      <defs>
        {TIERS.map((t) => (
          <GlowFilter key={t} id={`${uid}-${t}`} color={TIER_COLORS[t].base} strength={t === "legendary" ? 1.5 : 1} />
        ))}
      </defs>
      <rect width="320" height="52" fill="#1e293b" />
      {TIERS.map((t, i) => (
        <g key={t} transform={`translate(${34 + i * 63} 26) scale(0.85)`} filter={glow ? `url(#${uid}-${t})` : undefined}>
          <ItemShape kind={TIER_ITEMS[t]} tier={t} />
        </g>
      ))}
    </svg>
  );
}
