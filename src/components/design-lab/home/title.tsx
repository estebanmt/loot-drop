"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";

import { AdventurerSprite } from "@/components/scene/adventurer";
import { ChestSprite } from "@/components/scene/chest";
import { TorchSprite } from "@/components/scene/room-background";
import { GlowFilter, svgId } from "@/components/scene/sprite";
import { GAME_MODES } from "@/config/game";
import { format } from "@/i18n/format";

import { animated, CountdownText, fitPixel, GOLD, HomeFooter, LangSwitch, statusColor, styles, useHomeActions, useHomeView, type HomeProps } from "./shared";

/**
 * C · Title screen: an old console game's start screen. The logo, a small scene (the adventurer by a glowing chest)
 * and a menu: Normal, Hardcore, stats and language, picked with a blinking cursor (arrow keys, taps or Tab). Each
 * mode's entry says what it is and how it went today. The countdown sits where "PRESS START" would.
 */

const VW = 72;
const VH = 30;

function Vignette({ props, pixel }: { props: HomeProps; pixel: number }) {
  const glow = svgId(useId(), "title-chest");
  return (
    <svg viewBox={`0 0 ${VW} ${VH}`} width={VW * pixel} height={VH * pixel} shapeRendering="crispEdges" aria-hidden>
      <defs>
        <GlowFilter id={glow} color="#f6c453" strength={1.6} />
      </defs>
      <rect y={24} width={VW} height={6} fill="#211b30" />
      <rect y={24} width={VW} height={1} fill="#3a3150" />
      <TorchSprite x={4} y={12} animated={!props.reduced} />
      <TorchSprite x={65} y={12} animated={!props.reduced} />
      <rect x={5} y={16} width={1} height={8} fill="#6b4a2b" />
      <rect x={66} y={16} width={1} height={8} fill="#6b4a2b" />
      <AdventurerSprite pose="idle" x={20} y={3} animated={!props.reduced} look={props.look} />
      <ChestSprite state="open" x={40} y={14} glowId={glow} />
    </svg>
  );
}

export function TitleHome(props: HomeProps) {
  const { s, locale, reduced } = props;
  const v = useHomeView(props);
  const { play, stats } = useHomeActions();
  const [active, setActive] = useState(0);
  const items = useRef<(HTMLButtonElement | null)[]>([]);
  const p = fitPixel(VW, VH, v.wide ? 420 : v.width - 40, v.wide ? 150 : v.height < 600 ? 72 : 96, 2, 6);

  // Up and down move the cursor through the menu, as on a console.
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const next = (active + (e.key === "ArrowDown" ? 1 : -1) + 3) % 3;
    setActive(next);
    items.current[next]?.focus();
  };
  const cursor = (i: number) => (
    <span aria-hidden className={`font-pixel-art w-4 shrink-0 text-xs ${active === i && !reduced ? styles.blink : ""}`} style={{ color: GOLD, visibility: active === i ? "visible" : "hidden" }}>
      ▶
    </span>
  );

  return (
    <div className={`flex min-h-full flex-col items-center px-4 pt-4 pb-3 text-white ${styles.sky}`} data-testid="home-title">
      {/* Desktop: the home sits in the middle of the screen; phones keep it at the top. */}
      <div className={v.wide ? "my-auto flex w-full flex-col items-center" : "contents"}>
      <header {...animated("text-center", "drop", 0, reduced)}>
        <h1 className={`font-pixel-art ${styles.logo} ${v.wide ? "text-5xl" : v.width < 380 ? "text-[26px]" : "text-[28px]"}`} style={{ color: GOLD }}>
          LOOT DROP
        </h1>
        <p className={`mt-2 text-white/70 ${v.wide ? "text-sm" : "text-[11px]"}`}>{v.dict.home.tagline}</p>
      </header>

      <div {...animated("mt-2", "fade", 150, reduced)}>
        <Vignette props={props} pixel={p} />
      </div>

      <nav aria-label={v.copy.pressStart} onKeyDown={onKey} {...animated(`mt-2 w-full ${v.wide ? "max-w-md" : "max-w-xs"}`, "rise", 300, reduced)}>
        <p className="font-pixel-art mb-2 text-center text-[10px] text-white/60" data-testid="home-puzzle-number">
          {format(v.dict.home.puzzleNumber, { number: s.puzzleNumber })}
        </p>
        <ul className="space-y-1">
          {GAME_MODES.map((m, i) => (
            <li key={m} data-testid={`home-mode-${m}`}>
              <button
                ref={(el) => void (items.current[i] = el)}
                type="button"
                onClick={() => play(m)}
                onMouseEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                className="flex w-full items-start gap-1.5 rounded-sm px-1.5 py-1.5 text-left outline-none focus-visible:bg-white/10"
                data-testid={`home-play-${m}`}
              >
                {cursor(i)}
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className={`font-pixel-art ${v.wide ? "text-base" : "text-sm"}`}>{v.dict.common[m]}</span>
                    <span className="text-[11px] whitespace-nowrap text-white/50">{v.cta(m)}</span>
                  </span>
                  <span className={`mt-1 block leading-snug text-white/60 ${v.wide ? "text-sm" : "text-[11px]"}`}>{v.hint(m)}</span>
                  <span className={`mt-0.5 block font-semibold text-balance ${v.wide ? "text-sm" : "text-[11px]"}`} style={{ color: statusColor(s.modes[m]) }} data-testid={`home-status-${m}`}>
                    {v.status(m)}
                  </span>
                </span>
              </button>
            </li>
          ))}
          <li>
            <button
              ref={(el) => void (items.current[2] = el)}
              type="button"
              onClick={stats}
              onMouseEnter={() => setActive(2)}
              onFocus={() => setActive(2)}
              className="flex w-full items-center gap-1.5 rounded-sm px-1.5 py-1.5 text-left outline-none focus-visible:bg-white/10"
              data-testid="home-stats"
            >
              {cursor(2)}
              <span className={`font-pixel-art ${v.wide ? "text-sm" : "text-xs"}`}>{v.dict.home.stats}</span>
            </button>
          </li>
          <li className="flex items-center gap-1.5 px-1.5 py-1">
            <span className="w-4 shrink-0" aria-hidden />
            <span className={`font-pixel-art flex-1 ${v.wide ? "text-sm" : "text-xs"}`}>{v.copy.language}</span>
            <LangSwitch locale={locale} label={v.dict.common.language} />
          </li>
        </ul>
      </nav>

      <p {...animated(`font-pixel-art mt-3 text-center text-white/80 ${v.wide ? "text-xs" : "text-[9px]"}`, "fade", 450, reduced)}>
        <CountdownText template={v.dict.home.nextPuzzle} />
      </p>

      </div>

      <HomeFooter dict={v.dict} className={`${v.wide ? "" : "mt-auto "}pt-3 text-white/45`} />
    </div>
  );
}
