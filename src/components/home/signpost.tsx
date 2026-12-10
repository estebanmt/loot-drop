"use client";

import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { Countdown } from "@/components/game/countdown";
import { CAMP, GROUND, roadRightEdge } from "@/components/scene/camp";
import { Sprite } from "@/components/scene/sprite";

import { PixelLine } from "./pixel-line";

/**
 * The signpost beside the road (DECISIONS L7): a wooden board on the scene's grid with the puzzle number and the
 * countdown in Jersey 10, three centred lines, all one size: "Puzzle #10", a little space, "Nuevo puzzle en", then
 * a pixel hourglass and the time.
 */

/** The board's right column and bottom row in scene pixels; the post runs down to the scene's edge. */
const SIGN_RIGHT = CAMP.width - 2;
const SIGN_BOTTOM = GROUND;
/** The widest the countdown gets: the board is sized for it, so it never changes size as the time ticks. */
const WIDEST_TIME = "23:38:38";

/** An hourglass in the sign's font pixels: brass caps, glass, gold sand. */
const HOURGLASS = ["wwwwwww", ".g...g.", ".gsssg.", "..gsg..", "...g...", "..g.g..", ".g.s.g.", ".gsssg.", "wwwwwww"];
const HOURGLASS_PALETTE = { w: "#e2c48a", g: "#fbe9c4", s: "#e0b04a" };
const SIGN_TEXT = "#fbe9c4";

function Hourglass({ size }: { size: number }) {
  return (
    <svg viewBox="0 0 7 9" width={7 * size} height={9 * size} shapeRendering="crispEdges" aria-hidden className="block shrink-0">
      <Sprite rows={HOURGLASS} palette={HOURGLASS_PALETTE} />
    </svg>
  );
}

/**
 * A line of the sign, centred in `width` on a whole pixel (half a pixel would blur the pixel font). It re-centres
 * whenever its own width changes, as the countdown's does from second to second. Without `width` it sits at the left
 * (the measuring copy).
 */
function Centered({ width, gap, style, children, testid }: { width?: number; gap?: number; style?: CSSProperties; children: ReactNode; testid?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [left, setLeft] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || width === undefined) return;
    const fit = () => setLeft(Math.max(0, Math.floor((width - el.offsetWidth) / 2)));
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(el);
    return () => watch.disconnect();
  }, [width]);
  return (
    <span ref={ref} className="flex w-fit items-end" style={{ ...style, gap, marginLeft: width === undefined ? 0 : left }} data-testid={testid}>
      {children}
    </span>
  );
}

/**
 * The sign's words. `time` replaces the ticking countdown (the measuring copy uses the widest time, so the board
 * never changes size). `live` marks the visible copy for tests and screen readers.
 */
function SignText({ k, puzzle, next, time, width, live = false }: { k: number; puzzle: string; next: string; time?: string; width?: number; live?: boolean }) {
  const clock = time ?? (
    <span className="tabular-nums" data-testid="home-countdown">
      <Countdown template="{time}" />
    </span>
  );
  return (
    <div className="flex flex-col items-start" style={{ color: SIGN_TEXT, width }}>
      <Centered width={width} testid={live ? "home-puzzle-number" : undefined}>
        <PixelLine size={k}>{puzzle}</PixelLine>
      </Centered>
      <Centered width={width} style={{ marginTop: 7 * k }}>
        <PixelLine size={k}>{next}</PixelLine>
      </Centered>
      {/* Five font pixels: the line above has descenders (two pixels). */}
      <Centered width={width} gap={3 * k} style={{ marginTop: 5 * k }}>
        <Hourglass size={k} />
        <PixelLine size={k}>{clock}</PixelLine>
      </Centered>
    </div>
  );
}

/**
 * The board (dark frame, stepped corners, plank seams, two nails) on a thick post, sized to its words and snapped to
 * whole scene pixels. The words are Jersey 10 at whole multiples of its pixel (`k`), so they stay sharp; `k` grows
 * with the scene (one font pixel per three scene pixels). `data-clear` says whether the sign stands clear of the road
 * on every row (the layout check reads it).
 */
export function Signpost({ p, puzzle, next }: { p: number; puzzle: string; next: string }) {
  const k = Math.max(1, Math.floor(p / 3));
  const measure = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 120 * k, h: 50 * k });

  useLayoutEffect(() => {
    const el = measure.current;
    if (!el) return;
    const read = () => setBox((b) => (b.w === el.offsetWidth && b.h === el.offsetHeight ? b : { w: el.offsetWidth, h: el.offsetHeight }));
    read();
    let live = true;
    void document.fonts?.ready.then(() => live && read());
    return () => {
      live = false;
    };
  }, [k, puzzle, next]);

  const pad = p + k;
  const cols = Math.ceil((box.w + 2 * pad) / p) + 2;
  const rows = Math.ceil((box.h + 2 * pad) / p) + 2;
  const x0 = SIGN_RIGHT - cols + 1;
  const y0 = SIGN_BOTTOM - rows + 1;
  const post = x0 + Math.floor(cols / 2) - 1;
  let clear = true;
  for (let y = y0; y < CAMP.height; y++) if (roadRightEdge(y, "bend") >= x0 - 1) clear = false;

  const seams = [];
  for (let y = y0 + 5; y < SIGN_BOTTOM - 1; y += 5) seams.push(<rect key={y} x={x0 + 1} y={y} width={cols - 2} height={1} fill="#6c4020" />);

  return (
    <>
      <svg
        viewBox={`${x0} ${y0} ${cols} ${CAMP.height - y0}`}
        width={cols * p}
        height={(CAMP.height - y0) * p}
        shapeRendering="crispEdges"
        aria-hidden
        className="absolute"
        style={{ left: x0 * p, top: y0 * p }}
        data-testid="home-sign-board"
        data-clear={clear}
      >
        <rect x={post} y={SIGN_BOTTOM + 1} width={3} height={CAMP.height - SIGN_BOTTOM - 1} fill="#4a2c14" />
        <rect x={post} y={SIGN_BOTTOM + 1} width={1} height={CAMP.height - SIGN_BOTTOM - 1} fill="#60391b" />
        <rect x={post + 2} y={SIGN_BOTTOM + 1} width={1} height={CAMP.height - SIGN_BOTTOM - 1} fill="#2e1a0b" />
        <rect x={x0 + 1} y={y0} width={cols - 2} height={rows} fill="#24140a" />
        <rect x={x0} y={y0 + 1} width={cols} height={rows - 2} fill="#24140a" />
        <rect x={x0 + 1} y={y0 + 1} width={cols - 2} height={rows - 2} fill="#7a4a24" />
        <rect x={x0 + 1} y={y0 + 1} width={cols - 2} height={1} fill="#90592c" />
        <rect x={x0 + 1} y={SIGN_BOTTOM - 1} width={cols - 2} height={1} fill="#5f3719" />
        {seams}
        <rect x={x0 + 1} y={y0 + 1} width={1} height={1} fill="#d9c9a3" />
        <rect x={x0 + cols - 2} y={y0 + 1} width={1} height={1} fill="#d9c9a3" />
      </svg>
      {/* The words from the board's top (after its padding), centred across it. */}
      <div className="absolute" style={{ left: (x0 + 1) * p + Math.floor(((cols - 2) * p - box.w) / 2), top: (y0 + 1) * p + pad }} data-testid="home-sign">
        <SignText k={k} puzzle={puzzle} next={next} width={box.w} live />
      </div>
      <div ref={measure} className="invisible absolute top-0 left-0" aria-hidden>
        <SignText k={k} puzzle={puzzle} next={next} time={WIDEST_TIME} />
      </div>
    </>
  );
}
