"use client";

import { useId } from "react";

import { AdventurerSprite } from "@/components/scene/adventurer";
import { BOSS_DESIGNS, bossSize } from "@/components/scene/bosses";
import { DOOR_SIZE, DoorSprite } from "@/components/scene/door";
import { DOOR } from "@/components/scene/room-layout";
import { FLOOR_Y, RoomBackgroundSprite, SCENE } from "@/components/scene/room-background";
import { Sprite, svgId } from "@/components/scene/sprite";
import { GAME_MODES, type GameMode } from "@/config/game";
import { format } from "@/i18n/format";

import { anim, animated, BLOOD, ChangeLook, CountdownText, fitPixel, GOLD, HomeFooter, LangSwitch, PlayButton, SlotRow, StatsButton, statusColor, stoneClass, useHomeView, type HomeProps } from "./shared";

/**
 * E · Gatehouse (recommended): the first room of today's dungeon as a hero, drawn with the game's own room. The
 * adventurer stands inside (step 28's "change" under their feet) and today's boss waits as a shadow in the lit
 * doorway, its eyes showing. Below, one card per mode on the result screen's stone: the name, the one-line rules,
 * the seven slots (the share row, filling as the run goes) and the state, with the button on the right.
 */

/** The hero is the room's lower 56 rows (the wall's top is plain bricks). */
const TOP = 14;
const HH = SCENE.height - TOP;
const HERO_X = 30;
const DOORWAY = { x: DOOR.x + 2, y: DOOR.y + 2, width: DOOR_SIZE.width - 4, height: DOOR_SIZE.height - 2 };

/** Today's boss as a shadow in the doorway: every pixel dark but the eyes. */
function BossShadow({ design, clipId }: { design: HomeProps["s"]["boss"]; clipId: string }) {
  const d = BOSS_DESIGNS[design];
  const { width } = bossSize(design);
  const palette = Object.fromEntries(Object.keys(d.palette).map((k) => [k, k === "e" ? "#ff3b3b" : k === "E" ? "#ffd0d0" : "#0b0812"]));
  return (
    <g clipPath={`url(#${clipId})`}>
      <Sprite rows={d.rows} palette={palette} x={Math.round(DOORWAY.x + DOORWAY.width / 2 - width / 2)} y={DOORWAY.y + 7} />
    </g>
  );
}

function Hero({ props, pixel }: { props: HomeProps; pixel: number }) {
  const { s, reduced, look } = props;
  const v = useHomeView(props);
  const uid = svgId(useId(), "gate");
  return (
    <div className="relative mx-auto" style={{ width: SCENE.width * pixel, height: HH * pixel }}>
      <svg viewBox={`0 ${TOP} ${SCENE.width} ${HH}`} width={SCENE.width * pixel} height={HH * pixel} shapeRendering="crispEdges" role="img" aria-label={`${v.copy.todaysBoss}: ${v.bossName}`}>
        <defs>
          <clipPath id={`${uid}-door`}>
            <rect x={DOORWAY.x} y={DOORWAY.y} width={DOORWAY.width} height={DOORWAY.height} />
          </clipPath>
        </defs>
        <RoomBackgroundSprite animated={!reduced} ambient="#e0b04a" ambientId={`${uid}-ambient`} />
        <DoorSprite open x={DOOR.x} y={DOOR.y} />
        <BossShadow design={s.boss} clipId={`${uid}-door`} />
        <AdventurerSprite pose="idle" x={HERO_X} y={FLOOR_Y - 21} animated={!reduced} look={look} />
      </svg>
      <span
        className="absolute rounded-sm bg-black/70 px-1.5 py-0.5 text-[10px] leading-tight whitespace-nowrap text-white/90"
        style={{ right: (SCENE.width - DOOR.x + 2) * pixel, top: (DOOR.y - TOP + 1) * pixel }}
        data-testid="home-boss"
      >
        <span className="text-white/60">{v.copy.todaysBoss}:</span> <b style={{ color: "#fca5a5" }}>{v.bossName}</b>
      </span>
      <ChangeLook look={look} copy={v.copy} className="absolute -translate-x-1/2" style={{ left: (HERO_X + 6.5) * pixel, top: (FLOOR_Y - TOP + 2) * pixel }} />
    </div>
  );
}

function ModeCard({ mode, props, at }: { mode: GameMode; props: HomeProps; at: number }) {
  const { s, locale, reduced } = props;
  const v = useHomeView(props);
  const day = s.modes[mode];
  const hard = mode === "hardcore";
  const edge = day.status === "done" ? (day.won ? GOLD : BLOOD) : day.status === "playing" ? "#ffffff" : hard ? "#7f1d1d" : "#6b4a2b";
  const button =
    day.status === "done" ? "border border-white/30 text-white/90 hover:bg-white/10" : hard ? "bg-[#b91c1c] text-white hover:brightness-110" : "bg-[#e0b04a] text-[#14101f] hover:brightness-110";
  return (
    <div {...animated(`rounded-sm border-2 ${stoneClass} ${v.wide ? "p-4" : "px-3 py-2.5"}`, "rise", at, reduced)} style={{ ...anim("rise", at, reduced).style, borderColor: edge }} data-testid={`home-mode-${mode}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className={`font-pixel-art ${v.wide ? "text-base" : "text-[13px]"}`} style={{ color: hard ? "#fca5a5" : "#fde68a" }}>
            {v.dict.common[mode]}
          </h2>
          <p className={`mt-1 leading-snug text-white/70 ${v.wide ? "text-sm" : "text-xs"}`}>{v.hint(mode)}</p>
        </div>
        <PlayButton mode={mode} className={`shrink-0 rounded-sm px-3 py-1.5 font-semibold ${v.wide ? "text-sm" : "text-xs"} ${button}`}>
          {v.cta(mode)}
        </PlayButton>
      </div>
      <div className={`flex flex-wrap items-center justify-between gap-x-3 gap-y-1 ${v.wide ? "mt-3" : "mt-2"}`}>
        <SlotRow day={day} locale={locale} dict={v.dict} pixel={v.wide ? 2 : 1} gap={v.wide ? 4 : 3} reduced={reduced} />
        <span className={`font-semibold text-balance tabular-nums ${v.wide ? "text-sm" : "text-xs"}`} style={{ color: statusColor(day) }} data-testid={`home-status-${mode}`}>
          {v.status(mode)}
        </span>
      </div>
    </div>
  );
}

export function GatehouseHome(props: HomeProps) {
  const { s, locale, reduced } = props;
  const v = useHomeView(props);
  const p = v.wide ? fitPixel(SCENE.width, HH, Math.min((v.width - 96) / 2, 560), v.height - 220, 2, 6) : fitPixel(SCENE.width, HH, v.width - 24, v.height - 350, 2, 4);
  const day = (
    <p className={`text-center text-white/75 ${v.wide ? "text-sm" : "text-xs"}`}>
      <span data-testid="home-puzzle-number">{format(v.dict.home.puzzleNumber, { number: s.puzzleNumber })}</span>
      <span className="text-white/40"> · </span>
      <CountdownText template={v.dict.home.nextPuzzle} />
    </p>
  );
  const cards = GAME_MODES.map((m, i) => <ModeCard key={m} mode={m} props={props} at={260 + i * 90} />);

  return (
    <div className="flex min-h-full flex-col bg-[#14101f] px-3 pt-2 pb-3 text-white" data-testid="home-gatehouse">
      <div className={`mx-auto flex w-full items-center justify-between gap-2 ${v.wide ? "max-w-5xl" : ""}`}>
        <h1 className={`font-pixel-art ${v.wide ? "text-2xl" : "text-sm"}`} style={{ color: GOLD }}>
          Loot Drop
        </h1>
        <div className="flex items-center gap-1">
          <StatsButton label={v.dict.home.stats} iconOnly={!v.wide} className="rounded-sm px-2 text-xs text-white/80 hover:bg-white/10 hover:text-white" />
          <LangSwitch locale={locale} label={v.dict.common.language} />
        </div>
      </div>

      {/* Desktop: the home sits in the middle of the screen; phones keep it at the top. */}
      <div className={v.wide ? "my-auto" : "contents"}>
      {v.wide ? (
        <div className="mx-auto mt-6 grid w-full max-w-5xl grid-cols-2 items-start gap-8">
          <div className="space-y-3">
            <div {...anim("fade", 0, reduced)}>
              <Hero props={props} pixel={p} />
            </div>
            <p className="text-center text-sm text-white/60">{v.dict.home.tagline}</p>
          </div>
          <div className="space-y-3">
            <div {...anim("drop", 80, reduced)}>{day}</div>
            {cards}
          </div>
        </div>
      ) : (
        <>
          <div {...animated("mt-2", "fade", 0, reduced)}>
            <Hero props={props} pixel={p} />
          </div>
          <div {...animated("mt-2", "drop", 80, reduced)}>{day}</div>
          <div className="mt-2 space-y-2">{cards}</div>
        </>
      )}

      </div>

      <HomeFooter dict={v.dict} className={`${v.wide ? "" : "mt-auto "}pt-4 text-white/50`} />
    </div>
  );
}
