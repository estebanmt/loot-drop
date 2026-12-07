/**
 * Pure geometry for the room screen (PLAN.md steps 12–13): the area left above the on-screen keyboard, and the
 * whole-number pixel scale that keeps the pixel art crisp.
 */

export interface ViewportBox {
  /** Visible width and height in CSS pixels (the visual viewport: what the keyboard leaves). */
  width: number;
  height: number;
  /** How far the visual viewport is scrolled down inside the layout viewport (iOS pans the page under the keyboard). */
  offsetTop: number;
  /** Height the keyboard (or any browser UI) covers at the bottom of the layout viewport. */
  keyboard: number;
}

/** The box from `window.innerHeight` and `window.visualViewport`; without a visual viewport nothing is covered. */
export function viewportBox(
  layout: { width: number; height: number },
  visual: { width: number; height: number; offsetTop: number } | null,
): ViewportBox {
  if (!visual) return { width: layout.width, height: layout.height, offsetTop: 0, keyboard: 0 };
  const keyboard = Math.max(0, Math.round(layout.height - visual.height - visual.offsetTop));
  return { width: Math.round(visual.width), height: Math.round(visual.height), offsetTop: Math.round(visual.offsetTop), keyboard };
}

/** The keyboard counts as open when it covers more than this share of the screen (browser bars are smaller). */
export const KEYBOARD_MIN_SHARE = 0.15;

export const keyboardOpen = (box: ViewportBox, layoutHeight: number) => box.keyboard > layoutHeight * KEYBOARD_MIN_SHARE;

export type StageFit = "contain" | "cover" | "width";

/**
 * Screen pixels per sprite pixel for a scene in a box. "contain" shows the whole scene at the largest whole
 * number that fits (never below `min`); "cover" fills the box at the smallest whole number that covers it;
 * "width" spans the box's width (cropping a few columns at most) whatever its height.
 */
export function pixelScale(box: { width: number; height: number }, scene: { width: number; height: number }, fit: StageFit, min = 1): number {
  if (box.width <= 0 || box.height <= 0) return min;
  const sx = box.width / scene.width;
  const sy = box.height / scene.height;
  const raw = fit === "contain" ? Math.floor(Math.min(sx, sy)) : fit === "width" ? Math.ceil(sx) : Math.ceil(Math.max(sx, sy));
  return Math.max(min, raw);
}
