"use client";

import { useId, useState } from "react";

import { TIER_TEXT } from "@/components/game/tier-style";
import { EMPTY_HEX, TIER_HEX } from "@/components/game/result-parts";
import { TIER_COLORS } from "@/components/scene/colors";
import { ITEM_SIZE, ItemSprite } from "@/components/scene/item-icon";
import { GlowFilter, PixelSvg, svgId } from "@/components/scene/sprite";
import { GAME_CONFIG } from "@/config/game";
import { slotForRoom, slotLabel, tierLabel, type Slot } from "@/lib/items/names";
import { TIERS, type Tier } from "@/lib/rarity/tiers";
import type { Locale } from "@/lib/site";

import { MARKS, MarkSprite, markSize, type MarkId } from "./marks";

/**
 * Design lab for step 26: how each tier shows by more than its colour. The same run (every tier, a wrong answer and
 * a timeout) drawn on every surface that shows a tier by colour only today: the phone's inventory row, the home's
 * slots, the character sheet, the desktop side panel and the reveal lists. A filter previews colour blindness.
 */

/** A sample run: rooms 1–7 with every tier and two empty slots. */
const RUN: (Tier | null)[] = ["legendary", "rare", null, "common", "epic", "uncommon", null];
const GAMES = ["Okami", "Fatal Frame II", "", "Doom", "Hollow Knight", "Celeste", ""];
const REVEAL: { name: string; tier: Tier }[] = [
  { name: "The Legend of Zelda: Ocarina of Time", tier: "common" },
  { name: "Super Mario 64", tier: "common" },
  { name: "GoldenEye 007", tier: "uncommon" },
  { name: "Space Station Silicon Valley", tier: "rare" },
  { name: "Blast Corps", tier: "epic" },
  { name: "Ogre Battle 64", tier: "legendary" },
];

type Vision = "normal" | "deuteranopia" | "protanopia" | "tritanopia" | "grayscale";
const VISIONS: { id: Vision; label: string }[] = [
  { id: "normal", label: "Normal colour" },
  { id: "deuteranopia", label: "Deuteranopia" },
  { id: "protanopia", label: "Protanopia" },
  { id: "tritanopia", label: "Tritanopia" },
  { id: "grayscale", label: "Greyscale" },
];
/** Colour-blindness matrices (Machado et al. 2009, severity 1). */
const MATRICES: Record<Exclude<Vision, "normal" | "grayscale">, string> = {
  deuteranopia: "0.367 0.861 -0.228 0 0  0.280 0.673 0.047 0 0  -0.012 0.043 0.969 0 0  0 0 0 1 0",
  protanopia: "0.152 1.053 -0.205 0 0  0.115 0.786 0.099 0 0  -0.004 -0.048 1.052 0 0  0 0 0 1 0",
  tritanopia: "1.256 -0.077 -0.179 0 0  -0.078 0.931 0.148 0 0  0.005 0.691 0.304 0 0  0 0 0 1 0",
};

/** An item icon with its tier's mark, on the icons' pixel grid. `mark = null` is today's icon. */
export function MarkedIcon({ slot, tier, mark, pixel, glow = false, label }: { slot: Slot; tier: Tier | null; mark: MarkId | null; pixel: number; glow?: boolean; label: string }) {
  const glowId = svgId(useId(), "lab-glow");
  const pad = glow ? 2 : 0;
  const extraW = mark === "pips" || mark === null ? 0 : 2;
  const extraH = mark === null ? 0 : 2;
  const w = ITEM_SIZE + pad * 2 + extraW;
  const h = ITEM_SIZE + pad * 2 + extraH;
  let markAt: { x: number; y: number } | null = null;
  if (tier && mark) {
    const size = markSize(mark, tier);
    markAt = mark === "pips" ? { x: pad, y: pad + ITEM_SIZE + 1 } : { x: w - size.w, y: h - size.h };
  }
  return (
    <PixelSvg width={w} height={h} pixel={pixel} label={label} defs={glow && tier ? <GlowFilter id={glowId} color={TIER_COLORS[tier].base} strength={tier === "legendary" ? 1.5 : 1} /> : undefined}>
      <ItemSprite slot={slot} tier={tier} x={pad} y={pad} glowId={glow && tier ? glowId : undefined} animated={false} />
      {tier && mark && markAt && <MarkSprite mark={mark} tier={tier} x={markAt.x} y={markAt.y} />}
    </PixelSvg>
  );
}

function label(room: number, locale: Locale) {
  const tier = RUN[room - 1];
  const slot = slotLabel(slotForRoom(room), locale);
  return tier ? `${slot}: ${tierLabel(tier, locale)}` : `${slot}: vacío`;
}

function Surfaces({ mark, locale }: { mark: MarkId | null; locale: Locale }) {
  const rooms = RUN.map((tier, i) => ({ room: i + 1, slot: slotForRoom(i + 1), tier }));
  return (
    <div className="space-y-4">
      <section className="space-y-1">
        <h3 className="text-xs text-white/50">Phone inventory row (room screen, 2× icons)</h3>
        <ol className="flex gap-1">
          {rooms.map((r) => (
            <li key={r.room} className={`rounded-sm border bg-black/40 p-0.5 ${r.tier ? "border-white/35" : "border-white/25"}`}>
              <MarkedIcon slot={r.slot} tier={r.tier} mark={mark} pixel={2} label={label(r.room, locale)} />
            </li>
          ))}
        </ol>
      </section>

      <section className="space-y-1">
        <h3 className="text-xs text-white/50">Home slots (&ldquo;Botín de hoy&rdquo;)</h3>
        <ol className="flex gap-1">
          {rooms.map((r) => (
            <li
              key={r.room}
              className="flex items-center justify-center rounded-[3px]"
              style={{ minWidth: 24, minHeight: 24, padding: 1, border: `1px solid ${r.tier ? TIER_COLORS[r.tier].base : "#7a7296"}`, background: r.tier ? `${TIER_COLORS[r.tier].dark}55` : "rgba(255,255,255,0.06)" }}
            >
              <MarkedIcon slot={r.slot} tier={r.tier} mark={mark} pixel={2} label={label(r.room, locale)} />
            </li>
          ))}
        </ol>
      </section>

      <section className="space-y-1">
        <h3 className="text-xs text-white/50">Character sheet slots (result, phone size)</h3>
        <div className="grid grid-cols-2 gap-3 rounded-md bg-[#1c1828] p-2">
          {rooms.slice(0, 4).map((r) => {
            const color = r.tier ? TIER_HEX[r.tier] : EMPTY_HEX;
            return (
              <div key={r.room} className="flex min-w-0 items-center gap-1.5">
                <span className={`grid shrink-0 place-items-center rounded-sm border-2 bg-[#14101f] ${r.tier ? "" : "border-dashed"}`} style={{ borderColor: color }}>
                  <MarkedIcon slot={r.slot} tier={r.tier} mark={mark} pixel={2} glow={!!r.tier} label={label(r.room, locale)} />
                </span>
                <span className="min-w-0 text-[10px] leading-tight text-white/50">
                  {slotLabel(r.slot, locale)} · <b style={{ color }}>{r.tier ? GAME_CONFIG.gearScore[r.tier] : 0} GS</b>
                  <br />
                  <span className={`text-[11px] ${r.tier ? TIER_TEXT[r.tier] : "text-zinc-500"}`}>{r.tier ? GAMES[r.room - 1] : "Vacío"}</span>
                </span>
              </div>
            );
          })}
        </div>
      </section>

      <section className="space-y-1">
        <h3 className="text-xs text-white/50">Desktop side panel (3× icons, already has the tier name)</h3>
        <ol className="w-[260px] space-y-1 rounded-md bg-[#17131f] p-2">
          {rooms.slice(0, 3).map((r) => (
            <li key={r.room} className="flex items-center gap-3 px-2 py-1">
              <MarkedIcon slot={r.slot} tier={r.tier} mark={mark} pixel={3} label={label(r.room, locale)} />
              <span className="leading-tight">
                <span className="block text-sm text-white">{slotLabel(r.slot, locale)}</span>
                <span className="block text-xs" style={{ color: r.tier ? TIER_COLORS[r.tier].light : undefined }}>
                  {r.tier ? tierLabel(r.tier, locale) : "Vacío"}
                </span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section className="space-y-1">
        <h3 className="text-xs text-white/50">Reveal list (result rows; the bullet becomes the mark)</h3>
        <ol className="space-y-0.5 rounded-md bg-white/[0.04] p-2">
          {REVEAL.map((g) => (
            <li key={g.name} className="flex items-center gap-1.5 text-xs leading-4">
              {mark ? (
                <PixelSvg width={markSize(mark, g.tier).w} height={markSize(mark, g.tier).h} pixel={2} label={tierLabel(g.tier, locale)}>
                  <MarkSprite mark={mark} tier={g.tier} x={0} y={0} />
                </PixelSvg>
              ) : (
                <span className="size-2 shrink-0 rounded-[1px]" style={{ background: TIER_HEX[g.tier] }} aria-hidden />
              )}
              <span style={{ color: TIER_HEX[g.tier] }}>{g.name}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="space-y-1">
        <h3 className="text-xs text-white/50">Legend (stats modal and result)</h3>
        <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
          {TIERS.map((t) => (
            <li key={t} className="flex items-center gap-1" style={{ color: TIER_HEX[t] }}>
              {mark ? (
                <PixelSvg width={markSize(mark, t).w} height={markSize(mark, t).h} pixel={2} decorative>
                  <MarkSprite mark={mark} tier={t} x={0} y={0} />
                </PixelSvg>
              ) : (
                <span className="size-2 rounded-[1px]" style={{ background: TIER_HEX[t] }} />
              )}
              {tierLabel(t, locale)}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export function TiersLab() {
  const [vision, setVision] = useState<Vision>("normal");
  const [locale, setLocale] = useState<Locale>("es-CL");
  const filter = vision === "normal" ? undefined : vision === "grayscale" ? "grayscale(1)" : `url(#cvd-${vision})`;
  return (
    <div className="space-y-4">
      <svg width="0" height="0" className="absolute" aria-hidden>
        {Object.entries(MATRICES).map(([id, values]) => (
          <filter key={id} id={`cvd-${id}`} colorInterpolationFilters="linearRGB">
            <feColorMatrix type="matrix" values={values} />
          </filter>
        ))}
      </svg>
      <div className="flex flex-wrap gap-2 text-sm">
        {VISIONS.map((v) => (
          <button key={v.id} type="button" onClick={() => setVision(v.id)} className={`rounded border px-2 py-1 ${vision === v.id ? "border-white bg-white/10" : "border-white/20"}`}>
            {v.label}
          </button>
        ))}
        <span className="mx-2 border-l border-white/20" />
        {(["es-CL", "en"] as const).map((l) => (
          <button key={l} type="button" onClick={() => setLocale(l)} className={`rounded border px-2 py-1 ${locale === l ? "border-white bg-white/10" : "border-white/20"}`}>
            {l}
          </button>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-4" style={{ filter }}>
        <section className="space-y-2 rounded-lg border border-white/10 bg-[#120e19] p-3 text-white" data-testid="tier-option-none">
          <h2 className="font-semibold">Today (colour only)</h2>
          <p className="text-xs text-white/60">For comparison: the tier is the item&rsquo;s colour, plus the name where there is room.</p>
          <Surfaces mark={null} locale={locale} />
        </section>
        {MARKS.map((m) => (
          <section key={m.id} className="space-y-2 rounded-lg border border-white/10 bg-[#120e19] p-3 text-white" data-testid={`tier-option-${m.id}`}>
            <h2 className="font-semibold">{m.title}</h2>
            <p className="text-xs text-white/60">{m.blurb}</p>
            <Surfaces mark={m.id} locale={locale} />
          </section>
        ))}
      </div>
    </div>
  );
}
