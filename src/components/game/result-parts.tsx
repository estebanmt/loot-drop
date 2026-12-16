"use client";

import { useRunCharacter } from "@/lib/character/run-character";
import Link from "next/link";
import { useEffect, useId, useState, type CSSProperties } from "react";

import { TIER_COLORS } from "@/components/scene/colors";
import { Fighter, type FighterPose } from "@/components/scene/fighter";
import { GlowFilter, PixelSvg, svgId } from "@/components/scene/sprite";
import { GAME_CONFIG } from "@/config/game";
import { format } from "@/i18n/format";
import type { Dictionary } from "@/i18n";
import { slotLabel, tierLabel } from "@/lib/items/names";
import { TIERS, type Tier } from "@/lib/rarity/tiers";
import type { ResultRoom } from "@/lib/runs/result";
import type { Locale } from "@/lib/site";

import { Countdown } from "./countdown";
import styles from "./result.module.css";
import type { ResultModel } from "./result-model";
import { TIER_TEXT } from "./tier-style";

/** Pieces of the result screen (DECISIONS L6), shared with the result lab's other layouts. */

const R = GAME_CONFIG.result;

/**
 * Entrance animations: each piece plays once from `at` ms for its kind's duration (`GAME_CONFIG.result`); with
 * reduced motion every piece only fades in, all together (spec §10.1).
 */
export type AnimKind = "rise" | "pop" | "fade" | "drop";
const DURATION: Record<AnimKind, number> = { rise: R.riseMs, pop: R.slotPopMs, fade: R.fadeMs, drop: R.bannerMs };

export function anim(kind: AnimKind, at: number, reduced: boolean, dur?: number): { className: string; style: CSSProperties } {
  if (reduced) return { className: styles.fade, style: { "--at": "0ms", "--dur": `${R.fadeMs}ms` } as CSSProperties };
  return { className: styles[kind], style: { "--at": `${at}ms`, "--dur": `${dur ?? DURATION[kind]}ms` } as CSSProperties };
}

/** `anim()` merged with a piece's own classes. */
export function animated(className: string, kind: AnimKind, at: number, reduced: boolean, dur?: number) {
  const a = anim(kind, at, reduced, dur);
  return { className: `${className} ${a.className}`, style: a.style };
}

/** The stone panel behind the paper doll. */
export const stoneClass = styles.stone;

/** A number counting up to `to` from `at` ms over `ms` (shown at once with reduced motion). */
export function useCountUp(to: number, at: number, ms: number, reduced: boolean): number {
  const [value, setValue] = useState(reduced ? to : 0);
  useEffect(() => {
    if (reduced) return;
    let frame = 0;
    const start = performance.now() + at;
    const tick = (now: number) => {
      const p = Math.max(0, Math.min(1, (now - start) / ms));
      setValue(Math.round(to * (1 - (1 - p) ** 3)));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [to, at, ms, reduced]);
  return reduced ? to : value;
}

/** Hex colours of a tier for text and borders on the dark page (Tailwind 400s, as `TIER_TEXT`). */
export const TIER_HEX: Record<Tier, string> = {
  common: "#d4d4d8",
  uncommon: "#4ade80",
  rare: "#60a5fa",
  epic: "#c084fc",
  legendary: "#fb923c",
};
export const EMPTY_HEX = "#71717a";
export const GOLD = "#e0b04a";
export const BLOOD = "#f87171";

/** The best tier in the result (the adventurer's aura). */
export const bestTier = (r: ResultModel): Tier | null => [...TIERS].reverse().find((t) => r.rooms.some((x) => x.tier === t)) ?? null;

/** The outcome in words, with its emoji (the share text's). */
export const outcomeText = (won: boolean, dict: Dictionary) => (won ? `${dict.result.won} ⚔️` : `${dict.result.lost} 💀`);

/** How far from the requirement, in words. */
export function marginText(r: ResultModel, dict: Dictionary) {
  if (r.margin === 0) return dict.result.exactly;
  return format(r.margin > 0 ? dict.result.overBy : dict.result.shortBy, { gs: Math.abs(r.margin) });
}

/** A room's item name, or the empty slot, for labels. */
export const itemLabel = (room: ResultRoom, locale: Locale, dict: Dictionary) => room.itemName?.[locale] ?? `${slotLabel(room.slot, locale)}: ${dict.run.empty}`;

/**
 * The adventurer wearing the run's loot (`Fighter`, DECISIONS L4) on a 25 × 33 box that fits every pose used here
 * with the sword and shield: victory on a win, kneeling on a loss.
 */
export function Doll({ r, locale, dict, pixel, pose, aura = true, className }: { r: ResultModel; locale: Locale; dict: Dictionary; pixel: number; pose?: FighterPose; aura?: boolean; className?: string }) {
  const uid = svgId(useId(), "doll");
  const look = useRunCharacter();
  const best = bestTier(r);
  const p = pose ?? (r.won ? "victory" : "kneel");
  return (
    <PixelSvg
      width={25}
      height={33}
      pixel={pixel}
      className={className}
      look={look.id}
      label={`${outcomeText(r.won, dict)}: ${r.rooms.map((x) => itemLabel(x, locale, dict)).join(", ")}`}
      defs={aura && best ? <GlowFilter id={uid} color={TIER_COLORS[best].base} strength={0.7} /> : undefined}
    >
      <Fighter pose={p} x={6} y={11} loadout={r.loadout} look={look} filter={aura && best ? `url(#${uid})` : undefined} />
    </PixelSvg>
  );
}

/** Aura (`gs` in the code) against the boss's requirement: a bar with the requirement marked, counting up. */
export function GsMeter({ r, dict, reduced, at = R.meterAtMs, dark = true, compact = false }: { r: ResultModel; dict: Dictionary; reduced: boolean; at?: number; dark?: boolean; compact?: boolean }) {
  const gs = useCountUp(r.gs, at, R.meterCountMs, reduced);
  // The bar's scale: a bit past whichever is larger, so the mark and the fill both fit.
  const scale = Math.max(r.requirement * R.meterScaleOverRequirement, r.gs * R.meterScaleOverGs);
  const fill = Math.min(1, gs / scale);
  const mark = r.requirement / scale;
  const reached = gs >= r.requirement;
  return (
    <div className="w-full space-y-1" data-testid="result-gs" data-gs={r.gs}>
      {!compact && (
        <div className="flex items-baseline justify-between gap-2">
          <span className="font-pixel-art text-lg tabular-nums" style={{ color: dark ? "#fff" : "#14101f" }}>
            {format(dict.result.gs, { gs })}
          </span>
          <span className={`text-xs ${dark ? "text-white/70" : "text-[#5b4a35]"}`}>{format(dict.result.requirement, { requirement: r.requirement })}</span>
        </div>
      )}
      <div className={`relative h-3 rounded-sm ${dark ? "bg-white/10" : "bg-[#14101f]/15"}`} role="meter" aria-valuemin={0} aria-valuemax={scale} aria-valuenow={r.gs} aria-label={format(dict.a11y.meter, { gs: r.gs, requirement: r.requirement })}>
        <div className="absolute inset-y-0 left-0 rounded-sm" style={{ width: `${fill * 100}%`, background: reached ? GOLD : BLOOD }} />
        <div className="absolute -inset-y-1 w-0.5" style={{ left: `${mark * 100}%`, background: dark ? "#fff" : "#14101f" }} title={`${r.requirement}`} />
      </div>
      {!compact && <p className={`text-right text-xs ${dark ? "text-white/60" : "text-[#5b4a35]"}`}>{marginText(r, dict)}</p>}
    </div>
  );
}

/** The item's name in its tier colour, or "Vacío". */
export function ItemName({ room, locale, dict, className = "" }: { room: ResultRoom; locale: Locale; dict: Dictionary; className?: string }) {
  return room.tier && room.itemName ? (
    <span className={`${TIER_TEXT[room.tier]} ${className}`}>{room.itemName[locale]}</span>
  ) : (
    <span className={`text-zinc-500 ${className}`}>{dict.run.empty}</span>
  );
}

/** A small tier tag: "Raro 45". */
export function TierTag({ tier, locale, dict, gs }: { tier: Tier | null; locale: Locale; dict: Dictionary; gs?: number }) {
  const label = tier ? tierLabel(tier, locale) : dict.run.empty;
  const color = tier ? TIER_HEX[tier] : EMPTY_HEX;
  return (
    <span className="inline-flex items-center gap-1 rounded-sm border px-1 text-[10px] leading-4 whitespace-nowrap" style={{ borderColor: color, color }}>
      {label}
      {gs !== undefined && <b className="tabular-nums">{gs}</b>}
    </span>
  );
}

/** The share text as players will paste it. */
export function SharePreview({ text, className = "" }: { text: string; className?: string }) {
  return (
    <pre className={`font-sans text-sm leading-6 whitespace-pre-wrap ${className}`} data-testid="share-text">
      {text}
    </pre>
  );
}

/** The countdown to the next puzzle and the link to the other mode. */
export function NextLinks({ r, dict, otherModeHref, className = "", linkClassName = "" }: { r: ResultModel; dict: Dictionary; otherModeHref: string; className?: string; linkClassName?: string }) {
  const other = r.mode === "normal" ? "hardcore" : "normal";
  return (
    <div className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm ${className}`}>
      <span className="tabular-nums" data-testid="result-countdown">
        <Countdown template={dict.result.nextPuzzle} />
      </span>
      <Link href={otherModeHref} className={linkClassName} data-testid="result-other-mode">
        {format(dict.result.playOther, { mode: dict.common[other] })} →
      </Link>
    </div>
  );
}
