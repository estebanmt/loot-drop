"use client";

import { useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from "react";

import { SiteFooter } from "@/components/game/site-footer";
import { LOCALE_LABELS } from "@/components/game/locale-switch";
import { CAMP, CampScene } from "@/components/scene/camp";
import { LogoSprite } from "@/components/scene/logo";
import { stepLook, type Look } from "@/components/scene/looks";
import { GAME_CONFIG, type GameMode } from "@/config/game";
import { format } from "@/i18n/format";
import type { Dictionary } from "@/i18n";
import { firstOpenMode, flagOf, type ModeDay } from "@/lib/plays/mode-day";
import type { LookId } from "@/lib/character/looks";
import { LOCALES, type Locale } from "@/lib/site";
import { useViewportBox } from "@/lib/viewport/use-viewport-box";

import { RosterButton, RosterSheet } from "./character-picker";
import styles from "./home.module.css";
import { ModePicker } from "./mode-picker";
import { NamePlate, type PlateStyle } from "./name-plate";
import { LookControls } from "./look-controls";
import { HOME_SCENE } from "./scene-style";
import { Signpost } from "./signpost";

/**
 * The home screen (DECISIONS L7: H, the camp by the castle). One rule: inside the scene is pixel art, outside it is
 * clean modern UI. Outside, above: "Estadísticas" and ES/EN in a header. Inside: the logo in the sky, the signpost
 * with the puzzle number and the countdown, the camp and the adventurer. Outside, below: the tagline, the two mode
 * tabs and the chosen mode's panel. Choosing Hardcore lights the castle red; the castle's flag shows how the chosen
 * mode went today. The first mode not finished today is chosen at the start.
 *
 * Presentational: the game (`./home.tsx`) gives it today's state from the browser and wires the buttons; the home
 * lab (`/design-lab/home`, H) gives it a sample, so the two can't drift apart.
 */

const H = GAME_CONFIG.home;
const LOGO_AT = HOME_SCENE.logoAt;
export const HOME_PAGE_BG = HOME_SCENE.pageBg;

/** The largest whole-number pixel at which a `w` × `h` picture fits in `availW` × `availH`, within [min, max]. */
export function fitPixel(w: number, h: number, availW: number, availH: number, min = 1, max = 8) {
  return Math.max(min, Math.min(max, Math.floor(Math.min(availW / w, availH / h))));
}

/** The entrance: one animation from `at` ms for `dur` ms; with reduced motion a plain fade, at once. */
function entrance(kind: "fade" | "rise", at: number, dur: number, reduced: boolean): { className: string; style: CSSProperties } {
  if (reduced) return { className: styles.fade, style: { "--at": "0ms", "--dur": `${H.fadeMs}ms` } as CSSProperties };
  return { className: styles[kind], style: { "--at": `${at}ms`, "--dur": `${dur}ms` } as CSSProperties };
}

/**
 * How far to move the column up so the scene's top lands on a whole CSS pixel. Vertical centring on desktop (and,
 * under `npm run dev`, the dev bar's height) can leave it between pixels, which blurs the pixel font and sprites.
 */
function useWholePixelTop() {
  const root = useRef<HTMLDivElement>(null);
  const scene = useRef<HTMLDivElement>(null);
  const applied = useRef(0);
  const [shift, setShift] = useState(0);
  useLayoutEffect(() => {
    const fit = () => {
      if (!scene.current) return;
      const top = scene.current.getBoundingClientRect().top - applied.current;
      const next = Math.round((Math.floor(top) - top) * 1000) / 1000;
      if (next !== applied.current) {
        applied.current = next;
        setShift(next);
      }
    };
    fit();
    const watch = new ResizeObserver(fit);
    if (root.current) watch.observe(root.current);
    if (root.current?.parentElement) watch.observe(root.current.parentElement);
    window.addEventListener("resize", fit);
    return () => {
      watch.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, []);
  return { rootRef: root, sceneRef: scene, shift };
}

/** Three bars, in pixels. */
function StatsIcon({ size = 14 }: { size?: number }) {
  return (
    <svg viewBox="0 0 7 7" width={size} height={size} shapeRendering="crispEdges" aria-hidden>
      <rect x={0} y={4} width={2} height={3} fill="currentColor" />
      <rect x={2.5} y={1} width={2} height={6} fill="currentColor" />
      <rect x={5} y={3} width={2} height={4} fill="currentColor" />
    </svg>
  );
}

/** ES / EN, the same height, radius and background as the stats button. */
function LangSwitch({ locale, label, onChoose, pending }: { locale: Locale; label: string; onChoose: (l: Locale) => void; pending: boolean }) {
  return (
    <div role="group" aria-label={label} aria-busy={pending || undefined} className={`flex gap-0.5 rounded-sm bg-white/10 p-1 text-xs ${pending ? "opacity-60" : ""}`} data-testid="home-locale">
      {LOCALES.map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => l !== locale && onChoose(l)}
          aria-pressed={l === locale}
          lang={l}
          className={`min-h-8 min-w-9 rounded-sm px-2 font-semibold focus-visible:outline-2 focus-visible:outline-white ${l === locale ? "bg-white text-[#14101f]" : "text-white/70 hover:text-white"}`}
          data-testid={`locale-${l}`}
        >
          {LOCALE_LABELS[l]}
        </button>
      ))}
    </div>
  );
}

export interface HomeScreenProps {
  puzzleNumber: number;
  /** Today's state of each mode. */
  modes: Record<GameMode, ModeDay>;
  locale: Locale;
  dict: Dictionary;
  reduced: boolean;
  /** The player's character (step 28), and its art: null while it loads (the camp shows without the adventurer). */
  lookId: LookId;
  look: Look | null;
  /** Each mode's play route, and an optional hook on the button's click (the lab cancels it). */
  playHref: (mode: GameMode) => string;
  onPlay?: (mode: GameMode, event: MouseEvent<HTMLAnchorElement>) => void;
  /** Opens the stats, on the chosen mode's tab. */
  onStats: (mode: GameMode) => void;
  onLocale: (locale: Locale) => void;
  localePending?: boolean;
  /** Chooses a character: the arrows by the adventurer, tapping it, or the roster. */
  onLook: (id: LookId) => void;
  /** A pointer or focus reached the look controls (the home starts loading the looks' art). */
  onLookIntent?: () => void;
  /** The roster button and sheet (step 28's choice, L9); the picker lab turns it off for its other options. */
  roster?: boolean;
  /** Something under the scene (the picker lab's portrait strip). */
  belowScene?: (wide: boolean) => ReactNode;
  /** The name plate's style: the game's is the scroll (L10); the name-plate lab compares the others. */
  plate?: PlateStyle;
}

export function HomeScreen({ puzzleNumber, modes, locale, dict, reduced, look, playHref, onPlay, onStats, onLocale, localePending = false, lookId, onLook, onLookIntent, roster = true, belowScene, plate }: HomeScreenProps) {
  const box = useViewportBox();
  const wide = box.width >= GAME_CONFIG.ui.wideLayoutFromPx;
  const [picked, setPicked] = useState<GameMode | null>(null);
  const mode = picked ?? firstOpenMode(modes);
  const hard = mode === "hardcore";
  const [sheet, setSheet] = useState(false);
  // Changes made on this page: each shows the name plate and is announced (a first visit, or a reload, says nothing).
  const [changes, setChanges] = useState(0);
  const choose = (id: LookId) => {
    if (id === lookId) return;
    onLook(id);
    setChanges((n) => n + 1);
  };
  const words = dict.character.looks[lookId];
  const fit = wide ? H.scenePixel.wide : H.scenePixel.phone;
  const p = fitPixel(CAMP.width, CAMP.height, box.width - fit.reserveWidthPx, box.height - fit.reserveHeightPx, fit.min, fit.max);
  const sceneWidth = CAMP.width * p;
  // Centred on a whole pixel: `mx-auto` puts the column half a pixel off whenever the free width is odd, which blurs
  // the pixel font and the sprites drawn as HTML.
  const { rootRef, sceneRef, shift } = useWholePixelTop();
  const column: CSSProperties = { width: sceneWidth, maxWidth: "100%", marginLeft: `round(down, calc((100% - ${sceneWidth}px) / 2), 1px)`, translate: `0 ${shift}px` };
  const sceneIn = entrance("fade", H.sceneFadeAtMs, H.sceneFadeMs, reduced);
  const pickerIn = entrance("rise", H.pickerRiseAtMs, H.pickerRiseMs, reduced);

  return (
    <div ref={rootRef} className="flex min-h-full flex-1 flex-col px-3 pt-2 pb-3 text-white" style={{ background: HOME_PAGE_BG }} data-testid="home" data-wide={wide} data-pixel={p}>
      <div className={wide ? "my-auto" : "contents"}>
        <header className="mb-2 flex items-center justify-end gap-2" style={column}>
          {roster && <RosterButton look={look} dict={dict} wide={wide} onOpen={() => setSheet(true)} />}
          <button
            type="button"
            onClick={() => onStats(mode)}
            aria-label={wide ? undefined : dict.home.stats}
            aria-haspopup="dialog"
            className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-sm bg-white/10 text-xs font-semibold text-white/85 hover:bg-white/15 hover:text-white focus-visible:outline-2 focus-visible:outline-white ${wide ? "px-3" : "w-10"}`}
            data-testid="home-stats"
          >
            <StatsIcon />
            {wide && <span>{dict.home.stats}</span>}
          </button>
          <LangSwitch locale={locale} label={dict.common.language} onChoose={onLocale} pending={localePending} />
        </header>
        <div ref={sceneRef} className={sceneIn.className} style={{ ...sceneIn.style, ...column }}>
          <CampScene pixel={p} hardcore={hard} flag={flagOf(modes[mode])} reduced={reduced} look={look} label={hard ? dict.home.campLabelRed : dict.home.campLabel} road="bend" moon={HOME_SCENE.moon} stars={HOME_SCENE.stars} sky={HOME_SCENE.sky}>
            <h1 className="absolute" style={{ left: LOGO_AT.x * p, top: LOGO_AT.y * p }} data-testid="home-title">
              <span className="sr-only">Loot Drop</span>
              <LogoSprite pixel={p} />
            </h1>
            <Signpost p={p} puzzle={format(dict.home.puzzleNumber, { number: puzzleNumber })} next={dict.home.signNext} />
            {look && (
              <>
                <LookControls p={p} lookId={lookId} dict={dict} onLook={(step) => choose(stepLook(lookId, step))} onIntent={onLookIntent} />
                <NamePlate p={p} name={words.name} look={look} changes={changes} reduced={reduced} plate={plate} />
              </>
            )}
          </CampScene>
        </div>
        {belowScene && <div style={column}>{belowScene(wide)}</div>}
        <div className={`${wide ? "mt-4" : "mt-2"} ${pickerIn.className}`} style={{ ...pickerIn.style, ...column }}>
          <ModePicker modes={modes} mode={mode} onMode={setPicked} wide={wide} locale={locale} dict={dict} reduced={reduced} playHref={playHref} onPlay={onPlay} />
        </div>
      </div>
      <SiteFooter dict={dict} className={`${wide ? "" : "mt-auto "}pt-4 text-xs text-white/60`} />
      {roster && <RosterSheet open={sheet} onClose={() => setSheet(false)} value={lookId} onChoose={choose} dict={dict} wide={wide} />}
      <p className="sr-only" aria-live="polite" data-testid="home-look-announce">
        {changes > 0 ? format(dict.character.describe, { name: words.name, line: words.line }) : ""}
      </p>
    </div>
  );
}
