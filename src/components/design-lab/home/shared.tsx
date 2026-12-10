"use client";

import { createContext, useContext, type CSSProperties, type ReactNode } from "react";

import { Countdown } from "@/components/game/countdown";
import { BLOOD, EMPTY_HEX, GOLD, outcomeText } from "@/components/game/result-parts";
import { BOSS_DESIGNS } from "@/components/scene/bosses";
import { TIER_COLORS } from "@/components/scene/colors";
import { ItemIcon } from "@/components/scene/item-icon";
import type { Look } from "@/components/scene/looks";
import { GAME_CONFIG, type GameMode } from "@/config/game";
import { dictionary, format, type Dictionary } from "@/i18n";
import { slotForRoom, slotLabel, tierLabel } from "@/lib/items/names";
import { IGDB_CREDIT, LOCALES, type Locale } from "@/lib/site";
import { useViewportBox } from "@/lib/viewport/use-viewport-box";

import { COPY, type Copy } from "./copy";
import styles from "./home.module.css";
import { slotStates, type HomeSample, type ModeDay } from "./samples";

/** What the home lab's homes share (PLAN.md step 20). */

export { anim, animated, BLOOD, GOLD, stoneClass, TIER_HEX } from "@/components/game/result-parts";
export { styles };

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
  setLocale: (locale: Locale) => void;
}

const Actions = createContext<HomeActions>({ play: () => {}, stats: () => {}, changeLook: () => {}, setLocale: () => {} });
export const HomeActionsProvider = Actions.Provider;
export const useHomeActions = () => useContext(Actions);

/** Everything a home derives from its props: words, the box, the boss and each mode's line of state. */
export function useHomeView({ s, locale }: HomeProps) {
  const box = useViewportBox();
  const dict: Dictionary = dictionary(locale);
  const copy: Copy = COPY[locale];
  return {
    dict,
    copy,
    width: box.width,
    height: box.height,
    wide: box.width >= GAME_CONFIG.ui.wideLayoutFromPx,
    bossName: BOSS_DESIGNS[s.boss].name[locale],
    hint: (mode: GameMode) => (mode === "normal" ? dict.home.normalHint : dict.home.hardcoreHint),
    status: (mode: GameMode) => statusText(s.modes[mode], dict, copy),
    cta: (mode: GameMode) => ctaText(s.modes[mode], copy),
  };
}

/** A mode's state today in words: not started, the room being played, or the GS and the outcome. */
export function statusText(day: ModeDay, dict: Dictionary, copy: Copy): string {
  if (day.status === "fresh") return copy.fresh;
  if (day.status === "playing") return format(copy.playing, { room: day.room });
  return format(copy.done, { gs: day.gs, outcome: outcomeText(day.won, dict) });
}

/** What a mode's button says: enter, continue, or see the result. */
export const ctaText = (day: ModeDay, copy: Copy) => (day.status === "fresh" ? copy.enter : day.status === "playing" ? copy.continue : copy.seeResult);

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

/**
 * The seven rooms of a mode today, one icon per slot: dashed and faint before they're reached, the current room
 * outlined, then each item in its tier's colour (or the empty slot). The share row, drawn with the inventory's icons.
 */
export function SlotRow({ day, locale, dict, pixel = 2, reduced, gap = 4, className = "", bright = false }: { day: ModeDay; locale: Locale; dict: Dictionary; pixel?: number; reduced: boolean; gap?: number; className?: string; /** H: rooms still to come and empty slots drawn brighter. */ bright?: boolean }) {
  const faint = bright ? "#7a7296" : "#3b3452";
  const size = 10 * pixel + 4;
  return (
    <ol className={`flex ${className}`} style={{ gap }} aria-label={statusText(day, dict, COPY[locale])}>
      {slotStates(day).map((st, i) => {
        const slot = slotForRoom(i + 1);
        const name = slotLabel(slot, locale);
        const tier = st.kind === "tier" ? st.tier : null;
        const border = st.kind === "tier" ? (tier ? TIER_COLORS[tier].base : faint) : st.kind === "current" ? "#ffffff" : faint;
        return (
          <li
            key={slot}
            className={`flex shrink-0 items-center justify-center rounded-[3px] ${st.kind === "current" && !reduced ? styles.pulse : ""}`}
            style={{
              width: size,
              height: size,
              border: `1px ${st.kind === "pending" ? "dashed" : "solid"} ${border}`,
              background: tier ? `${TIER_COLORS[tier].dark}55` : bright ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.25)",
            }}
            title={st.kind === "tier" ? `${name}: ${tier ? tierLabel(tier, locale) : dict.run.empty}` : name}
          >
            <ItemIcon slot={slot} tier={tier} pixel={pixel} animated={!reduced} label={name} className={st.kind === "pending" ? (bright ? "opacity-75" : "opacity-40") : st.kind === "tier" && !tier ? (bright ? "opacity-90" : "opacity-60") : ""} />
          </li>
        );
      })}
    </ol>
  );
}

/** The largest whole-number pixel at which a `w` × `h` picture fits in `availW` × `availH`, within [min, max]. */
export function fitPixel(w: number, h: number, availW: number, availH: number, min = 1, max = 8) {
  return Math.max(min, Math.min(max, Math.floor(Math.min(availW / w, availH / h))));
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
