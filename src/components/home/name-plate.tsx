"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { DISPLAY_CAP } from "@/app/fonts";
import { CAMP_HERO_X, GROUND } from "@/components/scene/camp";
import type { Look } from "@/components/scene/looks";

import styles from "./home.module.css";
import { PixelLine } from "./pixel-line";

/**
 * The character's name over the adventurer's head after each change made on the home (step 28). Pixel art inside
 * the scene: the plate is drawn on the scene's grid (its frame, nails, tails or rolls are whole scene pixels) and the
 * name is Jersey 10 at the sign's size (a font pixel is a third of a scene pixel, DECISIONS L7).
 *
 * The game uses `scroll` (DECISIONS L10, your call 2026-12-15). The name-plate lab still compares all four: `flat`, the first version (a dark box with a thin cream border, not on
 * the grid); `plank`, the sign's wood, frame and nails; `ribbon`, a banner in the character's main colour (its
 * tunic, `t` in the palette, so a new character gets one with no extra work); `scroll`, parchment that unrolls.
 *
 * Motion: it drops three scene pixels with a one-pixel bounce (the scroll unrolls instead), stays 2.5 s, then fades
 * while it rises two. A change while it shows swaps the name and restarts the 2.5 s without replaying the entrance.
 * Reduced motion: a short fade in and out. Decorative: the home's live region announces the change.
 */

export const PLATE_STYLES = ["flat", "plank", "ribbon", "scroll"] as const;
export type PlateStyle = (typeof PLATE_STYLES)[number];

const SHOW_MS = 2500;
const IN_MS = 340;
const OUT_MS = 240;
const FADE_MS = 150;

type Phase = "hidden" | "in" | "out";
type Rect = readonly [x: number, y: number, w: number, h: number, fill: string];

/** A name's width in CSS pixels at font pixel `k` (measured, so it holds for any name), and the invisible probe. */
function useTextWidth(text: string, k: number): [number, ReactNode] {
  const ref = useRef<HTMLSpanElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => setWidth(el.offsetWidth);
    read();
    let live = true;
    void document.fonts?.ready.then(() => live && read());
    return () => {
      live = false;
    };
  }, [text, k]);
  const probe = (
    <span ref={ref} className="invisible absolute top-0 left-0" aria-hidden>
      <PixelLine size={k}>{text}</PixelLine>
    </span>
  );
  return [width, probe];
}

// --- Colours -------------------------------------------------------------------------------------------------------

const hex = (n: number) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, "0");
const rgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mix = (a: string, b: string, t: number) => {
  const [x, y] = [rgb(a), rgb(b)];
  return `#${x.map((v, i) => hex(v + (y[i] - v) * t)).join("")}`;
};
const luminance = (c: string) => {
  const [r, g, b] = rgb(c).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

const INK = "#14101f";
const CREAM = "#fff4dc";
const WOOD = { frame: "#24140a", fill: "#7a4a24", light: "#90592c", dark: "#5f3719", nail: "#d9c9a3", text: "#fbe9c4", shadow: "#3a210f" };
const PAPER = { line: "#3a210f", fill: "#ecd6a3", shade: "#d4b67c", rollLight: "#f4e4bf", rollDark: "#c9a46a", text: "#3a210f" };

/** The ribbon's colours: the character's tunic, a lighter and a darker shade, and whichever text reads best on it. */
export function ribbonColors(look: Look | null) {
  const base = look?.palette.t ?? "#2f9e8f";
  const light = mix(base, "#ffffff", 0.3);
  const dark = mix(base, "#000000", 0.38);
  const inkText = contrast(INK, base) > contrast(CREAM, base);
  return { base, light, dark, text: inkText ? INK : CREAM, shadow: inkText ? "" : dark };
}

// --- Geometry and drawing (scene pixels) ---------------------------------------------------------------------------

interface Plate {
  cols: number;
  rows: number;
  /** The name's box (scene pixels): it is centred in it. */
  text: { x: number; y: number; w: number; h: number };
  rects: Rect[];
  textColor: string;
  textShadow: string;
}

/** `textCols` × `textRows`: the name's size in whole scene pixels. The width is made odd so the plate centres on the grid. */
function drawPlate(style: Exclude<PlateStyle, "flat">, textCols: number, textRows: number, look: Look | null): Plate {
  const r: Rect[] = [];
  if (style === "plank") {
    // Frame (stepped corners), wood, a light top and a dark bottom row, a nail at each end.
    let cols = textCols + 8;
    if (cols % 2 === 0) cols++;
    const rows = textRows + 4;
    const w = WOOD;
    r.push([1, 0, cols - 2, rows, w.frame], [0, 1, cols, rows - 2, w.frame], [1, 1, cols - 2, rows - 2, w.fill]);
    r.push([1, 1, cols - 2, 1, w.light], [1, rows - 2, cols - 2, 1, w.dark]);
    const mid = Math.floor(rows / 2);
    r.push([2, mid, 1, 1, w.nail], [cols - 3, mid, 1, 1, w.nail]);
    return { cols, rows, text: { x: 4, y: 2, w: cols - 8, h: rows - 4 }, rects: r, textColor: w.text, textShadow: w.shadow };
  }
  if (style === "ribbon") {
    // A banner with a forked tail behind each end, one pixel lower: the fork is a V cut two pixels deep.
    let cols = textCols + 14;
    if (cols % 2 === 0) cols++;
    const bodyRows = textRows + 4;
    const rows = bodyRows + 1;
    const c = ribbonColors(look);
    const tail = 6;
    const inner = rows - 3;
    // How deep the V cuts into each inner row: 2 in the middle (one row or two), 1 next to it, 0 elsewhere.
    const lo = Math.floor((inner - 1) / 2);
    const hi = Math.ceil((inner - 1) / 2);
    const depth = (y: number) => {
      const i = y - 2;
      if (i >= lo && i <= hi) return 2;
      return i === lo - 1 || i === hi + 1 ? 1 : 0;
    };
    for (const side of [0, 1]) {
      const at = (x: number) => (side ? cols - 1 - x : x);
      const px = (x: number, y: number, fill: string) => r.push([at(x), y, 1, 1, fill]);
      for (let x = 0; x < tail; x++) {
        px(x, 1, INK);
        px(x, rows - 1, INK);
      }
      for (let y = 2; y < rows - 1; y++) {
        const d = depth(y);
        px(d, y, INK);
        for (let x = d + 1; x < tail; x++) px(x, y, x === d + 1 ? c.dark : mix(c.dark, c.base, 0.35));
      }
    }
    const bx = tail - 1;
    const bw = cols - 2 * bx;
    r.push([bx, 0, bw, bodyRows, INK], [bx + 1, 1, bw - 2, bodyRows - 2, c.base]);
    r.push([bx + 1, 1, bw - 2, 1, c.light], [bx + 1, bodyRows - 2, bw - 2, 1, c.dark]);
    return { cols, rows, text: { x: bx + 1, y: 2, w: bw - 2, h: bodyRows - 4 }, rects: r, textColor: c.text, textShadow: c.shadow };
  }
  // Scroll: parchment between two rolls that stand a pixel taller at the top and bottom.
  let cols = textCols + 10;
  if (cols % 2 === 0) cols++;
  const rows = textRows + 5;
  const p = PAPER;
  r.push([4, 1, cols - 8, rows - 2, p.line], [4, 2, cols - 8, rows - 4, p.fill], [4, rows - 3, cols - 8, 1, p.shade]);
  return { cols, rows, text: { x: 5, y: 2, w: cols - 10, h: rows - 5 }, rects: r, textColor: p.text, textShadow: "" };
}

/** A scroll's roll, 4 × `rows`, at `x`. */
function rollRects(x: number, rows: number): Rect[] {
  const p = PAPER;
  return [
    [x + 1, 0, 2, rows, p.line],
    [x, 1, 4, rows - 2, p.line],
    [x + 1, 1, 1, rows - 2, p.rollLight],
    [x + 2, 1, 1, rows - 2, p.rollDark],
  ];
}

function Rects({ rects }: { rects: Rect[] }) {
  return rects.map(([x, y, w, h, fill], i) => <rect key={i} x={x} y={y} width={w} height={h} fill={fill} />);
}

/**
 * The plate itself, sized to `name` and anchored at its top-left (no position, no motion): the lab's gallery shows
 * it as is; `NamePlate` places and animates it. `unroll` adds the scroll's entrance.
 */
export function PlateArt({ style, p, name, look, unroll = false }: { style: Exclude<PlateStyle, "flat">; p: number; name: string; look: Look | null; unroll?: boolean }) {
  const k = Math.max(1, Math.floor(p / 3));
  const [tw, probe] = useTextWidth(name, k);
  const textCols = Math.max(1, Math.ceil((tw + k) / p));
  const textRows = Math.ceil((DISPLAY_CAP * k + k) / p);
  const plate = drawPlate(style, textCols, textRows, look);
  const { cols, rows, text } = plate;
  const left = text.x * p + Math.floor((text.w * p - tw) / 2);
  const top = text.y * p + Math.floor((text.h * p - DISPLAY_CAP * k) / 2);
  const svg = (rects: Rect[], className?: string, style?: CSSProperties) => (
    <svg viewBox={`0 0 ${cols} ${rows}`} width={cols * p} height={rows * p} shapeRendering="crispEdges" aria-hidden className={`absolute top-0 left-0 block ${className ?? ""}`} style={style}>
      <Rects rects={rects} />
    </svg>
  );
  const half = Math.floor((cols - 8) / 2);
  const unrollVars = { "--half": `${half * p}px`, "--n": half, "--px": `${p}px` } as CSSProperties;
  return (
    <div className="relative" style={{ width: cols * p, height: rows * p, ...unrollVars }} data-plate={style}>
      {probe}
      <div className={`absolute inset-0 ${unroll ? styles.unrollPaper : ""}`}>
        {svg(plate.rects)}
        <div className="absolute" style={{ left, top, color: plate.textColor }}>
          <PixelLine size={k} shadow={plate.textShadow}>
            {name}
          </PixelLine>
        </div>
      </div>
      {style === "scroll" && (
        <>
          {svg(rollRects(0, rows), unroll ? styles.unrollLeft : undefined)}
          {svg(rollRects(cols - 4, rows), unroll ? styles.unrollRight : undefined)}
        </>
      )}
    </div>
  );
}

/** The first version: a dark box with a thin cream border (kept for the lab's comparison). */
function FlatArt({ p, name }: { p: number; name: string }) {
  const k = Math.max(1, Math.floor(p / 3));
  return (
    <div style={{ background: "#1b1424", border: `${k}px solid #000`, padding: `${2 * k}px ${3 * k}px`, boxShadow: `0 0 0 ${k}px #eadbb4` }}>
      <PixelLine size={k} style={{ color: "#f4e7c3" }}>
        {name}
      </PixelLine>
    </div>
  );
}

/**
 * The plate over the adventurer's head, shown for each change made on this page (`changes` counts them; a first
 * visit or a reload shows nothing). Its bottom row sits two scene pixels above the head, centred on the adventurer.
 */
export function NamePlate({ p, name, look, changes, reduced, plate = "scroll" }: { p: number; name: string; look: Look | null; changes: number; reduced: boolean; plate?: PlateStyle }) {
  const [seen, setSeen] = useState(changes);
  const [phase, setPhase] = useState<Phase>("hidden");
  // Each entrance gets a new key, so its animation plays once; a change while it shows keeps the key (no replay).
  const [entry, setEntry] = useState(0);
  if (changes !== seen) {
    setSeen(changes);
    if (phase !== "in") {
      setPhase("in");
      setEntry((e) => e + 1);
    }
  }
  // The 2.5 s start again with every change.
  useEffect(() => {
    if (phase !== "in") return;
    const id = setTimeout(() => setPhase("out"), SHOW_MS);
    return () => clearTimeout(id);
  }, [phase, seen]);
  useEffect(() => {
    if (phase !== "out") return;
    const id = setTimeout(() => setPhase("hidden"), reduced ? FADE_MS : OUT_MS);
    return () => clearTimeout(id);
  }, [phase, reduced]);

  const unroll = plate === "scroll" && !reduced && phase === "in";
  const motion = reduced
    ? phase === "in"
      ? styles.plateFadeIn
      : phase === "out"
        ? styles.plateFadeOut
        : ""
    : phase === "in"
      ? plate === "scroll"
        ? styles.plateAppear
        : styles.plateIn
      : phase === "out"
        ? styles.plateOut
        : "";
  const centre = CAMP_HERO_X + 6.5;
  const bottom = GROUND - 21 - 2;
  const vars = { "--p": `${p}px`, "--in": `${IN_MS}ms`, "--out": `${OUT_MS}ms`, "--fade": `${FADE_MS}ms` } as CSSProperties;

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute"
      style={{ left: centre * p, top: bottom * p, visibility: phase === "hidden" ? "hidden" : undefined, ...vars }}
      data-testid="home-look-name"
      data-visible={phase === "in"}
      data-phase={phase}
    >
      {/* Anchored at the bottom centre: the art grows up and to both sides. Odd widths keep it on the grid. */}
      <div key={entry} className={`absolute bottom-0 ${motion}`} style={{ transform: "translateX(-50%)" }}>
        {plate === "flat" ? <FlatArt p={p} name={name} /> : <PlateArt style={plate} p={p} name={name} look={look} unroll={unroll} />}
      </div>
    </div>
  );
}
