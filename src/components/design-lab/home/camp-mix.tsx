"use client";

import { HomeScreen } from "@/components/home/home-screen";
import { CAMP_HERO_X, GROUND } from "@/components/scene/camp";
import { Sprite } from "@/components/scene/sprite";
import { GAME_CONFIG } from "@/config/game";
import { format } from "@/i18n";

import { useHomeActions, useHomeView, type HomeProps } from "./shared";

/**
 * H · Camp by the castle, G's scene with F's tabs (chosen, DECISIONS L7). Since step 21 this is the game's own home
 * (`HomeScreen`, `src/components/home/home-screen.tsx`) drawing the lab's sample, so the lab and the game can't drift
 * apart. The lab adds step 28's look controls over the scene (◀ ▶ by the adventurer, and tapping the adventurer),
 * which the game leaves out until step 28. Its buttons stay in the lab: a mode's button shows where it would go, and
 * the stats open the game's modal with this browser's history.
 */

/** Arrows by the adventurer at torso height, a pixel clear of the sprite (13 × 21). */
const ARROW_Y = GROUND - 13;
const ARROW_LEFT_X = CAMP_HERO_X - 5;
const ARROW_RIGHT_X = CAMP_HERO_X + 15;
const TAP = GAME_CONFIG.home.minTapPx;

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

/** ◀ ▶ by the adventurer, and the adventurer itself: each changes the look (step 28's picker; the lab cycles them). */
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

export function CampMixHome(props: HomeProps) {
  const { s, locale, reduced, look } = props;
  const v = useHomeView(props);
  const { play, stats, setLocale } = useHomeActions();
  return (
    <HomeScreen
      puzzleNumber={s.puzzleNumber}
      modes={s.modes}
      locale={locale}
      dict={v.dict}
      reduced={reduced}
      look={look}
      playHref={(mode) => `/play/${mode}`}
      onPlay={(mode, e) => {
        e.preventDefault();
        play(mode);
      }}
      onStats={() => stats()}
      onLocale={setLocale}
      sceneOverlay={(p) => <LookControls p={p} lookName={look.name} copy={v.copy} />}
    />
  );
}
