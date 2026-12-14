"use client";

import { useEffect, useRef, useState } from "react";

import { GAME_CONFIG } from "@/config/game";
import { slotLabel, tierLabel } from "@/lib/items/names";
import type { Tier } from "@/lib/rarity/tiers";
import type { RoomView } from "@/lib/runs/views";
import type { Locale } from "@/lib/site";

import { TIER_COLORS } from "./colors";
import { ItemIcon } from "./item-icon";

/** The room screen's HUD (PLAN.md step 13, DECISIONS L2). */

/**
 * Milliseconds left until `endsAtMs` on the server's clock (`clockOffsetMs` = server − browser), or null while
 * no timer runs. Calls `onExpire` once at 0; the server still accepts answers for a short grace (D14).
 */
export function useCountdown(endsAtMs: number | null, clockOffsetMs: number, onExpire: () => void): number | null {
  const [left, setLeft] = useState<number | null>(null);
  const expire = useRef(onExpire);
  useEffect(() => {
    expire.current = onExpire;
  });
  useEffect(() => {
    if (endsAtMs === null) return;
    let expired = false;
    const tick = () => {
      const ms = Math.max(0, endsAtMs - (Date.now() + clockOffsetMs));
      setLeft(ms);
      if (ms === 0 && !expired) {
        expired = true;
        expire.current();
      }
    };
    tick();
    const id = setInterval(tick, 100);
    return () => clearInterval(id);
  }, [endsAtMs, clockOffsetMs]);
  return endsAtMs === null ? null : left;
}

/** Calm until the last seconds, then amber, then red (`GAME_CONFIG.ui`). */
export function timerColor(seconds: number): string {
  if (seconds <= GAME_CONFIG.ui.timerDangerSeconds) return "#ef4444";
  if (seconds <= GAME_CONFIG.ui.timerWarnSeconds) return "#f59e0b";
  return "#86efac";
}

/** A small pixel clock, so the countdown reads as time. */
export function ClockIcon({ color = "currentColor", size = 14 }: { color?: string; size?: number }) {
  return (
    <svg viewBox="0 0 8 8" width={size} height={size} shapeRendering="crispEdges" aria-hidden className="shrink-0">
      <path d="M2 0h4v1H2zM1 1h1v1H1zM6 1h1v1H6zM0 2h1v4H0zM7 2h1v4H7zM1 6h1v1H1zM6 6h1v1H6zM2 7h4v1H2zM4 2h1v2H4zM5 4h1v1H5z" fill={color} />
    </svg>
  );
}

interface TimerProps {
  /** Milliseconds left, or null while the room isn't open (the timer shows full and doesn't run). */
  leftMs: number | null;
  totalSeconds: number;
  label: string;
}

/** Phone layout: a ring beside the input. */
export function TimerRing({ leftMs, totalSeconds, label, size = 44 }: TimerProps & { size?: number }) {
  const share = leftMs === null ? 1 : Math.min(1, leftMs / (totalSeconds * 1000));
  const seconds = leftMs === null ? totalSeconds : Math.ceil(leftMs / 1000);
  const r = size / 2 - 4;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="timer" aria-label={label} data-testid="timer" data-running={leftMs !== null}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="rgba(0,0,0,0.55)" stroke="rgba(255,255,255,0.15)" strokeWidth={4} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={timerColor(seconds)}
          strokeWidth={4}
          strokeDasharray={c}
          strokeDashoffset={c * (1 - share)}
          className={leftMs === null ? "opacity-40" : ""}
        />
      </svg>
      <span
        className="absolute inset-0 flex flex-col items-center justify-center font-mono text-sm leading-none font-semibold tabular-nums"
        style={{ color: leftMs === null ? undefined : timerColor(seconds) }}
        aria-hidden
      >
        <ClockIcon size={9} />
        {seconds}
      </span>
    </div>
  );
}

/** Desktop dialogue box: a clock, the seconds and a thin bar, colour-shifting at the end. */
export function TimerBar({ leftMs, totalSeconds, label }: TimerProps) {
  const share = leftMs === null ? 1 : Math.min(1, leftMs / (totalSeconds * 1000));
  const seconds = leftMs === null ? totalSeconds : Math.ceil(leftMs / 1000);
  const color = timerColor(seconds);
  return (
    <div className="flex items-center gap-2" role="timer" aria-label={label} data-testid="timer" data-running={leftMs !== null}>
      <span className="flex w-14 items-center gap-1.5 font-mono text-sm font-semibold tabular-nums" style={{ color }} aria-hidden>
        <ClockIcon color={color} />
        {seconds} s
      </span>
      <div className="h-2 flex-1 overflow-hidden rounded-sm bg-white/10">
        <div className={`h-full ${leftMs === null ? "opacity-40" : ""}`} style={{ width: `${share * 100}%`, background: color }} />
      </div>
    </div>
  );
}

/**
 * The category on a pixel-cloth banner with the question spelled out above it ("Nombra un juego de:"), in the
 * plain font (L2: the pixel font only for short labels). `large` for the desktop scene.
 */
export function CategoryBanner({
  name,
  prompt,
  placeholder,
  large = false,
  className = "",
  style,
}: {
  name: string | null;
  prompt: string;
  placeholder: string;
  large?: boolean;
  className?: string;
  style?: React.CSSProperties;
}) {
  const short = name !== null && name.length <= GAME_CONFIG.ui.pixelLabelMaxChars;
  const long = name !== null && name.length > 34;
  const nameSize = short
    ? large
      ? "font-pixel-art text-[18px] leading-[1.6]"
      : "font-pixel-art text-[13px] leading-[1.7]"
    : large
      ? `${long ? "text-xl" : "text-2xl"} leading-snug font-semibold`
      : `${long ? "text-sm" : "text-base"} leading-snug font-semibold`;
  return (
    <div className={`mx-auto ${className}`} style={style}>
      <div className="mx-[-6px] h-[3px] bg-[#6b4a2b]" />
      <div className={`border-x-[3px] border-b-[3px] border-[#1a1426] bg-[#8f2d3a] text-center shadow-[inset_0_3px_0_#b23a48] ${large ? "px-5 py-2.5" : "px-3 py-1.5"}`}>
        {name ? (
          <>
            <p className={`${large ? "text-sm" : "text-[11px]"} leading-tight text-[#fff4d6]/80`}>{prompt}</p>
            <h2 className={`text-balance text-[#fff4d6] ${nameSize}`} data-testid="room-name">
              {name}
            </h2>
          </>
        ) : (
          <p className="font-pixel-art text-[10px] leading-[1.9] text-[#fff4d6]/60">{placeholder}</p>
        )}
      </div>
    </div>
  );
}

/** "Sala 4/7 · Armadura" in the pixel font (a short label). */
export function RoomCounter({ text, slot, className = "" }: { text: string; slot: string; className?: string }) {
  return (
    <p className={`font-pixel-art text-[8px] leading-[1.6] tracking-tight text-white/70 ${className}`}>
      {text} · {slot}
    </p>
  );
}

/** A slot receiving its item (step 15): it flashes in the tier's colour, or fades in with reduced motion. */
export interface SlotEffect {
  room: number;
  tier: Tier;
  kind: "flash" | "fade";
  ms: number;
}

function slotEffectProps(effect: SlotEffect | null | undefined, room: number): { className: string; style?: React.CSSProperties } {
  if (!effect || effect.room !== room) return { className: "" };
  if (effect.kind === "fade") return { className: "reveal-fade-in" };
  return { className: "reveal-slot-flash", style: { "--flash": TIER_COLORS[effect.tier].light, "--dur": `${effect.ms}ms` } as React.CSSProperties };
}

/** The 7 slots: icons in a row (phone) or a column with slot and tier names (desktop side panel). */
export function HudInventory({
  rooms,
  current,
  locale,
  layout,
  emptyLabel,
  effect,
  className = "",
}: {
  rooms: readonly RoomView[];
  current: number | null;
  locale: Locale;
  layout: "row" | "column";
  emptyLabel: string;
  effect?: SlotEffect | null;
  className?: string;
}) {
  const items = rooms.map((r) => {
    const tier = r.status === "correct" && r.tier ? r.tier : null;
    const empty = r.status === "wrong" || r.status === "timeout";
    const slot = slotLabel(r.slot, locale);
    const label = tier ? (r.itemName?.[locale] ?? `${tierLabel(tier, locale)} · ${slot}`) : empty ? `${slot}: ${emptyLabel}` : slot;
    return { r, tier, empty, slot, label };
  });
  if (layout === "column") {
    return (
      <ol className={`space-y-1 ${className}`} data-testid="hud-inventory">
        {items.map(({ r, tier, empty, slot, label }) => {
          const fx = slotEffectProps(effect, r.room);
          return (
          <li
            key={r.room}
            data-room={r.room}
            data-tier={tier ?? ""}
            title={label}
            className={`flex items-center gap-3 rounded-md px-2 py-1.5 ${r.room === current ? "bg-white/10 ring-1 ring-white/30" : ""} ${fx.className}`}
            style={fx.style}
          >
            <ItemIcon slot={r.slot} tier={tier} pixel={3} label={label} animated={false} pips />
            <span className="min-w-0 leading-tight">
              <span className={`block text-sm font-medium ${tier || r.room === current ? "text-white" : "text-white/75"}`}>{slot}</span>
              <span
                className={`block truncate text-xs ${tier ? "" : empty ? "text-white/55" : "text-white/45"}`}
                style={tier ? { color: TIER_COLORS[tier].light } : undefined}
              >
                {tier ? tierLabel(tier, locale) : empty ? emptyLabel : "—"}
              </span>
            </span>
          </li>
          );
        })}
      </ol>
    );
  }
  return (
    <ol className={`flex gap-1 ${className}`} data-testid="hud-inventory">
      {items.map(({ r, tier, empty, label }) => {
        const fx = slotEffectProps(effect, r.room);
        return (
          <li
            key={r.room}
            data-room={r.room}
            data-tier={tier ?? ""}
            title={label}
            className={`rounded-sm border bg-black/40 p-0.5 ${
              r.room === current ? "border-white/80" : tier ? "border-white/35" : empty ? "border-white/25" : "border-dashed border-white/30"
            } ${fx.className}`}
            style={fx.style}
          >
            <ItemIcon slot={r.slot} tier={tier} pixel={2} label={label} animated={false} pips />
          </li>
        );
      })}
    </ol>
  );
}
