"use client";

import type { CSSProperties } from "react";

import { outcomeText } from "@/components/game/result-parts";
import { BossPortrait } from "@/components/scene/boss";
import { GAME_MODES, type GameMode } from "@/config/game";
import { format } from "@/i18n/format";
import { bossRequirement } from "@/lib/scoring/boss";

import { anim, animated, CountdownText, GOLD, HomeFooter, LangSwitch, PlayButton, SlotRow, StatsButton, styles, useHomeView, type HomeProps } from "./shared";

/**
 * B · Quest board: a tavern's notice board with the day's two quests pinned to it, one per mode, and a "wanted"
 * poster of today's boss between them. A quest's rules are its fine print; its loot row fills as the run goes; a
 * finished quest gets a rubber stamp ("Cumplida" in gold ink, "Fallida" in red) over the notice.
 */

const INK = "#2a1a0e";
const WIN_INK = "#8a6212";
const LOSS_INK = "#b91c1c";

function Pin({ color }: { color: string }) {
  return <span aria-hidden className="absolute -top-1.5 left-1/2 size-3 -translate-x-1/2 rounded-full border border-black/50" style={{ background: color, boxShadow: "inset -1px -1px 0 rgba(0,0,0,0.35)" }} />;
}

function Quest({ mode, props, tilt, at }: { mode: GameMode; props: HomeProps; tilt: number; at: number }) {
  const { s, locale, reduced } = props;
  const v = useHomeView(props);
  const day = s.modes[mode];
  const a = anim("rise", at, reduced);
  const sway = !reduced && day.status !== "done";
  return (
    <div {...a} data-testid={`home-mode-${mode}`}>
      <div
        className={`relative rounded-[2px] px-3 pt-3 pb-2.5 ${styles.paper} ${sway ? styles.sway : ""}`}
        style={{ "--tilt": `${tilt}deg`, rotate: sway ? undefined : `${tilt}deg` } as CSSProperties}
      >
        <Pin color={mode === "hardcore" ? "#b91c1c" : "#2563eb"} />
        <h2 className={`font-pixel-art ${v.wide ? "text-base" : "text-xs"}`}>{v.dict.common[mode]}</h2>
        <p className={`mt-1 leading-snug ${v.wide ? "text-sm" : "text-xs"}`} style={{ color: INK }}>
          {v.hint(mode)}{"\u00a0·"} <span className="whitespace-nowrap text-[#5b4a35]">{format(v.copy.needs, { gs: bossRequirement(mode, props.s.date) })}</span>
        </p>
        <div className="mt-1.5 flex items-center gap-2">
          <span className="text-[10px] font-semibold tracking-wide text-[#5b4a35]">{v.copy.reward}</span>
          <SlotRow day={day} locale={locale} dict={v.dict} pixel={v.wide ? 2 : 1} gap={v.wide ? 4 : 3} reduced={reduced} />
        </div>
        <div className="mt-2 flex items-center justify-between gap-2">
          {day.status === "playing" ? (
            <span className="text-xs font-semibold" data-testid={`home-status-${mode}`}>
              {v.status(mode)}
            </span>
          ) : day.status === "fresh" ? (
            <span className="text-xs text-[#5b4a35]" data-testid={`home-status-${mode}`}>
              {v.copy.fresh}
            </span>
          ) : (
            <span className="text-xs font-semibold text-balance tabular-nums" style={{ color: day.won ? WIN_INK : LOSS_INK }} data-testid={`home-status-${mode}`}>
              {format(v.copy.done, { gs: day.gs, outcome: outcomeText(day.won, v.dict) })}
            </span>
          )}
          <PlayButton
            mode={mode}
            className={`shrink-0 rounded-sm px-2.5 py-1 text-xs font-semibold ${day.status === "done" ? "border border-[#2a1a0e]/40 text-[#2a1a0e]" : "bg-[#2a1a0e] text-[#e9d6a8]"} hover:brightness-125`}
          >
            {day.status === "fresh" ? v.copy.accept : v.cta(mode)} →
          </PlayButton>
        </div>
        {day.status === "done" && (
          <div
            aria-hidden
            className={`pointer-events-none absolute top-2 right-2 rounded-sm border-2 px-1.5 py-0.5 text-center ${reduced ? styles.stamped : styles.stamp}`}
            style={{ borderColor: day.won ? WIN_INK : LOSS_INK, color: day.won ? WIN_INK : LOSS_INK, "--at": `${at + 350}ms`, opacity: 0.9 } as CSSProperties}
          >
            <span className="font-pixel-art block text-[10px]">{day.won ? v.copy.completed : v.copy.failed}</span>
          </div>
        )}
      </div>
    </div>
  );
}

function Wanted({ props, big }: { props: HomeProps; big: boolean }) {
  const { s, reduced } = props;
  const v = useHomeView(props);
  return (
    <div {...anim("rise", 120, reduced)}>
      <div className={`relative rounded-[2px] ${styles.paper} ${big ? "flex flex-col items-center px-3 pt-3 pb-3 text-center" : "flex items-center gap-3 px-3 py-2"}`}>
        <Pin color="#57534e" />
        <div className={`flex shrink-0 items-end justify-center rounded-[2px] bg-[#2a1a0e] ${big ? "h-36 w-full" : "h-10 w-14"}`}>
          <BossPortrait design={s.boss} pixel={big ? 4 : 1} label={v.bossName} className={big ? "mb-2" : "mb-1"} />
        </div>
        <div className={big ? "mt-2" : "min-w-0"}>
          <p className={`font-pixel-art ${big ? "text-base" : "text-[10px]"}`} style={{ color: LOSS_INK }}>
            {v.copy.wanted}
          </p>
          <p className={`font-semibold ${big ? "mt-1 text-base" : "text-xs"}`}>{v.bossName}</p>
          {big && <p className="mt-1 text-xs text-[#5b4a35]">{format(v.copy.bossNeeds, { normal: bossRequirement("normal", props.s.date), hardcore: bossRequirement("hardcore", props.s.date) })}</p>}
        </div>
      </div>
    </div>
  );
}

export function BoardHome(props: HomeProps) {
  const { s, locale, reduced } = props;
  const v = useHomeView(props);
  return (
    <div className="flex min-h-full flex-col bg-[#170f09] px-3 pt-2 pb-3 text-[#e9d6a8]" data-testid="home-board">
      <div className="flex items-center justify-between">
        <StatsButton label={v.dict.home.stats} className="rounded-sm px-1.5 text-xs text-[#e9d6a8]/80 hover:text-[#e9d6a8]" />
        <LangSwitch locale={locale} label={v.dict.common.language} />
      </div>
      {/* Desktop: the home sits in the middle of the screen; phones keep it at the top. */}
      <div className={v.wide ? "my-auto" : "contents"}>
      <header {...animated("mt-1 text-center", "drop", 0, reduced)}>
        <h1 className={`font-pixel-art ${v.wide ? "text-3xl" : "text-xl"}`} style={{ color: GOLD }}>
          Loot Drop
        </h1>
        <p className={`mt-1.5 ${v.wide ? "text-sm" : "text-xs"} text-[#e9d6a8]/75`}>
          <span data-testid="home-puzzle-number">{format(v.dict.home.puzzleNumber, { number: s.puzzleNumber })}</span>
          <span className="opacity-50"> · </span>
          <CountdownText template={v.copy.newQuests} />
        </p>
      </header>

      <section className={`mx-auto mt-3 w-full rounded-sm ${styles.wood} ${v.wide ? "max-w-5xl p-8" : "p-3"}`} aria-label={v.copy.board}>
        <h2 className={`font-pixel-art mb-3 text-center text-[#e9d6a8]/80 ${v.wide ? "text-sm" : "text-[10px]"}`}>{v.copy.board}</h2>
        {v.wide ? (
          <div className="grid grid-cols-[1fr_15rem_1fr] items-start gap-8">
            <Quest mode="normal" props={props} tilt={-1.5} at={220} />
            <Wanted props={props} big />
            <Quest mode="hardcore" props={props} tilt={1.2} at={320} />
          </div>
        ) : (
          <div className="space-y-3">
            <Wanted props={props} big={false} />
            {GAME_MODES.map((m, i) => (
              <Quest key={m} mode={m} props={props} tilt={i ? 0.8 : -0.8} at={220 + i * 100} />
            ))}
          </div>
        )}
      </section>

      </div>

      <HomeFooter dict={v.dict} className={`${v.wide ? "" : "mt-auto "}pt-4 text-[#e9d6a8]/50`} />
    </div>
  );
}
