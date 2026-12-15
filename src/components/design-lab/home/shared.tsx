"use client";

import { createContext, useContext, type CSSProperties, type ReactNode } from "react";

import { Countdown } from "@/components/game/countdown";
import { BLOOD, EMPTY_HEX, GOLD } from "@/components/game/result-parts";
import { fitPixel } from "@/components/home/home-screen";
import { ctaText, statusText } from "@/components/home/words";
import { BOSS_DESIGNS } from "@/components/scene/bosses";
import type { Look } from "@/components/scene/looks";
import { GAME_CONFIG, type GameMode } from "@/config/game";
import { dictionary, format, type Dictionary } from "@/i18n";
import type { LookId } from "@/lib/character/looks";
import type { ModeDay } from "@/lib/plays/mode-day";
import { IGDB_CREDIT, LOCALES, type Locale } from "@/lib/site";
import { useViewportBox } from "@/lib/viewport/use-viewport-box";

import { COPY } from "./copy";
import styles from "./home.module.css";
import type { HomeSample } from "./samples";

/** What the home lab's homes share (PLAN.md step 20). */

export { anim, animated, BLOOD, GOLD, stoneClass, TIER_HEX } from "@/components/game/result-parts";
/** The seven slots of a mode today: the game's own (`src/components/home/slot-row.tsx`). */
export { SlotRow } from "@/components/home/slot-row";
export { fitPixel, statusText, ctaText };
export { styles };

/** The lab's words: the game's home words (`dict.home`) and the lab's own (A–G). */
export type Copy = Dictionary["home"] & (typeof COPY)["es-CL"];

/** What every home gets: the day's sample, the language, whether motion is reduced and the adventurer to draw. */
export interface HomeProps {
  s: HomeSample;
  locale: Locale;
  reduced: boolean;
  look: Look;
}

/** What a home's buttons do in the lab: nothing leaves the lab, the frame shows what would happen. */
export interface HomeActions {
  play: (mode: GameMode) => void;
  stats: () => void;
  /** The next look (or the previous one, `-1`): step 28's picker. */
  changeLook: (step?: 1 | -1) => void;
  /** H (the game's home) chooses a character directly: its arrows and the roster. */
  setLook: (id: LookId) => void;
  setLocale: (locale: Locale) => void;
}

const Actions = createContext<HomeActions>({ play: () => {}, stats: () => {}, changeLook: () => {}, setLook: () => {}, setLocale: () => {} });
export const HomeActionsProvider = Actions.Provider;
export const useHomeActions = () => useContext(Actions);

/** Everything a home derives from its props: words, the box, the boss and each mode's line of state. */
export function useHomeView({ s, locale }: HomeProps) {
  const box = useViewportBox();
  const dict: Dictionary = dictionary(locale);
  const copy: Copy = { ...dict.home, ...COPY[locale] };
  return {
    dict,
    copy,
    width: box.width,
    height: box.height,
    wide: box.width >= GAME_CONFIG.ui.wideLayoutFromPx,
    bossName: BOSS_DESIGNS[s.boss].name[locale],
    hint: (mode: GameMode) => (mode === "normal" ? dict.home.normalHint : dict.home.hardcoreHint),
    status: (mode: GameMode) => statusText(s.modes[mode], dict),
    cta: (mode: GameMode) => ctaText(s.modes[mode], dict),
  };
}

/** The colour of a mode's state: gold for a win, red for a loss, white while playing, muted before. */
export const statusColor = (day: ModeDay) => (day.status === "done" ? (day.won ? GOLD : BLOOD) : day.status === "playing" ? "#ffffff" : "#a1a1aa");

/** The countdown to the next puzzle in a template ("Próximo puzzle en {time}"), ticking. */
export function CountdownText({ template, className }: { template: string; className?: string }) {
  return (
    <span className={`tabular-nums ${className ?? ""}`} data-testid="home-countdown">
      <Countdown template={template} />
    </span>
  );
}

/** ES / EN. In the lab it switches the lab's language; step 21 writes the cookie (`LocaleSwitch`). */
export function LangSwitch({ locale, label, tone = "dark", className = "" }: { locale: Locale; label: string; tone?: "dark" | "paper"; className?: string }) {
  const { setLocale } = useHomeActions();
  const on = tone === "dark" ? "bg-white text-[#14101f]" : "bg-[#14101f] text-[#fff4d6]";
  const off = tone === "dark" ? "text-white/70 hover:text-white" : "text-[#5b4a35] hover:text-[#14101f]";
  return (
    <div role="group" aria-label={label} className={`flex gap-0.5 text-xs ${className}`} data-testid="home-locale">
      {LOCALES.map((l) => (
        <button key={l} type="button" onClick={() => setLocale(l)} aria-pressed={l === locale} className={`min-h-8 min-w-9 rounded-sm px-2 font-semibold ${l === locale ? on : off}`}>
          {l === "en" ? "EN" : "ES"}
        </button>
      ))}
    </div>
  );
}

/** Three bars, in pixels. */
export function StatsIcon({ size = 14, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg viewBox="0 0 7 7" width={size} height={size} shapeRendering="crispEdges" aria-hidden>
      <rect x={0} y={4} width={2} height={3} fill={color} />
      <rect x={2.5} y={1} width={2} height={6} fill={color} />
      <rect x={5} y={3} width={2} height={4} fill={color} />
    </svg>
  );
}

/** The stats button (the modal itself is step 21; the lab shows a placeholder). */
export function StatsButton({ label, className = "", iconOnly = false }: { label: string; className?: string; iconOnly?: boolean }) {
  const { stats } = useHomeActions();
  return (
    <button type="button" onClick={stats} className={`inline-flex min-h-8 items-center gap-1.5 ${className}`} aria-label={iconOnly ? label : undefined} data-testid="home-stats">
      <StatsIcon />
      {!iconOnly && <span>{label}</span>}
    </button>
  );
}

/** The IGDB credit (spec §12). */
export function HomeFooter({ dict, className = "" }: { dict: Dictionary; className?: string }) {
  return (
    <footer className={`text-center text-xs ${className}`} data-testid="home-footer">
      {dict.common.dataCredit}{" "}
      <a href={IGDB_CREDIT.url} className="underline underline-offset-4">
        {IGDB_CREDIT.label}
      </a>
    </footer>
  );
}

/** "Cambiar" under the adventurer: where step 28's character picker would open. The lab cycles the looks. */
export function ChangeLook({ look, copy, className = "", style }: { look: Look; copy: Copy; className?: string; style?: CSSProperties }) {
  const { changeLook } = useHomeActions();
  return (
    <button
      type="button"
      onClick={() => changeLook()}
      className={`inline-flex min-h-7 items-center gap-1 rounded-sm border border-white/25 bg-black/55 px-2 text-[11px] text-white/90 hover:border-white/60 ${className}`}
      style={style}
      aria-label={format(copy.character, { name: look.name })}
      data-testid="home-change-look"
    >
      <span aria-hidden>⇄</span> {copy.change}
    </button>
  );
}

/** A button that plays (or continues, or shows the result of) a mode. */
export function PlayButton({ mode, children, className = "", style, label }: { mode: GameMode; children: ReactNode; className?: string; style?: CSSProperties; label?: string }) {
  const { play } = useHomeActions();
  return (
    <button type="button" onClick={() => play(mode)} className={className} style={style} aria-label={label} data-testid={`home-play-${mode}`}>
      {children}
    </button>
  );
}

export { EMPTY_HEX };
