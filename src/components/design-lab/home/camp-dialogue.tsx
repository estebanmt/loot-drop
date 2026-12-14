"use client";

import { useRef, useState, type KeyboardEvent } from "react";

import { CAMP, CAMP_HERO_X, CampScene, GROUND } from "@/components/scene/camp";
import { GAME_MODES, type GameMode } from "@/config/game";
import { format } from "@/i18n/format";
import { firstOpenMode, flagOf } from "@/lib/plays/mode-day";

import { animated, ChangeLook, CountdownText, fitPixel, GOLD, HomeFooter, LangSwitch, StatsIcon, statusColor, styles, useHomeActions, useHomeView, type HomeProps } from "./shared";

/**
 * G · Camp by the castle, the interface in the world (from docs/screenshots/reference_main_menu.png): the same camp
 * as F, with the title in the sky, the puzzle number and the countdown on a signpost by the road, the stats in the
 * journal by the bedroll, and the modes as the adventurer's question in an RPG dialogue box ("Which way today?").
 * Pointing at Hardcore (hover, focus or the arrow keys) lights the castle red; choosing a line enters it.
 */

/** The signpost's plank, in scene pixels, right of the road. */
const SIGN = { x: 80, y: 46, width: 31, height: 11, post: 95 };

/**
 * G's camp with the interface in it: the title in the sky, the language among the stars, the puzzle number and the
 * countdown on the signpost, the stats by the bedroll and "change" over the adventurer. `mode` is the chosen (or
 * pointed-at) mode: Hardcore lights the castle red, and the flag shows how that mode went today. Shared with H.
 */
export function WorldScene({ props, pixel: p, mode }: { props: HomeProps; pixel: number; mode: GameMode }) {
  const { s, locale, reduced, look } = props;
  const v = useHomeView(props);
  const { stats } = useHomeActions();
  const hard = mode === "hardcore";
  return (
    <CampScene pixel={p} hardcore={hard} flag={flagOf(s.modes[mode])} reduced={reduced} look={look} book label={hard ? v.copy.campLabelRed : v.copy.campLabel}>
      {/* The sky: the title on the left, the language on the right. */}
      <h1 className={`font-pixel-art ${styles.logo} absolute top-2 left-2 ${v.wide ? "text-3xl" : "text-lg"}`} style={{ color: GOLD }}>
        Loot Drop
      </h1>
      <div className="absolute top-1.5 right-1.5 rounded-sm bg-black/40">
        <LangSwitch locale={locale} label={v.dict.common.language} />
      </div>

      {/* The signpost by the road: the puzzle number and the countdown. */}
      <div
        className="absolute flex flex-col items-center justify-center rounded-[2px] border-2 border-[#2a1a0e] bg-[#6b4a2b] text-center leading-tight text-[#fff1d6] shadow-[inset_0_-2px_0_#47301a]"
        style={{ left: SIGN.x * p, top: SIGN.y * p, width: SIGN.width * p, height: SIGN.height * p }}
        role="group"
        aria-label={`${format(v.dict.home.puzzleNumber, { number: s.puzzleNumber })}`}
      >
        <span className={`font-semibold ${v.wide ? "text-sm" : "text-[10px]"}`} data-testid="home-puzzle-number">
          {format(v.dict.home.puzzleNumber, { number: s.puzzleNumber })}
        </span>
        <span className={`tabular-nums ${v.wide ? "text-sm" : "text-[10px]"}`}>
          <span className="sr-only">{v.dict.home.nextPuzzle.split("{time}")[0]}</span>
          <span aria-hidden>⏳ </span>
          <CountdownText template="{time}" />
        </span>
      </div>
      <div aria-hidden className="absolute bg-[#47301a]" style={{ left: SIGN.post * p, top: (SIGN.y + SIGN.height) * p, width: p, height: (GROUND + 2 - SIGN.y - SIGN.height) * p }} />

      {/* The journal by the bedroll: the stats. */}
      <button
        type="button"
        onClick={stats}
        className={`absolute inline-flex items-center gap-1 rounded-sm border border-[#e9d6a8]/40 bg-black/55 px-1.5 text-[#e9d6a8] hover:border-[#e9d6a8] ${v.wide ? "min-h-8 text-sm" : "min-h-7 text-[11px]"}`}
        style={{ left: p, top: (GROUND - 16) * p }}
        data-testid="home-stats"
      >
        <StatsIcon size={12} /> {v.dict.home.stats}
      </button>

      <ChangeLook look={look} copy={v.copy} className="absolute -translate-x-1/2" style={{ left: (CAMP_HERO_X + 6.5) * p, top: (GROUND - 22) * p - 30 }} />
    </CampScene>
  );
}

export function CampDialogueHome(props: HomeProps) {
  const { s, reduced, look } = props;
  const v = useHomeView(props);
  const { play } = useHomeActions();
  const [active, setActive] = useState<GameMode>(() => firstOpenMode(s.modes));
  const items = useRef<Partial<Record<GameMode, HTMLButtonElement | null>>>({});
  const p = v.wide ? fitPixel(CAMP.width, CAMP.height, v.width - 96, v.height - 300, 2, 7) : fitPixel(CAMP.width, CAMP.height, v.width - 24, v.height - 330, 2, 4);

  const onKey = (e: KeyboardEvent) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const next = active === "normal" ? "hardcore" : "normal";
    setActive(next);
    items.current[next]?.focus();
  };

  return (
    <div className="flex min-h-full flex-col bg-[#0e0a1c] px-3 pt-2 pb-3 text-white" data-testid="home-camp-dialogue">
      <div className={v.wide ? "my-auto" : "contents"}>
        <div {...animated("mx-auto", "fade", 0, reduced)}>
          <WorldScene props={props} pixel={p} mode={active} />
        </div>

        {/* The adventurer asks; each line is a mode. */}
        <section
          {...animated(`relative mx-auto rounded-sm border-2 border-[#e9d6a8]/80 bg-[#14101f]/95 shadow-[inset_0_0_0_2px_#14101f,inset_0_0_0_3px_rgba(233,214,168,0.35)] ${v.wide ? "mt-3 p-4" : "mt-2 p-2.5"}`, "rise", 220, reduced)}
          style={{ ...animated("", "rise", 220, reduced).style, maxWidth: CAMP.width * p }}
          aria-label={v.copy.whichWay}
        >
          <p className={v.wide ? "text-base" : "text-sm"}>
            <span className={`font-pixel-art mr-1.5 ${v.wide ? "text-xs" : "text-[10px]"}`} style={{ color: GOLD }}>
              {look.name}:
            </span>
            {v.copy.whichWay}
          </p>
          <ul className="mt-1.5 space-y-0.5" onKeyDown={onKey}>
            {GAME_MODES.map((m) => {
              const on = m === active;
              return (
                <li key={m} data-testid={`home-mode-${m}`}>
                  <button
                    ref={(el) => void (items.current[m] = el)}
                    type="button"
                    onClick={() => play(m)}
                    onMouseEnter={() => setActive(m)}
                    onFocus={() => setActive(m)}
                    className={`flex w-full items-start gap-1.5 rounded-sm px-1 py-1 text-left outline-none ${on ? "bg-white/[0.06]" : ""}`}
                    data-testid={`home-play-${m}`}
                  >
                    <span aria-hidden className={`font-pixel-art w-3.5 shrink-0 pt-0.5 text-[11px] ${on && !reduced ? styles.blink : ""}`} style={{ color: m === "hardcore" ? "#f87171" : GOLD, visibility: on ? "visible" : "hidden" }}>
                      ▶
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className={`font-pixel-art ${v.wide ? "text-base" : "text-[13px]"}`} style={{ color: m === "hardcore" ? "#fca5a5" : "#fde68a" }}>
                          {v.dict.common[m]}
                        </span>
                        <span className={`whitespace-nowrap text-white/60 ${v.wide ? "text-sm" : "text-[11px]"}`}>{v.cta(m)} →</span>
                      </span>
                      <span className={`mt-0.5 block leading-snug text-white/65 ${v.wide ? "text-sm" : "text-[11px]"}`}>{v.hint(m)}</span>
                      <span className={`block font-semibold text-balance ${v.wide ? "text-sm" : "text-[11px]"}`} style={{ color: statusColor(s.modes[m]) }} data-testid={`home-status-${m}`}>
                        {v.status(m)}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <HomeFooter dict={v.dict} className={`${v.wide ? "" : "mt-auto "}pt-4 text-white/50`} />
    </div>
  );
}
