"use client";

import { useState } from "react";

import { GAME_MODES, type GameMode } from "@/config/game";
import { format } from "@/i18n";

import { CAMP, CAMP_HERO_X, CampScene, GROUND, type CastleFlag } from "./camp-scene";
import type { ModeDay } from "./samples";
import { animated, BLOOD, ChangeLook, CountdownText, fitPixel, GOLD, HomeFooter, LangSwitch, PlayButton, SlotRow, StatsButton, statusColor, useHomeView, type HomeProps } from "./shared";

/**
 * F · Camp by the castle, mode tabs (from docs/screenshots/reference_main_menu.png): the adventurer camps near
 * today's castle, far back on the right at the end of the road. Under the scene, two tabs (each mode's name and
 * today's state); choosing Hardcore lights the castle red. Below, the chosen mode's rules, its seven slots and one
 * big button. Select, then enter: it works the same on touch and with a mouse.
 */

/** The mode shown first: the first one not finished today. */
export const firstOpenMode = (modes: Record<GameMode, ModeDay>): GameMode => GAME_MODES.find((m) => modes[m].status !== "done") ?? "normal";

/** The castle's flag for a mode's day: the banner, or gold or black once it's finished. */
export const flagOf = (day: ModeDay): CastleFlag => (day.status === "done" ? (day.won ? "won" : "lost") : "banner");

/**
 * F's mode picker: two tabs (each mode's name and today's state), then the chosen mode's rules, its seven slots and
 * one big button. `tagline` adds the game's one-line pitch above the tabs; `row` puts the tabs and the panel side by
 * side (H on desktop, under the wide scene). Shared with H.
 */
export function ModePicker({ props, mode, onMode, tagline = false, row = false }: { props: HomeProps; mode: GameMode; onMode: (mode: GameMode) => void; tagline?: boolean; row?: boolean }) {
  const { s, locale, reduced } = props;
  const v = useHomeView(props);
  const day = s.modes[mode];
  const hard = mode === "hardcore";
  const pitch = tagline && <p className={`text-white/60 ${v.wide ? "text-sm" : "text-xs"}`}>{v.dict.home.tagline}</p>;
  const tabs = (
      <div role="radiogroup" aria-label={v.copy.modes} className="grid grid-cols-2 gap-2">
        {GAME_MODES.map((m) => {
          const on = m === mode;
          const edge = m === "hardcore" ? BLOOD : GOLD;
          return (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onMode(m)}
              className={`flex flex-col gap-0.5 rounded-sm border-2 px-2 py-1.5 text-left ${on ? "" : "border-white/15 hover:border-white/35"}`}
              style={on ? { borderColor: edge, background: m === "hardcore" ? "#2a0d12" : "#2a2010" } : undefined}
              data-testid={`home-mode-${m}`}
            >
              <span className={`font-pixel-art ${v.wide ? "text-sm" : "text-[11px]"}`} style={{ color: on ? edge : "#d4d4d8" }}>
                {v.dict.common[m]}
              </span>
              <span className={`font-semibold text-balance ${v.wide ? "text-xs" : "text-[10px]"}`} style={{ color: statusColor(s.modes[m]) }} data-testid={`home-status-${m}`}>
                {v.status(m)}
              </span>
            </button>
          );
        })}
      </div>
  );
  const panel = (
      <div className={`rounded-sm border border-white/10 bg-white/[0.03] ${v.wide ? "p-4" : "px-3 py-2"}`} data-testid="home-chosen-mode">
        <p className={`leading-snug text-white/75 ${v.wide ? "text-sm" : "text-xs"}`}>{v.hint(mode)}</p>
        <SlotRow day={day} locale={locale} dict={v.dict} pixel={v.wide ? 2 : 1} gap={v.wide ? 4 : 3} reduced={reduced} className="mt-2" />
        <PlayButton
          mode={mode}
          className={`mt-2.5 w-full rounded-sm py-2 font-semibold ${v.wide ? "text-base" : "text-sm"} ${day.status === "done" ? "border border-white/30 text-white/90 hover:bg-white/10" : hard ? "bg-[#b91c1c] text-white hover:brightness-110" : "bg-[#e0b04a] text-[#14101f] hover:brightness-110"}`}
        >
          {format(v.copy.ctaMode, { cta: v.cta(mode), mode: v.dict.common[mode] })} →
        </PlayButton>
      </div>
  );
  return row ? (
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

export function CampTabsHome(props: HomeProps) {
  const { s, locale, reduced, look } = props;
  const v = useHomeView(props);
  const [mode, setMode] = useState<GameMode>(() => firstOpenMode(s.modes));
  const day = s.modes[mode];
  const hard = mode === "hardcore";
  const p = v.wide ? fitPixel(CAMP.width, CAMP.height, v.width - 96 - 352 - 32, v.height - 200, 2, 7) : fitPixel(CAMP.width, CAMP.height, v.width - 24, v.height - 340, 2, 4);

  const scene = (
    <CampScene pixel={p} hardcore={hard} flag={flagOf(day)} reduced={reduced} look={look} label={hard ? v.copy.campLabelRed : v.copy.campLabel}>
      <p className={`absolute top-1.5 left-1.5 rounded-sm bg-black/55 px-1.5 py-0.5 text-white/85 ${v.wide ? "text-sm" : "text-[11px]"}`}>
        <span data-testid="home-puzzle-number">{format(v.dict.home.puzzleNumber, { number: s.puzzleNumber })}</span>
        <span className="text-white/40"> · </span>
        <CountdownText template={v.dict.home.nextPuzzle} />
      </p>
      <ChangeLook look={look} copy={v.copy} className="absolute -translate-x-1/2" style={{ left: (CAMP_HERO_X + 6.5) * p, top: (GROUND - 22) * p - 30 }} />
    </CampScene>
  );

  const picker = <ModePicker props={props} mode={mode} onMode={setMode} />;

  return (
    <div className="flex min-h-full flex-col bg-[#0e0a1c] px-3 pt-2 pb-3 text-white" data-testid="home-camp-tabs">
      <div className={`mx-auto flex w-full items-center justify-between gap-2 ${v.wide ? "max-w-6xl" : ""}`}>
        <h1 className={`font-pixel-art ${v.wide ? "text-2xl" : "text-sm"}`} style={{ color: GOLD }}>
          Loot Drop
        </h1>
        <div className="flex items-center gap-1">
          <StatsButton label={v.dict.home.stats} iconOnly={!v.wide} className="rounded-sm px-2 text-xs text-white/80 hover:bg-white/10 hover:text-white" />
          <LangSwitch locale={locale} label={v.dict.common.language} />
        </div>
      </div>

      {v.wide ? (
        <div className="mx-auto my-auto grid w-full max-w-6xl grid-cols-[auto_22rem] items-center gap-8">
          <div {...animated("", "fade", 0, reduced)}>{scene}</div>
          <div {...animated("", "rise", 200, reduced)}>
            <p className="mb-3 text-sm text-white/60">{v.dict.home.tagline}</p>
            {picker}
          </div>
        </div>
      ) : (
        <>
          <div {...animated("mx-auto mt-2", "fade", 0, reduced)}>{scene}</div>
          <div {...animated("mt-2", "rise", 200, reduced)}>{picker}</div>
        </>
      )}

      <HomeFooter dict={v.dict} className={`${v.wide ? "" : "mt-auto "}pt-4 text-white/50`} />
    </div>
  );
}
