import { useId, type CSSProperties, type ReactNode } from "react";

import { GAME_CONFIG } from "@/config/game";
import type { CastleFlag } from "@/lib/plays/mode-day";

import { AdventurerSprite } from "./adventurer";
import type { Look } from "./looks";
import { Sprite, svgId } from "./sprite";

/**
 * The camp by the castle (the home, DECISIONS L7; also the home lab's F and G, from
 * docs/screenshots/reference_main_menu.png): the adventurer has camped near today's dungeon. A campfire on the left,
 * the adventurer, and a road from their feet up to a castle far back on the right, on the horizon. `hardcore` lights
 * the castle red: a red halo, red windows and a red sky over it (it fades in and out over
 * `GAME_CONFIG.home.castleFadeMs`, at once with reduced motion). The castle's flag says how the chosen mode went today.
 */

export const CAMP = { width: 112, height: 68 } as const;
/** Where the sky meets the hills, and the ground the adventurer stands on. */
export const HORIZON = 36;
export const GROUND = 63;
export const CAMP_HERO_X = 36;
/** The castle's gate: where the road starts. */
const GATE_X = 91;

export type { CastleFlag };

/**
 * The road, one row at a time: narrow at the castle's gate, wide at the adventurer's feet. "curve" (F, G) winds down
 * through the middle; "bend" (H) leaves the gate along the horizon and sweeps down to the adventurer, which keeps the
 * lower right free for H's signpost.
 */
export type RoadShape = "curve" | "bend";
function roadRows(shape: RoadShape) {
  const rows: { y: number; x: number; w: number }[] = [];
  const last = CAMP.height - 1;
  let prev = GATE_X;
  for (let y = HORIZON; y <= last; y++) {
    const t = (y - HORIZON) / (last - HORIZON);
    const cx = shape === "bend" ? 53 + (GATE_X - 53) * (1 - t) ** 7 : GATE_X - 36 * t ** 1.3 + 5 * Math.sin(t * Math.PI);
    const hw = 0.6 + 6.5 * t ** 1.5;
    if (shape === "bend") {
      // Where the road runs along the horizon, a row reaches back to the last one so the road stays joined.
      const x0 = Math.round(Math.min(cx, prev) - hw);
      const x1 = Math.round(Math.max(cx, prev) + hw);
      rows.push({ y, x: x0, w: Math.max(1, x1 - x0) });
      prev = cx;
      continue;
    }
    rows.push({ y, x: Math.round(cx - hw), w: Math.max(1, Math.round(hw * 2)) });
  }
  return rows;
}
const ROADS: Record<RoadShape, ReturnType<typeof roadRows>> = { curve: roadRows("curve"), bend: roadRows("bend") };
/** The road's rightmost scene pixel on row `y` (H places its signpost clear of it). */
export function roadRightEdge(y: number, shape: RoadShape) {
  const row = ROADS[shape].find((r) => r.y === y);
  return row ? row.x + row.w - 1 : -1;
}

/** Far hills along the horizon. */
const HILLS = Array.from({ length: CAMP.width }, (_, x) => Math.max(1, Math.round(3 + 2 * Math.sin(x / 9) + 1.4 * Math.sin(x / 4.3 + 1))));

/** Stars, clear of the corners where the homes put their title, chips and language switch. */
export const STARS: [number, number][] = [[66, 3], [74, 9], [83, 4], [97, 13], [106, 17], [52, 21], [11, 18], [30, 24], [88, 19], [40, 16], [22, 20], [70, 15], [58, 26], [4, 26]];
const SKY = ["#0e0a1c", "#151029", "#1d1636", "#282046"];
const PINE = ["..t..", ".ttt.", "ttttt", ".ttt.", "ttttt", "..w.."];
const FLAME = [".f...", ".ff.f", "fFff.", "fFyFf", ".FyF."];
const BOOK = ["bbbbbb", "bpppbb", "bpppbb", "bbbbbb"];

function Castle({ red, flag }: { red: boolean; flag: CastleFlag }) {
  const base = HORIZON;
  const stone = "#3b3654";
  const light = "#4c4668";
  const ink = "#14101f";
  const lit = red ? "#ff4040" : "#f6c453";
  const crenels = (x0: number, x1: number, y: number) => {
    const out = [];
    for (let x = x0; x <= x1; x += 2) out.push(<rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={stone} />);
    return out;
  };
  const flagColor = flag === "won" ? "#e0b04a" : flag === "lost" ? "#1c1917" : "#8f2d3a";
  return (
    <g shapeRendering="crispEdges">
      {/* Curtain wall, towers and keep, darker for distance. */}
      <rect x={83} y={base - 8} width={17} height={8} fill={stone} />
      {crenels(83, 99, base - 9)}
      <rect x={78} y={base - 13} width={5} height={13} fill={stone} />
      <rect x={78} y={base - 13} width={1} height={13} fill={light} />
      {crenels(78, 82, base - 14)}
      <rect x={100} y={base - 13} width={5} height={13} fill={stone} />
      <rect x={100} y={base - 13} width={1} height={13} fill={light} />
      {crenels(100, 104, base - 14)}
      <rect x={88} y={base - 12} width={7} height={12} fill={light} />
      {[7, 5, 3, 1].map((w, i) => (
        <rect key={w} x={91.5 - w / 2} y={base - 13 - i} width={w} height={1} fill="#5a2a3a" />
      ))}
      <rect x={90} y={base - 4} width={3} height={4} fill={ink} />
      <rect x={80} y={base - 10} width={1} height={2} fill={lit} />
      <rect x={102} y={base - 10} width={1} height={2} fill={lit} />
      <rect x={91} y={base - 9} width={1} height={2} fill={lit} />
      <rect x={86} y={base - 6} width={1} height={1} fill={lit} />
      <rect x={97} y={base - 6} width={1} height={1} fill={lit} />
      {/* The flag on the keep: the realm's banner, gold once the chosen mode is won, torn and black once it's lost. */}
      <rect x={91} y={base - 20} width={1} height={4} fill="#a8a29e" />
      <rect x={92} y={base - 20} width={flag === "lost" ? 2 : 3} height={1} fill={flagColor} />
      <rect x={92} y={base - 19} width={flag === "lost" ? 1 : 2} height={1} fill={flagColor} />
    </g>
  );
}

export interface CampSceneProps {
  pixel: number;
  hardcore: boolean;
  flag?: CastleFlag;
  reduced: boolean;
  /** The adventurer; null while the player's character loads (the camp shows without it, then it fades in). */
  look: Look | null;
  /** A journal by the bedroll (home G's stats). */
  book?: boolean;
  label: string;
  /** H: the road's shape, the moon's place, the stars and the sky's four bands (lighter, so the sky reads as sky). */
  road?: RoadShape;
  moon?: readonly [number, number];
  stars?: readonly (readonly [number, number])[];
  sky?: readonly string[];
}

/**
 * The scene's SVG alone, with no hooks, so it can also be drawn outside React's renderer (the Open Graph image,
 * `src/app/opengraph-image.tsx`). `uid` keeps its gradients' ids apart from another scene's on the page.
 */
export function CampSceneSvg({ uid, pixel, hardcore, flag = "banner", reduced, look, book = false, label, road = "curve", moon = [60, 12], stars = STARS, sky = SKY }: CampSceneProps & { uid: string }) {
  const W = CAMP.width;
  const H = CAMP.height;
  const fadeStyle: CSSProperties | undefined = reduced ? undefined : { transition: `opacity ${GAME_CONFIG.home.castleFadeMs}ms ease` };
  const ROAD = ROADS[road];
  return (
      <svg viewBox={`0 0 ${W} ${H}`} width={W * pixel} height={H * pixel} shapeRendering="crispEdges" role="img" aria-label={label} xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id={`${uid}-halo`} cx={91 / W} cy={(HORIZON - 8) / H} r="0.42">
            <stop offset="0" stopColor="#ff2a2a" stopOpacity="0.75" />
            <stop offset="0.45" stopColor="#c81e1e" stopOpacity="0.32" />
            <stop offset="1" stopColor="#7f1d1d" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`${uid}-redsky`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#3b0a12" stopOpacity="0" />
            <stop offset="1" stopColor="#7f1d1d" stopOpacity="0.55" />
          </linearGradient>
          <radialGradient id={`${uid}-fire`} cx={18 / W} cy={(GROUND - 2) / H} r="0.22">
            <stop offset="0" stopColor="#ff9a3c" stopOpacity="0.4" />
            <stop offset="1" stopColor="#ff7b25" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Sky in bands, stars and the moon. */}
        {sky.map((c, i) => (
          <rect key={c} y={i * 9} width={W} height={9} fill={c} />
        ))}
        {stars.map(([x, y]) => (
          <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={y > 15 ? "#ffffff66" : "#ffffffbb"} />
        ))}
        <Sprite rows={[".mm.", "mmMm", "mmmm", ".mm."]} palette={{ m: "#e7e2c8", M: "#fffbe6" }} x={moon[0]} y={moon[1]} />

        {/* Hardcore: the sky over the castle reddens and a halo rises behind it. */}
        <g opacity={hardcore ? 1 : 0} style={fadeStyle}>
          <rect width={W} height={HORIZON} fill={`url(#${uid}-redsky)`} />
          <rect width={W} height={H} fill={`url(#${uid}-halo)`} />
        </g>

        {/* Far hills, then the castle on them. */}
        {HILLS.map((h, x) => (
          <rect key={x} x={x} y={HORIZON - h} width={1} height={h} fill="#1a1530" />
        ))}
        <Castle red={false} flag={flag} />
        <g opacity={hardcore ? 1 : 0} style={fadeStyle}>
          <Castle red flag={flag} />
        </g>

        {/* Ground, nearer is lighter; pines on the left. */}
        <rect y={HORIZON} width={W} height={6} fill="#18241f" />
        <rect y={HORIZON + 6} width={W} height={9} fill="#1c2b22" />
        <rect y={HORIZON + 15} width={W} height={H - HORIZON - 15} fill="#213222" />
        {[[2, 31], [8, 33], [15, 30], [26, 34]].map(([x, y]) => (
          <Sprite key={x} rows={PINE} palette={{ t: "#12201a", w: "#2a1d14" }} x={x} y={y} />
        ))}
        {[[44, 47], [60, 60], [100, 56], [78, 64], [6, 52], [104, 44], [30, 58]].map(([x, y]) => (
          <Sprite key={`${x}-${y}`} rows={["g.g", ".g."]} palette={{ g: "#2d4229" }} x={x} y={y} />
        ))}

        {/* The road from the castle's gate to the adventurer's feet. */}
        {ROAD.map(({ y, x, w }) => (
          <g key={y}>
            <rect x={x} y={y} width={w} height={1} fill="#4a3b2a" />
            {w > 3 && <rect x={x} y={y} width={1} height={1} fill="#5c4a35" />}
            {w > 3 && <rect x={x + w - 1} y={y} width={1} height={1} fill="#3a2e20" />}
          </g>
        ))}
        <g opacity={hardcore ? 0.35 : 0} style={fadeStyle}>
          {ROAD.slice(0, 12).map(({ y, x, w }) => (
            <rect key={y} x={x} y={y} width={w} height={1} fill="#ff3b3b" />
          ))}
        </g>

        {/* The camp: bedroll, logs, fire and its light. */}
        <rect width={W} height={H} fill={`url(#${uid}-fire)`} />
        <rect x={1} y={GROUND} width={11} height={3} fill="#6b2f3a" />
        <rect x={1} y={GROUND} width={3} height={3} fill="#d6c7a1" />
        {book && <Sprite rows={BOOK} palette={{ b: "#5b3a1f", p: "#e9d6a8" }} x={5} y={GROUND - 4} />}
        <rect x={13} y={GROUND} width={10} height={1} fill="#5b3a1f" />
        <rect x={14} y={GROUND - 1} width={8} height={1} fill="#6b4a2b" />
        <rect x={15} y={GROUND + 1} width={7} height={1} fill="#3a2e20" />
        <g className={reduced ? undefined : "scene-flicker"}>
          <Sprite rows={FLAME} palette={{ f: "#ffb347", F: "#ff7b25", y: "#fff1a8" }} x={16} y={GROUND - 6} />
        </g>
        {!reduced && (
          <g className="scene-float">
            <rect x={19} y={GROUND - 9} width={1} height={1} fill="#ffb347" />
            <rect x={16} y={GROUND - 12} width={1} height={1} fill="#ff7b25" opacity={0.7} />
          </g>
        )}

        {look && (
          <g className={reduced ? undefined : "reveal-fade-in"}>
            <AdventurerSprite pose="idle" x={CAMP_HERO_X} y={GROUND - 21} animated={!reduced} look={look} />
          </g>
        )}
      </svg>
  );
}

/** The scene at `pixel` CSS pixels per scene pixel, with HTML laid over it (`children`, positioned in CSS pixels). */
export function CampScene({ children, ...props }: CampSceneProps & { children?: ReactNode }) {
  const uid = svgId(useId(), "camp");
  return (
    <div className="relative mx-auto" style={{ width: CAMP.width * props.pixel, height: CAMP.height * props.pixel }} data-castle={props.hardcore ? "red" : "calm"}>
      <CampSceneSvg uid={uid} {...props} />
      {children}
    </div>
  );
}
