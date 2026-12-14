"use client";

import { useId } from "react";

import { AdventurerSprite } from "@/components/scene/adventurer";
import { ROOM_COLORS as R } from "@/components/scene/colors";
import { DOOR_ROWS, DOOR_SIZE } from "@/components/scene/door";
import { TorchSprite } from "@/components/scene/room-background";
import { Sprite, svgId, type Palette } from "@/components/scene/sprite";
import { GAME_MODES, type GameMode } from "@/config/game";
import { format } from "@/i18n/format";

import type { ModeDay } from "./samples";
import { anim, animated, ChangeLook, CountdownText, fitPixel, GOLD, HomeFooter, LangSwitch, PlayButton, StatsButton, statusColor, styles, useHomeActions, useHomeView, type HomeProps } from "./shared";

/**
 * A · Dungeon entrance: the day's dungeon has two doors, Normal's (wood, warm light) and Hardcore's (iron, red
 * light, a skull over it). An open door is a mode still to play; a finished mode's door is shut with a seal, gold
 * for a win, red for a loss. The adventurer waits between the doors (where step 28's "change" goes); a plaque
 * under each door says what the mode is and how it went today.
 */

const W = 112;
const H = 64;
const FLOOR = 54;
const DOOR_X: Record<GameMode, number> = { normal: 10, hardcore: 82 };
const DOOR_Y = FLOOR - DOOR_SIZE.height;
const HERO_X = 50;

const DOOR_PALETTE: Record<GameMode, Palette> = {
  normal: { f: R.doorFrame, w: R.wood, W: R.woodDark, g: R.gold, l: "#f6c453", L: "#fff1a8" },
  hardcore: { f: R.doorFrame, w: "#3f3f46", W: "#27272a", g: "#ef4444", l: "#991b1b", L: "#f87171" },
};

const SKULL = [".kkkkk.", "kwwwwwk", "kwkwkwk", "kwwwwwk", ".kwkwk.", "..kkk.."];
const SEAL = [".ooooo.", "oyyyyyo", "oyyYyyo", "oyYYYyo", "oyyYyyo", "oyyyyyo", ".ooooo."];
const CROSS = [".ooooo.", "orrrrro", "orYrYro", "orrYrro", "orYrYro", "orrrrro", ".ooooo."];

function Wall() {
  const bricks = [];
  for (let row = 1; row * 5 < FLOOR; row++) {
    for (let col = -1; col * 8 < W; col++) {
      const x = col * 8 + (row % 2 ? 4 : 0);
      const light = (row * 7 + col * 3) % 5 === 0;
      bricks.push(<rect key={`${row}-${col}`} x={x} y={row * 5 - 1} width={7} height={4} fill={light ? R.brickLight : R.brick} />);
    }
  }
  const stars = [[6, 1], [23, 2], [41, 0], [67, 1], [90, 2], [104, 0]];
  return (
    <g shapeRendering="crispEdges">
      <rect width={W} height={H} fill="#0b0814" />
      {stars.map(([x, y]) => (
        <rect key={`${x}`} x={x} y={y} width={1} height={1} fill="#ffffffaa" />
      ))}
      <rect y={3} width={W} height={FLOOR - 3} fill={R.night} />
      {bricks}
      <rect y={3} width={W} height={1} fill="#4a3d5e" />
      <rect y={FLOOR} width={W} height={H - FLOOR} fill="#2b2238" />
      {Array.from({ length: 14 }, (_, i) => (
        <rect key={i} x={i * 8 + (i % 2) * 2} y={FLOOR + 3 + (i % 3) * 2} width={5} height={1} fill="#3a2f4c" />
      ))}
      <rect y={FLOOR} width={W} height={1} fill="#4a3d5e" />
    </g>
  );
}

function Doorway({ mode, day, glow, glowId }: { mode: GameMode; day: ModeDay; glow: boolean; glowId: string }) {
  const x = DOOR_X[mode];
  const open = day.status !== "done";
  return (
    <g>
      {/* The arch: a lintel with a keystone. */}
      <rect x={x - 3} y={DOOR_Y - 4} width={DOOR_SIZE.width + 6} height={4} fill="#4a3d5e" shapeRendering="crispEdges" />
      <rect x={x - 3} y={DOOR_Y - 4} width={DOOR_SIZE.width + 6} height={1} fill="#6b5a84" shapeRendering="crispEdges" />
      <rect x={x + DOOR_SIZE.width / 2 - 2} y={DOOR_Y - 6} width={4} height={6} fill="#5b4c72" shapeRendering="crispEdges" />
      {mode === "hardcore" && <Sprite rows={SKULL} palette={{ k: "#14101f", w: "#e7e5e4" }} x={x + 6} y={DOOR_Y - 13} />}
      <Sprite rows={open ? DOOR_ROWS.open : DOOR_ROWS.closed} palette={DOOR_PALETTE[mode]} x={x} y={DOOR_Y} />
      {open && (
        <rect x={x + 2} y={DOOR_Y + 2} width={DOOR_SIZE.width - 4} height={DOOR_SIZE.height - 2} fill={`url(#${glowId}-${mode})`} className={glow ? styles.glow : undefined} opacity={glow ? undefined : 0.8} />
      )}
      {day.status === "done" && (
        <Sprite rows={day.won ? SEAL : CROSS} palette={day.won ? { o: "#7a5a12", y: GOLD, Y: "#fff1a8" } : { o: "#450a0a", r: "#b91c1c", Y: "#fecaca" }} x={x + 6} y={DOOR_Y + 8} />
      )}
      {/* The light spills onto the floor in front of an open door. */}
      {open && <rect x={x + 1} y={FLOOR} width={DOOR_SIZE.width - 2} height={3} fill={DOOR_PALETTE[mode].l} opacity={0.18} />}
    </g>
  );
}

export function EntranceHome(props: HomeProps) {
  const { s, locale, reduced, look } = props;
  const v = useHomeView(props);
  const { play } = useHomeActions();
  const uid = svgId(useId(), "entrance");
  const availW = v.wide ? Math.min(v.width - 96, 760) : v.width - 24;
  const availH = v.wide ? v.height - 300 : v.height - 330;
  const p = fitPixel(W, H, availW, availH, 2, 7);

  return (
    <div className="flex min-h-full flex-col bg-[#0b0814] px-3 pt-2 pb-3 text-white" data-testid="home-entrance">
      <div className="flex items-center justify-between">
        <StatsButton label={v.dict.home.stats} className="rounded-sm px-1.5 text-xs text-white/80 hover:text-white" />
        <LangSwitch locale={locale} label={v.dict.common.language} />
      </div>
      {/* Desktop: the home sits in the middle of the screen; phones keep it at the top. */}
      <div className={v.wide ? "my-auto" : "contents"}>
      <header {...animated("mt-1 text-center", "drop", 0, reduced)}>
        <h1 className={`font-pixel-art ${v.wide ? "text-3xl" : "text-xl"}`} style={{ color: GOLD }}>
          Loot Drop
        </h1>
        <p className={`mt-1.5 text-white/75 ${v.wide ? "text-sm" : "text-xs"}`}>
          <span data-testid="home-puzzle-number">{format(v.dict.home.puzzleNumber, { number: s.puzzleNumber })}</span>
          <span className="text-white/40"> · </span>
          <CountdownText template={v.dict.home.nextPuzzle} />
        </p>
      </header>

      <div {...animated("mx-auto mt-2", "fade", 120, reduced)}>
        <div className="relative mx-auto" style={{ width: W * p, height: H * p }}>
          <svg viewBox={`0 0 ${W} ${H}`} width={W * p} height={H * p} shapeRendering="crispEdges" role="img" aria-label={v.copy.chooseDoor}>
            <defs>
              {GAME_MODES.map((m) => (
                <linearGradient key={m} id={`${uid}-${m}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor={DOOR_PALETTE[m].L} stopOpacity="0.05" />
                  <stop offset="1" stopColor={DOOR_PALETTE[m].L} stopOpacity="0.55" />
                </linearGradient>
              ))}
            </defs>
            <Wall />
            <TorchSprite x={4} y={32} animated={!reduced} />
            <TorchSprite x={34} y={32} animated={!reduced} />
            <TorchSprite x={75} y={32} animated={!reduced} />
            <TorchSprite x={105} y={32} animated={!reduced} />
            {GAME_MODES.map((m) => (
              <Doorway key={m} mode={m} day={s.modes[m]} glow={!reduced} glowId={uid} />
            ))}
            <AdventurerSprite pose="idle" x={HERO_X} y={FLOOR - 21} animated={!reduced} look={look} />
          </svg>
          {/* The doors themselves are big tap targets; the plaques below carry the names for screen readers. */}
          {GAME_MODES.map((m) => (
            <button
              key={m}
              type="button"
              tabIndex={-1}
              aria-hidden
              onClick={() => play(m)}
              className="absolute cursor-pointer"
              style={{ left: (DOOR_X[m] - 2) * p, top: (DOOR_Y - 6) * p, width: (DOOR_SIZE.width + 4) * p, height: (DOOR_SIZE.height + 6) * p }}
            />
          ))}
          <ChangeLook look={look} copy={v.copy} className="absolute -translate-x-1/2" style={{ left: (HERO_X + 6.5) * p, top: (FLOOR + 1) * p }} />
        </div>

        <div className={`mx-auto mt-2 grid grid-cols-2 ${v.wide ? "gap-6" : "gap-2"}`} style={{ width: W * p }}>
          {GAME_MODES.map((m, i) => {
            const day = s.modes[m];
            const hard = m === "hardcore";
            return (
              <div key={m} {...anim("rise", 260 + i * 90, reduced)} data-testid={`home-mode-${m}`}>
                <PlayButton
                  mode={m}
                  className={`flex w-full flex-col gap-1 rounded-sm border-2 px-2 py-1.5 text-left ${hard ? "border-[#7f1d1d] bg-[#1c1018]" : "border-[#6b4a2b] bg-[#1d1610]"} hover:brightness-125`}
                >
                  <span className={`font-pixel-art ${v.wide ? "text-sm" : "text-[11px]"}`} style={{ color: hard ? "#fca5a5" : "#fde68a" }}>
                    {v.dict.common[m]}
                  </span>
                  <span className={`leading-snug text-white/70 ${v.wide ? "text-sm" : "text-[11px]"}`}>{v.hint(m)}</span>
                  <span className={`font-semibold text-balance ${v.wide ? "text-sm" : "text-[11px]"}`} style={{ color: statusColor(day) }} data-testid={`home-status-${m}`}>
                    {v.status(m)}
                  </span>
                  <span className={`mt-0.5 self-start rounded-sm px-2 py-0.5 text-xs font-semibold ${day.status === "done" ? "border border-white/30 text-white/85" : hard ? "bg-[#b91c1c] text-white" : "bg-[#e0b04a] text-[#14101f]"}`}>
                    {v.cta(m)} →
                  </span>
                </PlayButton>
              </div>
            );
          })}
        </div>
      </div>

      </div>

      <HomeFooter dict={v.dict} className={`${v.wide ? "" : "mt-auto "}pt-4 text-white/50`} />
    </div>
  );
}
