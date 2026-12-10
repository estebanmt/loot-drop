"use client";

import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { Sprite } from "@/components/scene/sprite";
import { GAME_MODES, type GameMode } from "@/config/game";
import { format } from "@/i18n";

import { CAMP, CAMP_HERO_X, CampScene, GROUND, roadRightEdge, STARS } from "./camp-scene";
import { firstOpenMode, flagOf } from "./camp-tabs";
import { DISPLAY_ASCENT, DISPLAY_CAP, displayFont, displayStyle } from "./display-font";
import { LOGO_SIZE, LogoSprite } from "./logo";
import type { ModeDay } from "./samples";
import { animated, BLOOD, CountdownText, fitPixel, GOLD, HomeFooter, LangSwitch, PlayButton, SlotRow, StatsButton, styles, useHomeActions, useHomeView, type HomeProps } from "./shared";

/**
 * H · Camp by the castle, G's scene with F's tabs, reworked by one rule: what's inside the scene is pixel art, what's
 * outside it is clean modern UI. Inside: the logo in the sky (on the scene's grid, a coin for an "o"), a signpost
 * beside the road with the puzzle number and the countdown in a pixel font, centred, and two pixel arrows by the adventurer
 * (tapping the adventurer changes the look too). Outside: the stats and ES/EN in a header, then the tagline, the two
 * mode tabs and the chosen mode's panel, with stepped pixel corners. Choosing Hardcore lights the castle red.
 */

/** The logo's place in the sky, and the stars and moon moved clear of it. */
const LOGO_AT = { x: 2, y: 2 } as const;
const H_STARS = STARS.filter(([x, y]) => !(x < LOGO_AT.x + LOGO_SIZE.width + 2 && y < LOGO_AT.y + LOGO_SIZE.height + 2));
const H_MOON = [103, 4] as const;
/** A sky a shade lighter than the page, so it reads as sky rather than a black band. */
const H_SKY = ["#16112e", "#1b1535", "#221a3f", "#2b2249"];
const PAGE_BG = "#0a0814";

/** The signpost: its board's right column and bottom row in scene pixels; the post runs down to the scene's edge. */
const SIGN_RIGHT = CAMP.width - 2;
const SIGN_BOTTOM = GROUND;

/** Arrows by the adventurer at torso height, a pixel clear of the sprite (13 × 21). */
const ARROW_Y = GROUND - 13;
const ARROW_LEFT_X = CAMP_HERO_X - 5;
const ARROW_RIGHT_X = CAMP_HERO_X + 15;
const TAP = 44;

/** An outline (8 ways) around a mask's ink, one pixel out on every side. */
function outlined(rows: readonly string[]): string[] {
  const w = rows[0].length + 2;
  const h = rows.length + 2;
  const at = (x: number, y: number) => rows[y - 1]?.[x - 1] === "c";
  return Array.from({ length: h }, (_, y) =>
    Array.from({ length: w }, (_, x) => {
      if (at(x, y)) return "c";
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (at(x + dx, y + dy)) return "k";
      return ".";
    }).join(""),
  );
}
const ARROW_RIGHT = outlined(["c..", "cc.", "ccc", "cc.", "c.."]);
const ARROW_LEFT = ARROW_RIGHT.map((r) => [...r].reverse().join(""));
const ARROW_PALETTE = { c: "#eadbb4", k: "#120a06" };

/** An hourglass in the sign's font pixels: brass caps, glass, gold sand. */
const HOURGLASS = ["wwwwwww", ".g...g.", ".gsssg.", "..gsg..", "...g...", "..g.g..", ".g.s.g.", ".gsssg.", "wwwwwww"];
const HOURGLASS_PALETTE = { w: "#e2c48a", g: "#fbe9c4", s: "#e0b04a" };

const SIGN_TEXT = "#fbe9c4";

/** Jersey 10 at `size`, cropped so the box runs from the capitals' top to the baseline (descenders hang below). */
function PixelLine({ children, size, style }: { children: ReactNode; size: number; style?: CSSProperties }) {
  return (
    // flow-root: the inner line's negative margin must not collapse through this box.
    <span className="flow-root whitespace-nowrap" style={{ height: DISPLAY_CAP * size, ...style }}>
      <span className={`block ${displayFont.className}`} style={{ ...displayStyle(size), marginTop: -(DISPLAY_ASCENT - DISPLAY_CAP) * size, textShadow: `${size}px ${size}px 0 #3a210f` }}>
        {children}
      </span>
    </span>
  );
}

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
 * The sign's words, all one size and centred: the puzzle number at the top, a little space, then "Nuevo puzzle en"
 * and the countdown under it. `time` replaces the ticking countdown (the measuring copy uses the widest time, so the
 * board never changes size).
 */
function SignText({ k, puzzle, next, time, width, testid = false }: { k: number; puzzle: string; next: string; time?: string; width?: number; testid?: boolean }) {
  const clock = time ?? <CountdownText template="{time}" />;
  return (
    <div className="flex flex-col items-start" style={{ color: SIGN_TEXT, width }}>
      <Centered width={width} testid={testid ? "home-puzzle-number" : undefined}>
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
 * The signpost beside the road: a wooden board on the scene's grid (dark frame, stepped corners, plank seams, two
 * nails) on a thick post, sized to its words and snapped to whole scene pixels. The words are Jersey 10 at whole
 * multiples of its pixel (`k`), so they stay sharp; `k` grows with the scene (one font pixel per three scene pixels).
 */
function Signpost({ p, puzzle, next }: { p: number; puzzle: string; next: string }) {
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
  // Clear of the road on every row it stands on (the layout check reads this).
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
        <SignText k={k} puzzle={puzzle} next={next} width={box.w} testid />
      </div>
      <div ref={measure} className="invisible absolute top-0 left-0" aria-hidden>
        <SignText k={k} puzzle={puzzle} next={next} time="23:38:38" />
      </div>
    </>
  );
}

/** ◀ ▶ by the adventurer, and the adventurer itself: each changes the look (step 28's picker). */
function LookControls({ p, lookName, copy }: { p: number; lookName: string; copy: { character: string; prevLook: string; nextLook: string } }) {
  const { changeLook } = useHomeActions();
  const heroPad = Math.max(0, Math.ceil((TAP - 13 * p) / 2));
  const arrow = (x: number, rows: readonly string[], step: 1 | -1, label: string, testid: string) => {
    const w = rows[0].length * p;
    const h = rows.length * p;
    const padX = Math.max(0, Math.ceil((TAP - w) / 2));
    const padY = Math.max(0, Math.ceil((TAP - h) / 2));
    return (
      <button
        type="button"
        onClick={() => changeLook(step)}
        aria-label={`${label} (${format(copy.character, { name: lookName })})`}
        className="absolute opacity-70 transition-opacity hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-white"
        style={{ left: x * p - padX, top: (ARROW_Y - 1) * p - padY, padding: `${padY}px ${padX}px` }}
        data-testid={testid}
      >
        <svg viewBox={`0 0 ${rows[0].length} ${rows.length}`} width={w} height={h} shapeRendering="crispEdges" aria-hidden className="block">
          <Sprite rows={rows} palette={ARROW_PALETTE} />
        </svg>
      </button>
    );
  };
  return (
    <>
      <button
        type="button"
        onClick={() => changeLook(1)}
        aria-label={`${format(copy.character, { name: lookName })}: ${copy.nextLook}`}
        className="absolute rounded-sm focus-visible:outline-2 focus-visible:outline-white"
        style={{ left: CAMP_HERO_X * p - heroPad, top: (GROUND - 21) * p, width: 13 * p + 2 * heroPad, height: 21 * p }}
        data-testid="home-change-look"
      />
      {arrow(ARROW_LEFT_X - 1, ARROW_LEFT, -1, copy.prevLook, "home-look-prev")}
      {arrow(ARROW_RIGHT_X - 1, ARROW_RIGHT, 1, copy.nextLook, "home-look-next")}
    </>
  );
}

/** How many of the seven slots hold an item so far. */
const lootCount = (day: ModeDay) => (day.status === "fresh" ? 0 : day.tiers.filter((t) => t !== null).length);

/** A box with stepped pixel corners: a border of `edge`, `fill` inside. */
function Stepped({ edge, fill, step = 3, className = "", innerClassName = "", children }: { edge: string; fill: string; step?: number; className?: string; innerClassName?: string; children: ReactNode }) {
  const vars = { "--step": `${step}px` } as CSSProperties;
  return (
    <div className={`${styles.stepped} ${className}`} style={{ ...vars, background: edge, padding: step }}>
      <div className={`${styles.stepped} h-full ${innerClassName}`} style={{ ...vars, background: fill }}>
        {children}
      </div>
    </div>
  );
}

/** F's picker, restyled for H: pixel-font mode names, brighter words, stepped corners, labelled loot. */
function MixPicker({ props, mode, onMode, wide }: { props: HomeProps; mode: GameMode; onMode: (m: GameMode) => void; wide: boolean }) {
  const { s, locale, reduced } = props;
  const v = useHomeView(props);
  const day = s.modes[mode];
  const hard = mode === "hardcore";
  const step = 3;
  const vars = { "--step": `${step}px` } as CSSProperties;
  const statusColor = (d: ModeDay) => (d.status === "done" ? (d.won ? GOLD : BLOOD) : d.status === "playing" ? "#ffffff" : "#e4e4e7");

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
            className={`${styles.stepped} group text-left`}
            style={{ ...vars, background: on ? edge : "rgba(255,255,255,0.22)", padding: on ? step : 1 }}
            data-testid={`home-mode-${m}`}
          >
            <span
              className={`${styles.stepped} flex h-full flex-col gap-1.5 px-2.5 py-2 group-hover:brightness-125 group-focus-visible:outline-2 group-focus-visible:-outline-offset-4 group-focus-visible:outline-white`}
              style={{ ...vars, background: on ? (m === "hardcore" ? "#2a0d12" : "#2a2010") : "#15111f" }}
            >
              <PixelLine size={wide ? 2 : 1} style={{ color: on ? edge : "#f4f4f5" }}>
                {v.dict.common[m]}
              </PixelLine>
              <span className={`font-semibold text-balance ${wide ? "text-xs" : "text-[11px]"}`} style={{ color: statusColor(s.modes[m]) }} data-testid={`home-status-${m}`}>
                {v.status(m)}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );

  const panel = (
    <Stepped edge="rgba(255,255,255,0.18)" fill="#14101f" step={step} innerClassName={wide ? "p-4" : "px-3 py-2.5"}>
      <div data-testid="home-chosen-mode">
        <p className={`leading-snug text-white/90 ${wide ? "text-sm" : "text-xs"}`}>{v.hint(mode)}</p>
        <p className={`mt-2 font-semibold text-white/75 ${wide ? "text-xs" : "text-[11px]"}`} data-testid="home-loot-label">
          {format(v.copy.loot, { n: lootCount(day) })}
        </p>
        <SlotRow day={day} locale={locale} dict={v.dict} pixel={wide ? 2 : 1} gap={wide ? 4 : 3} reduced={reduced} className="mt-1" bright />
        <PlayButton
          mode={mode}
          className={`${styles.stepped} mt-2.5 w-full py-2 font-semibold ${wide ? "text-base" : "text-sm"} hover:brightness-110 focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white`}
          style={{ ...vars, ...(day.status === "done" ? { background: "#2a2438", color: "#ffffff" } : hard ? { background: "#b91c1c", color: "#ffffff" } : { background: GOLD, color: "#14101f" }) }}
        >
          {format(v.copy.ctaMode, { cta: v.cta(mode), mode: v.dict.common[mode] })} →
        </PlayButton>
      </div>
    </Stepped>
  );

  const pitch = <p className={`text-white/85 ${wide ? "text-sm" : "text-xs"}`}>{v.dict.home.tagline}</p>;
  return wide ? (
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

export function CampMixHome(props: HomeProps) {
  const { s, locale, reduced, look } = props;
  const v = useHomeView(props);
  const [mode, setMode] = useState<GameMode>(() => firstOpenMode(s.modes));
  const hard = mode === "hardcore";
  const p = v.wide ? fitPixel(CAMP.width, CAMP.height, v.width - 96, v.height - 272, 2, 7) : fitPixel(CAMP.width, CAMP.height, v.width - 24, v.height - 330, 2, 4);
  const sceneWidth = CAMP.width * p;
  const puzzle = format(v.dict.home.puzzleNumber, { number: s.puzzleNumber });
  // Centred on a whole pixel: `mx-auto` puts the scene half a pixel off whenever the free width is odd, which blurs the
  // pixel font and the sprites drawn as HTML.
  const column: CSSProperties = { width: sceneWidth, maxWidth: "100%", marginLeft: `round(down, calc((100% - ${sceneWidth}px) / 2), 1px)` };

  return (
    <div className="flex min-h-full flex-col px-3 pt-2 pb-3 text-white" style={{ background: PAGE_BG }} data-testid="home-camp-mix">
      <div className={v.wide ? "my-auto" : "contents"}>
        <header className="mb-2 flex items-center justify-end gap-2" style={column}>
          <StatsButton label={v.dict.home.stats} iconOnly={!v.wide} className={`h-10 justify-center rounded-sm bg-white/10 text-xs font-semibold text-white/85 hover:bg-white/15 hover:text-white ${v.wide ? "px-3" : "w-10"}`} />
          <LangSwitch locale={locale} label={v.dict.common.language} className="rounded-sm bg-white/10 p-1" />
        </header>
        <div {...animated("", "fade", 0, reduced)} style={{ ...animated("", "fade", 0, reduced).style, ...column }}>
          <CampScene
            pixel={p}
            hardcore={hard}
            flag={flagOf(s.modes[mode])}
            reduced={reduced}
            look={look}
            label={hard ? v.copy.campLabelRed : v.copy.campLabel}
            road="bend"
            moon={H_MOON}
            stars={H_STARS}
            sky={H_SKY}
          >
            <h1 className="absolute" style={{ left: LOGO_AT.x * p, top: LOGO_AT.y * p }} data-testid="home-title">
              <span className="sr-only">Loot Drop</span>
              <LogoSprite pixel={p} />
            </h1>
            <Signpost p={p} puzzle={puzzle} next={v.copy.signNext} />
            <LookControls p={p} lookName={look.name} copy={v.copy} />
          </CampScene>
        </div>
        <div {...animated(v.wide ? "mt-4" : "mt-2", "rise", 200, reduced)} style={{ ...animated("", "rise", 200, reduced).style, ...column }}>
          <MixPicker props={props} mode={mode} onMode={setMode} wide={v.wide} />
        </div>
      </div>
      <HomeFooter dict={v.dict} className={`${v.wide ? "" : "mt-auto "}pt-4 text-white/60`} />
    </div>
  );
}
