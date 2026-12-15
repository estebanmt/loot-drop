"use client";

import Link from "next/link";
import type { CSSProperties, MouseEvent, ReactNode } from "react";

import { BLOOD, GOLD } from "@/components/game/result-parts";
import { GAME_MODES, type GameMode } from "@/config/game";
import { format } from "@/i18n/format";
import type { Dictionary } from "@/i18n";
import { lootCount, type ModeDay } from "@/lib/plays/mode-day";
import type { Locale } from "@/lib/site";

import styles from "./home.module.css";
import { PixelLine } from "./pixel-line";
import { SlotRow } from "./slot-row";
import { cardText, ctaText, hintText, statusText } from "./words";

/**
 * The mode picker under the scene (DECISIONS L7): clean modern UI with stepped pixel corners. The tagline, two tabs
 * (each mode's name in Jersey 10, its room time and retries, and today's state), then the chosen mode's panel: its one-line rules, "Botín de hoy
 * n/7" over the seven slots, and one button that opens the mode ("Entrar", "Continuar" or "Ver resultado").
 */

const STEP = 3;
const stepVars = { "--step": `${STEP}px` } as CSSProperties;

/** A box with stepped pixel corners: a border of `edge`, `fill` inside. */
export function Stepped({ edge, fill, step = STEP, className = "", innerClassName = "", children }: { edge: string; fill: string; step?: number; className?: string; innerClassName?: string; children: ReactNode }) {
  const vars = { "--step": `${step}px` } as CSSProperties;
  return (
    <div className={`${styles.stepped} ${className}`} style={{ ...vars, background: edge, padding: step }}>
      <div className={`${styles.stepped} h-full ${innerClassName}`} style={{ ...vars, background: fill }}>
        {children}
      </div>
    </div>
  );
}

/** A mode's colour: gold for Normal, red for Hardcore. */
export const modeEdge = (mode: GameMode) => (mode === "hardcore" ? BLOOD : GOLD);
const statusColor = (d: ModeDay) => (d.status === "done" ? (d.won ? GOLD : BLOOD) : d.status === "playing" ? "#ffffff" : "#e4e4e7");

export interface ModePickerProps {
  modes: Record<GameMode, ModeDay>;
  mode: GameMode;
  onMode: (mode: GameMode) => void;
  wide: boolean;
  locale: Locale;
  dict: Dictionary;
  reduced: boolean;
  /** Where each mode's button goes (its play route). */
  playHref: (mode: GameMode) => string;
  /** Called on the button's click before it navigates (the lab cancels it and shows where it would go). */
  onPlay?: (mode: GameMode, event: MouseEvent<HTMLAnchorElement>) => void;
}

export function ModePicker({ modes, mode, onMode, wide, locale, dict, reduced, playHref, onPlay }: ModePickerProps) {
  const day = modes[mode];
  const hard = mode === "hardcore";

  const tabs = (
    <div role="radiogroup" aria-label={dict.home.modes} className="grid grid-cols-2 gap-2">
      {GAME_MODES.map((m) => {
        const on = m === mode;
        const edge = modeEdge(m);
        const d = modes[m];
        return (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onMode(m)}
            onKeyDown={(e) => {
              // Radio group keys: the arrows move the choice.
              if (e.key !== "ArrowLeft" && e.key !== "ArrowRight" && e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
              e.preventDefault();
              const next = GAME_MODES[(GAME_MODES.indexOf(m) + (e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 1) + GAME_MODES.length) % GAME_MODES.length];
              onMode(next);
              (e.currentTarget.parentElement?.querySelector(`[data-mode="${next}"]`) as HTMLElement | null)?.focus();
            }}
            tabIndex={on ? 0 : -1}
            className={`${styles.stepped} group text-left`}
            style={{ ...stepVars, background: on ? edge : "rgba(255,255,255,0.22)", padding: on ? STEP : 1 }}
            data-testid={`home-mode-${m}`}
            data-mode={m}
            data-status={d.status}
            data-won={d.status === "done" ? String(d.won) : undefined}
          >
            <span
              className={`${styles.stepped} flex h-full flex-col gap-1.5 px-2.5 py-2 group-hover:brightness-125 group-focus-visible:outline-2 group-focus-visible:-outline-offset-4 group-focus-visible:outline-white`}
              style={{ ...stepVars, background: on ? (m === "hardcore" ? "#2a0d12" : "#2a2010") : "#15111f" }}
            >
              <PixelLine size={wide ? 2 : 1} style={{ color: on ? edge : "#f4f4f5" }}>
                {dict.common[m]}
              </PixelLine>
              <span className={`-mt-0.5 font-semibold ${wide ? "text-xs" : "text-[11px]"} ${on ? "text-white/80" : "text-white/60"}`} data-testid={`home-card-${m}`}>
                {cardText(m, dict)}
              </span>
              <span className={`font-semibold text-balance ${wide ? "text-xs" : "text-[11px]"}`} style={{ color: statusColor(d) }} data-testid={`home-status-${m}`}>
                {statusText(d, dict)}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );

  const panel = (
    <Stepped edge="rgba(255,255,255,0.18)" fill="#14101f" innerClassName={wide ? "p-4" : "px-3 py-2.5"}>
      <div data-testid="home-chosen-mode" data-mode={mode}>
        <p className={`leading-snug text-white/90 ${wide ? "text-sm" : "text-xs"}`}>{hintText(mode, dict)}</p>
        <p className={`mt-2 font-semibold text-white/75 ${wide ? "text-xs" : "text-[11px]"}`} data-testid="home-loot-label">
          {format(dict.home.loot, { n: lootCount(day) })}
        </p>
        <SlotRow day={day} locale={locale} dict={dict} pixel={wide ? 2 : 1} gap={wide ? 4 : 3} reduced={reduced} className="mt-1" bright />
        <Link
          href={playHref(mode)}
          onClick={onPlay ? (e) => onPlay(mode, e) : undefined}
          className={`${styles.stepped} mt-2.5 block w-full py-2 text-center font-semibold ${wide ? "text-base" : "text-sm"} hover:brightness-110 focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white`}
          style={{ ...stepVars, ...(day.status === "done" ? { background: "#2a2438", color: "#ffffff" } : hard ? { background: "#b91c1c", color: "#ffffff" } : { background: GOLD, color: "#14101f" }) }}
          data-testid={`home-play-${mode}`}
          data-cta={day.status}
        >
          {format(dict.home.ctaMode, { cta: ctaText(day, dict), mode: dict.common[mode] })} <span aria-hidden>→</span>
        </Link>
      </div>
    </Stepped>
  );

  const pitch = <p className={`text-white/85 ${wide ? "text-sm" : "text-xs"}`}>{dict.home.tagline}</p>;
  return wide ? (
    <div className="grid grid-cols-2 items-start gap-4">
      <div className="space-y-2">
        {pitch}
        {tabs}
      </div>
      {panel}
    </div>
  ) : (
    <div className="space-y-2">
      {pitch}
      {tabs}
      {panel}
    </div>
  );
}
