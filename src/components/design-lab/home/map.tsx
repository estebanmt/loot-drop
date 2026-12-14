"use client";

import type { ReactNode } from "react";

import { AdventurerSprite } from "@/components/scene/adventurer";
import { TIER_COLORS } from "@/components/scene/colors";
import { Sprite } from "@/components/scene/sprite";
import { GAME_MODES, type GameMode } from "@/config/game";
import { format } from "@/i18n/format";

import { slotStates, type ModeDay } from "./samples";
import { anim, animated, BLOOD, ChangeLook, CountdownText, fitPixel, GOLD, HomeFooter, LangSwitch, PlayButton, StatsButton, statusColor, styles, useHomeView, type HomeProps } from "./shared";

/**
 * D · Map with two paths: an overworld seen from above. From the camp at the bottom (the adventurer, and step 28's
 * "change"), one path climbs to Normal's cave and the other to Hardcore's tower, each with seven stepping stones,
 * one per room. The stones show the day so far: each resolved room in its item's tier colour (a cross for an empty
 * slot), the room being played glowing, a flag on the dungeon once it's finished (gold for a win, red for a loss).
 */

const W = 112;
const H = 76;
const CAMP = { x: 56, y: 60 };
/** The adventurer waits at the fork, between the two paths ("change" over their head, clear of the stones). */
const HERO = { x: 50, y: 24 };

/** Each path's seven stones (centres, in map pixels), from the camp up to its dungeon. */
const STONES: Record<GameMode, [number, number][]> = {
  normal: [[48, 57], [40, 53], [32, 50], [25, 46], [21, 40], [19, 34], [18, 28]],
  hardcore: [[64, 57], [72, 53], [80, 50], [87, 46], [91, 40], [93, 34], [96, 28]],
};
const GOAL: Record<GameMode, [number, number]> = { normal: [16, 20], hardcore: [98, 21] };
/** Where a finished dungeon's flag stands (the foot of its pole): on the cave's shoulder, on top of the tower. */
const FLAG: Record<GameMode, [number, number]> = { normal: [26, 11], hardcore: [99, 8] };

const CAVE = [
  "........oooooooo........",
  ".....oooRRRRRRRRooo.....",
  "...ooRRRrrrrrrrrRRRoo...",
  "..oRRrrrrrRRRrrrrrrRRo..",
  ".oRrrrrrrRkkkRrrrrrrrRo.",
  "oRrrrrrrRkkkkkRrrrrrrrRo",
  "oRrrrrrRkkkkkkkRrrrrrrRo",
  "oRrrrrrRkkkkkkkRrrrrrrRo",
  "oRrrrrrRkkkkkkkRrrrrrrRo",
  "ooooooooooooooooooooooooo",
];
const TOWER = [
  "..o.o.o.o..",
  "..ooooooo..",
  "..oSSSSSo..",
  "...oSSSo...",
  "...oSrSo...",
  "...oSSSo...",
  "...oSSSo...",
  "..oSSSSSo..",
  "..oSSrSSo..",
  "..oSSSSSo..",
  ".oSSSSSSSo.",
  ".oSSkkkSSo.",
  ".oSSkkkSSo.",
  "ooooooooooo",
];
const TENT = ["....o....", "...oTo...", "..oTtTo..", ".oTtktTo.", "oTttkttTo", "ooooooooo"];
const TREE = [".g.", "gGg", "gGg", ".w."];

/** Dots every 2 map pixels from one point to the next: the trail. */
function trail(points: [number, number][]) {
  const dots: [number, number][] = [];
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 2));
    for (let k = 1; k < n; k++) dots.push([Math.round(x0 + ((x1 - x0) * k) / n), Math.round(y0 + ((y1 - y0) * k) / n)]);
  }
  return dots;
}

function Path({ mode, day, reduced }: { mode: GameMode; day: ModeDay; reduced: boolean }) {
  const stones = STONES[mode];
  const states = slotStates(day);
  const dots = trail([[CAMP.x, CAMP.y - 2], ...stones, GOAL[mode]]);
  const edge = mode === "hardcore" ? "#7f1d1d" : "#6b4a2b";
  const flag = day.status === "done" ? (day.won ? GOLD : BLOOD) : null;
  const [fx, fy] = FLAG[mode];
  return (
    <g>
      {dots.map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill="#5c4a35" />
      ))}
      {stones.map(([x, y], i) => {
        const st = states[i];
        const tier = st.kind === "tier" ? st.tier : null;
        const fill = st.kind === "tier" ? (tier ? TIER_COLORS[tier].base : "#2a1416") : st.kind === "current" ? "#ffffff" : "#2b2238";
        const border = st.kind === "tier" ? (tier ? TIER_COLORS[tier].dark : "#7f1d1d") : st.kind === "current" ? "#ffffff" : edge;
        return (
          <g key={i}>
            <rect x={x - 2} y={y - 2} width={5} height={5} fill={border} />
            <rect x={x - 1} y={y - 1} width={3} height={3} fill={fill} className={st.kind === "current" && !reduced ? styles.glow : undefined} />
            {st.kind === "tier" && !tier && (
              <>
                <rect x={x - 1} y={y - 1} width={1} height={1} fill="#ef4444" />
                <rect x={x + 1} y={y + 1} width={1} height={1} fill="#ef4444" />
                <rect x={x + 1} y={y - 1} width={1} height={1} fill="#ef4444" />
                <rect x={x - 1} y={y + 1} width={1} height={1} fill="#ef4444" />
                <rect x={x} y={y} width={1} height={1} fill="#ef4444" />
              </>
            )}
            {/* A marker over the room being played. */}
            {st.kind === "current" && <Sprite rows={["yyyyy", ".yyy.", "..y.."]} palette={{ y: GOLD }} x={x - 2} y={y - 7} />}
          </g>
        );
      })}
      {flag && (
        <g>
          <rect x={fx} y={fy - 9} width={1} height={9} fill="#d6d3d1" />
          <rect x={fx + 1} y={fy - 9} width={5} height={3} fill={flag} />
          <rect x={fx + 1} y={fy - 6} width={3} height={1} fill={flag} />
        </g>
      )}
    </g>
  );
}

function MapArt({ props, pixel, children }: { props: HomeProps; pixel: number; children?: ReactNode }) {
  const { s, reduced, look } = props;
  const v = useHomeView(props);
  const tufts: [number, number][] = [[8, 40], [30, 62], [12, 66], [80, 66], [102, 54], [70, 38], [44, 30], [60, 22], [100, 44], [6, 54], [86, 60], [38, 70]];
  const trees: [number, number][] = [[4, 30], [8, 34], [104, 34], [100, 62], [30, 36], [80, 30], [8, 60], [36, 62]];
  return (
    <div className="relative" style={{ width: W * pixel, height: H * pixel }}>
      <svg viewBox={`0 0 ${W} ${H}`} width={W * pixel} height={H * pixel} shapeRendering="crispEdges" role="img" aria-label={v.copy.choosePath}>
        <rect width={W} height={H} fill="#18211a" />
        {tufts.map(([x, y]) => (
          <Sprite key={`${x}-${y}`} rows={["g.g", ".g."]} palette={{ g: "#2a3a25" }} x={x} y={y} />
        ))}
        {trees.map(([x, y]) => (
          <Sprite key={`${x}-${y}`} rows={TREE} palette={{ g: "#1f4d2a", G: "#2f6b3a", w: "#4a3424" }} x={x} y={y} />
        ))}
        <Sprite rows={CAVE} palette={{ o: "#14101f", R: "#6b6478", r: "#4b4558", k: "#07050b" }} x={4} y={10} />
        <Sprite rows={TOWER} palette={{ o: "#14101f", S: "#3f3a4a", r: "#ef4444", k: "#07050b" }} x={93} y={8} />
        {GAME_MODES.map((m) => (
          <Path key={m} mode={m} day={s.modes[m]} reduced={reduced} />
        ))}
        <Sprite rows={TENT} palette={{ o: "#14101f", T: "#8f2d3a", t: "#b23a48", k: "#07050b" }} x={CAMP.x + 4} y={CAMP.y + 4} />
        <g className={reduced ? undefined : "scene-flicker"}>
          <Sprite rows={[".f.", "fFf", "wyw"]} palette={{ f: "#ffb347", F: "#ff7b25", y: "#fff1a8", w: "#6b4a2b" }} x={CAMP.x - 2} y={CAMP.y + 7} />
        </g>
        <AdventurerSprite pose="idle" x={HERO.x} y={HERO.y} animated={!reduced} look={look} />
      </svg>
      {/* The dungeons' names in the top corners, clear of the trails and the flags. */}
      {GAME_MODES.map((m) => (
        <span
          key={m}
          aria-hidden
          className={`font-pixel-art absolute rounded-sm bg-black/70 px-1 py-0.5 text-[9px] whitespace-nowrap ${m === "hardcore" ? "text-[#fca5a5]" : "text-[#fde68a]"}`}
          style={m === "normal" ? { left: 2 * pixel, top: pixel } : { right: (W - 92) * pixel, top: pixel }}
        >
          {v.dict.common[m]}
        </span>
      ))}
      {children}
    </div>
  );
}

function PathCard({ mode, props, at }: { mode: GameMode; props: HomeProps; at: number }) {
  const { s, reduced } = props;
  const v = useHomeView(props);
  const day = s.modes[mode];
  const hard = mode === "hardcore";
  return (
    <div {...anim("rise", at, reduced)} data-testid={`home-mode-${mode}`}>
      <PlayButton mode={mode} className={`flex w-full flex-col gap-1 rounded-sm border-l-4 bg-white/[0.04] px-2.5 py-2 text-left hover:bg-white/[0.08] ${hard ? "border-[#b91c1c]" : "border-[#e0b04a]"}`}>
        <span className={`font-pixel-art ${v.wide ? "text-sm" : "text-[11px]"}`}>{v.dict.common[mode]}</span>
        <span className={`leading-snug text-white/65 ${v.wide ? "text-sm" : "text-[11px]"}`}>{v.hint(mode)}</span>
        <span className={`font-semibold text-balance ${v.wide ? "text-sm" : "text-[11px]"}`} style={{ color: statusColor(day) }} data-testid={`home-status-${mode}`}>
          {v.status(mode)}
        </span>
        <span className="text-xs font-semibold text-white/85">{v.cta(mode)} →</span>
      </PlayButton>
    </div>
  );
}

export function MapHome(props: HomeProps) {
  const { s, locale, reduced, look } = props;
  const v = useHomeView(props);
  const p = v.wide ? fitPixel(W, H, Math.min(v.width - 620, 620), v.height - 200, 2, 7) : fitPixel(W, H, v.width - 24, v.height - 300, 2, 5);
  const map = (
    <MapArt props={props} pixel={p}>
      <ChangeLook look={look} copy={v.copy} className="absolute -translate-x-1/2" style={{ left: (HERO.x + 6.5) * p, top: (HERO.y - 3) * p - 28 }} />
    </MapArt>
  );
  return (
    <div className="flex min-h-full flex-col bg-[#0e1410] px-3 pt-2 pb-3 text-white" data-testid="home-map">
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

      {v.wide ? (
        <div className="mx-auto mt-4 grid grid-cols-[16rem_auto_16rem] items-start gap-6">
          <div className="pt-6">
            <PathCard mode="normal" props={props} at={260} />
          </div>
          <div {...anim("fade", 120, reduced)}>{map}</div>
          <div className="pt-6">
            <PathCard mode="hardcore" props={props} at={340} />
          </div>
        </div>
      ) : (
        <div className="mx-auto mt-2" style={{ width: W * p }}>
          <div {...anim("fade", 120, reduced)}>{map}</div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {GAME_MODES.map((m, i) => (
              <PathCard key={m} mode={m} props={props} at={260 + i * 80} />
            ))}
          </div>
        </div>
      )}

      </div>

      <HomeFooter dict={v.dict} className={`${v.wide ? "" : "mt-auto "}pt-4 text-white/50`} />
    </div>
  );
}
