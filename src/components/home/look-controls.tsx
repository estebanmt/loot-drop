"use client";

import { CAMP_HERO_X, GROUND } from "@/components/scene/camp";
import { Sprite } from "@/components/scene/sprite";
import { GAME_CONFIG } from "@/config/game";
import { format } from "@/i18n/format";
import type { Dictionary } from "@/i18n";
import type { LookId } from "@/lib/character/looks";

/**
 * ◀ ▶ by the adventurer, and the adventurer itself: each turns to another character (DECISIONS L7; step 28 keeps
 * the choice). Pixel art inside the scene, at the scene's pixel size; every target is at least 44 px.
 */

/** Arrows by the adventurer at torso height, a pixel clear of the sprite (13 × 21). */
const ARROW_Y = GROUND - 13;
const ARROW_LEFT_X = CAMP_HERO_X - 5;
const ARROW_RIGHT_X = CAMP_HERO_X + 15;
const HERO_W = 13;
const HERO_H = 21;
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

export interface LookControlsProps {
  /** CSS pixels per scene pixel. */
  p: number;
  lookId: LookId;
  dict: Dictionary;
  onLook: (step: 1 | -1) => void;
  /** A pointer or focus reached the controls: a good moment to start loading the looks' art. */
  onIntent?: () => void;
}

export function LookControls({ p, lookId, dict, onLook, onIntent }: LookControlsProps) {
  const t = dict.home;
  const character = format(t.character, { name: dict.character.looks[lookId].name });
  const heroPad = Math.max(0, Math.ceil((TAP - HERO_W * p) / 2));
  const intent = onIntent && { onPointerEnter: onIntent, onFocus: onIntent, onTouchStart: onIntent };
  const arrow = (x: number, rows: readonly string[], step: 1 | -1, label: string, testid: string) => {
    const w = rows[0].length * p;
    const h = rows.length * p;
    const padX = Math.max(0, Math.ceil((TAP - w) / 2));
    const padY = Math.max(0, Math.ceil((TAP - h) / 2));
    return (
      <button
        type="button"
        onClick={() => onLook(step)}
        {...intent}
        aria-label={`${label} (${character})`}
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
      {/* Tapping the adventurer is a shortcut for the "next" arrow, for pointers only: keyboards and screen readers
          use the arrows, which name the current look. Not a button, so it isn't a second, overlapped tab stop that
          Lighthouse flags as too small a target (step 26). */}
      <div
        onClick={() => onLook(1)}
        {...intent}
        aria-hidden
        title={`${character}: ${t.nextLook}`}
        className="absolute cursor-pointer"
        style={{ left: CAMP_HERO_X * p - heroPad, top: (GROUND - HERO_H) * p, width: HERO_W * p + 2 * heroPad, height: HERO_H * p }}
        data-testid="home-change-look"
        data-look={lookId}
      />
      {arrow(ARROW_LEFT_X - 1, ARROW_LEFT, -1, t.prevLook, "home-look-prev")}
      {arrow(ARROW_RIGHT_X - 1, ARROW_RIGHT, 1, t.nextLook, "home-look-next")}
    </>
  );
}
