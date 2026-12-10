"use client";

import Link from "next/link";
import { useEffect, useId, useState, type CSSProperties, type ReactNode } from "react";

import { Countdown } from "@/components/game/countdown";
import { TIER_TEXT } from "@/components/game/tier-style";
import { BossRoom } from "@/components/scene/boss";
import { bossFightPlan } from "@/components/scene/boss-fight";
import { bossFightFrame } from "@/components/scene/boss-fight-frame";
import { BOSS_DESIGNS } from "@/components/scene/bosses";
import { TIER_COLORS } from "@/components/scene/colors";
import { Fighter, type FighterPose } from "@/components/scene/fighter";
import { SCENE } from "@/components/scene/room-background";
import { GlowFilter, PixelSvg, svgId } from "@/components/scene/sprite";
import { GAME_CONFIG, GAME_MODES, type GameMode } from "@/config/game";
import { dictionary, format, type Dictionary } from "@/i18n";
import { slotLabel, tierLabel } from "@/lib/items/names";
import { TIERS, type Tier } from "@/lib/rarity/tiers";
import type { Locale } from "@/lib/site";
import { useViewportBox } from "@/lib/viewport/use-viewport-box";

import { COPY, type Copy } from "./copy";
import styles from "./result.module.css";
import { shareTextOf, type ResultData, type ResultRoom, type RevealGame } from "./samples";

/** What every layout gets: the result, the language and whether motion is reduced. */
export interface LayoutProps {
  r: ResultData;
  locale: Locale;
  reduced: boolean;
}

/** Everything a layout derives from its props: words, the share text, the other mode and the box's width. */
export function useView({ r, locale }: LayoutProps) {
  const box = useViewportBox();
  const dict: Dictionary = dictionary(locale);
  const copy: Copy = COPY[locale];
  const other = GAME_MODES.find((m) => m !== r.mode) as GameMode;
  return {
    dict,
    copy,
    share: shareTextOf(r, locale),
    other,
    wide: box.width >= GAME_CONFIG.ui.wideLayoutFromPx,
    width: box.width,
    bossName: BOSS_DESIGNS[r.boss].name[locale],
  };
}

/**
 * Entrance animations (lab only; step 19 moves the chosen layout's timings into `GAME_CONFIG`). Each piece plays
 * once from `at` ms; with reduced motion every piece only fades in, all together (spec §10.1).
 */
export type AnimKind = "rise" | "pop" | "fade" | "print" | "stamp" | "drop" | "slide";
export function anim(kind: AnimKind, at: number, reduced: boolean, dur?: number): { className: string; style: CSSProperties } {
  if (reduced) return { className: styles.fade, style: { "--at": "0ms", "--dur": "250ms" } as CSSProperties };
  return { className: styles[kind], style: { "--at": `${at}ms`, ...(dur ? { "--dur": `${dur}ms` } : {}) } as CSSProperties };
}

/** `anim()` merged with a piece's own classes. */
export function animated(className: string, kind: AnimKind, at: number, reduced: boolean, dur?: number) {
  const a = anim(kind, at, reduced, dur);
  return { className: `${className} ${a.className}`, style: a.style };
}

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
export const bestTier = (r: ResultData): Tier | null => [...TIERS].reverse().find((t) => r.rooms.some((x) => x.tier === t)) ?? null;

/** The outcome in words, with its emoji (the share text's). */
export const outcomeText = (won: boolean, dict: Dictionary) => (won ? `${dict.result.won} ⚔️` : `${dict.result.lost} 💀`);

/** How far from the requirement, in words. */
export function marginText(r: ResultData, copy: Copy) {
  if (r.margin === 0) return copy.exactly;
  return format(r.margin > 0 ? copy.overBy : copy.shortBy, { gs: Math.abs(r.margin) });
}

/**
 * The adventurer wearing the run's loot (`Fighter`, DECISIONS L4) on a 25 × 33 box that fits every pose used here
 * with the sword and shield: victory on a win, kneeling on a loss, standing otherwise.
 */
export function Doll({ r, locale, pixel, pose, aura = true, className }: { r: ResultData; locale: Locale; pixel: number; pose?: FighterPose; aura?: boolean; className?: string }) {
  const dict = dictionary(locale);
  const uid = svgId(useId(), "doll");
  const best = bestTier(r);
  const p = pose ?? (r.won ? "victory" : "kneel");
  return (
    <PixelSvg
      width={25}
      height={33}
      pixel={pixel}
      className={className}
      label={`${outcomeText(r.won, dict)}: ${r.rooms.map((x) => x.itemName?.[locale] ?? `${slotLabel(x.slot, locale)}: ${dict.run.empty}`).join(", ")}`}
      defs={aura && best ? <GlowFilter id={uid} color={TIER_COLORS[best].base} strength={0.7} /> : undefined}
    >
      <Fighter pose={p} x={6} y={11} loadout={r.loadout} filter={aura && best ? `url(#${uid})` : undefined} />
    </PixelSvg>
  );
}

/** The boss room at the end of the fight: the adventurer raising the sword over the boss's dust, or fallen before it, laughing. */
export function BossTableau({ r, locale, pixel, className }: { r: ResultData; locale: Locale; pixel: number; className?: string }) {
  const uid = svgId(useId(), "tableau");
  const plan = bossFightPlan({ loadout: r.loadout, health: r.requirement, won: r.won, reduced: true });
  const { svg } = bossFightFrame({ plan, t: plan.total, design: r.boss, loadout: r.loadout, uid });
  return (
    <PixelSvg width={SCENE.width} height={SCENE.height} pixel={pixel} className={className} label={`${BOSS_DESIGNS[r.boss].name[locale]}: ${outcomeText(r.won, dictionary(locale))}`}>
      <BossRoom ambientId={`${uid}-ambient`} />
      {svg}
    </PixelSvg>
  );
}

/** GS against the boss's requirement: a bar with the requirement marked, counting up. */
export function GsMeter({ r, locale, reduced, at = 200, dark = true, compact = false }: { r: ResultData; locale: Locale; reduced: boolean; at?: number; dark?: boolean; compact?: boolean }) {
  const dict = dictionary(locale);
  const copy = COPY[locale];
  const gs = useCountUp(r.gs, at, 900, reduced);
  // The bar's scale: a bit past whichever is larger, so the mark and the fill both fit.
  const scale = Math.max(r.requirement * 1.5, r.gs * 1.1);
  const fill = Math.min(1, gs / scale);
  const mark = r.requirement / scale;
  const reached = gs >= r.requirement;
  return (
    <div className="w-full space-y-1" data-testid="result-gs">
      {!compact && (
        <div className="flex items-baseline justify-between gap-2">
          <span className="font-pixel-art text-lg tabular-nums" style={{ color: dark ? "#fff" : "#14101f" }}>
            GS {gs}
          </span>
          <span className={`text-xs ${dark ? "text-white/70" : "text-[#5b4a35]"}`}>{format(dict.result.requirement, { requirement: r.requirement })}</span>
        </div>
      )}
      <div className={`relative h-3 rounded-sm ${dark ? "bg-white/10" : "bg-[#14101f]/15"}`} role="meter" aria-valuemin={0} aria-valuemax={scale} aria-valuenow={r.gs} aria-label={`GS ${r.gs} / ${r.requirement}`}>
        <div className="absolute inset-y-0 left-0 rounded-sm" style={{ width: `${fill * 100}%`, background: reached ? GOLD : BLOOD }} />
        <div className="absolute -inset-y-1 w-0.5" style={{ left: `${mark * 100}%`, background: dark ? "#fff" : "#14101f" }} title={`${r.requirement}`} />
      </div>
      {!compact && <p className={`text-right text-xs ${dark ? "text-white/60" : "text-[#5b4a35]"}`}>{marginText(r, copy)}</p>}
    </div>
  );
}

/** The item's name in its tier colour, or "Vacío". */
export function ItemName({ room, locale, className = "" }: { room: ResultRoom; locale: Locale; className?: string }) {
  const dict = dictionary(locale);
  return room.tier && room.itemName ? (
    <span className={`${TIER_TEXT[room.tier]} ${className}`}>{room.itemName[locale]}</span>
  ) : (
    <span className={`text-zinc-500 ${className}`}>{dict.run.empty}</span>
  );
}

/** A small tier tag: "Raro · 45". */
export function TierTag({ tier, locale, gs }: { tier: Tier | null; locale: Locale; gs?: number }) {
  const label = tier ? tierLabel(tier, locale) : dictionary(locale).run.empty;
  const color = tier ? TIER_HEX[tier] : EMPTY_HEX;
  return (
    <span className="inline-flex items-center gap-1 rounded-sm border px-1 text-[10px] leading-4 whitespace-nowrap" style={{ borderColor: color, color }}>
      {label}
      {gs !== undefined && <b className="tabular-nums">{gs}</b>}
    </span>
  );
}

/** The player's answer to a room: the game, the wrong guesses (struck through) or the timeout. */
export function AnswerLine({ room, copy, onLight = false }: { room: ResultRoom; copy: Copy; onLight?: boolean }) {
  const muted = onLight ? "text-[#6b5a45]" : "text-white/60";
  if (room.status === "timeout") return <span className={muted}>{copy.noAnswer}</span>;
  if (room.status === "wrong") {
    return (
      <span>
        <span className={muted}>{copy.yourGuess}: </span>
        {room.guesses.map((g, i) => (
          <span key={g}>
            {i > 0 && <span className={muted}> → </span>}
            <s className={onLight ? "text-[#8f2d3a]" : "text-red-300"}>{g}</s>
          </span>
        ))}
      </span>
    );
  }
  return (
    <span>
      <span className={muted}>{copy.yourAnswer}: </span>
      <b className={onLight ? "" : "text-white"}>{room.guesses[0]}</b>
    </span>
  );
}

/** The reveal: the 3 most common and 3 of the rarest valid answers, each in its tier's colour; the player's answer marked. */
export function RevealLists({ room, copy, onLight = false, columns = true }: { room: ResultRoom; copy: Copy; onLight?: boolean; columns?: boolean }) {
  const mine = room.status === "correct" ? room.guesses[0] : null;
  const list = (title: string, games: RevealGame[]) => (
    <div className="min-w-0 space-y-0.5">
      <p className={`text-[10px] tracking-wide uppercase ${onLight ? "text-[#6b5a45]" : "text-white/50"}`}>{title}</p>
      <ol className="space-y-0.5">
        {games.map((g) => (
          <li key={g.name} className="flex items-start gap-1.5 text-xs leading-4">
            <span className="mt-1 size-2 shrink-0 rounded-[1px]" style={{ background: onLight ? TIER_COLORS[g.tier].dark : TIER_HEX[g.tier] }} aria-hidden />
            <span className={g.name === mine ? "font-semibold underline decoration-2 underline-offset-2" : ""} style={{ color: onLight ? TIER_COLORS[g.tier].dark : TIER_HEX[g.tier] }}>
              {g.name}
              {g.name === mine && <span className={onLight ? "text-[#14101f]" : "text-white"}> · {copy.youFound}</span>}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
  return (
    <div className={columns ? "grid grid-cols-2 gap-3" : "space-y-2"}>
      {list(copy.mostCommon, room.reveal.common)}
      {list(copy.rarest, room.reveal.rarest)}
    </div>
  );
}

/** Step 19's "I think this was correct" after a wrong answer (spec, PLAN.md step 19); here it only shows where it sits. */
export function ReportButton({ copy, onLight = false }: { copy: Copy; onLight?: boolean }) {
  const [sent, setSent] = useState(false);
  return (
    <button
      type="button"
      disabled={sent}
      onClick={() => setSent(true)}
      className={`text-[11px] underline underline-offset-2 disabled:no-underline ${onLight ? "text-[#6b5a45]" : "text-white/60 hover:text-white"}`}
    >
      {sent ? copy.reported : `⚑ ${copy.report}`}
    </button>
  );
}

/** Shares the result (the game's `ShareButton` logic, styled per layout): Web Share on phones, the clipboard elsewhere. */
export function ShareAction({ text, dict, className, children }: { text: string; dict: Dictionary; className: string; children?: ReactNode }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const touch = typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches;
    if (touch) {
      try {
        await navigator.share({ text });
        return;
      } catch {
        // Cancelled or refused: the clipboard.
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Blocked: the text is on screen.
    }
  };
  return (
    <button type="button" onClick={share} className={className} data-testid="share-button">
      {children}
      {copied ? dict.result.copied : dict.result.share}
    </button>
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
export function NextLinks({ r, locale, className = "", linkClassName = "" }: { r: ResultData; locale: Locale; className?: string; linkClassName?: string }) {
  const dict = dictionary(locale);
  const other = GAME_MODES.find((m) => m !== r.mode) as GameMode;
  return (
    <div className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm ${className}`}>
      <span className="tabular-nums" data-testid="result-countdown">
        <Countdown template={dict.result.nextPuzzle} />
      </span>
      <Link href={`/play/${other}`} className={linkClassName} data-testid="result-other-mode">
        {format(dict.result.playOther, { mode: dict.common[other] })} →
      </Link>
    </div>
  );
}
