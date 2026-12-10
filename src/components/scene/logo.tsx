import { Sprite } from "@/components/scene/sprite";

/**
 * The home's logo (DECISIONS L7): "Loot Drop" as pixel art, drawn on the camp scene's grid (one logo pixel = one scene pixel). The
 * letters are Jersey 10's glyphs (SIL Open Font License), traced from the font's outlines and set tighter than the
 * font sets them. Each letter gets a light top edge, gold fading to orange, a
 * brown drop one pixel down and right, and a dark outline around the lot.
 */

/** Rows from the capitals' top (font y 9) to the descender's bottom (font y -2); `#` is ink. */
const GLYPHS: Record<string, readonly string[]> = {
  L: ["##...", "##...", "##...", "##...", "##...", "##...", "##...", "##...", "#####", "#####", ".....", "....."],
  o: [".......", ".......", ".#####.", "#######", "##...##", "##...##", "##...##", "##...##", "#######", ".#####.", ".......", "......."],
  t: ["..#..", ".##..", ".##..", "#####", "#####", ".##..", ".##..", ".##..", ".####", "..###", ".....", "....."],
  D: ["######.", "#######", "##..###", "##...##", "##...##", "##...##", "##...##", "##..###", "#######", "######.", ".......", "......."],
  r: ["......", "......", "##.##.", "######", "###.#.", "##....", "##....", "##....", "##....", "##....", "......", "......"],
  p: [".......", ".......", "##.###.", "#######", "##...##", "##...##", "##...##", "##...##", "#######", "######.", "##.....", "##....."],
};


const ROWS = 12;
/** Letters, one font pixel apart; a word space of six (the outline and the drop fill part of it). */
const TEXT = ["L", "o", "o", "t", " ", "D", "r", "o", "p"];
const LETTER_GAP = 1;
const WORD_GAP = 6;

const PALETTE = {
  k: "#120a06", // outline
  s: "#7a2c16", // drop
  h: "#fff1b8", // top edge
  g: "#f4c34f", // gold
  G: "#e69a35", // orange, lower half
} as const;

function buildLogo(): string[] {
  // Lay the glyphs out on a grid with a one-pixel margin for the outline (and one more right and below for the drop).
  const pieces: { rows: readonly string[]; x: number }[] = [];
  let x = 0;
  TEXT.forEach((ch, i) => {
    if (ch === " ") {
      x += WORD_GAP - LETTER_GAP;
      return;
    }
    const rows = GLYPHS[ch];
    pieces.push({ rows, x });
    x += rows[0].length + (i < TEXT.length - 1 ? LETTER_GAP : 0);
  });
  const width = x + 3;
  const height = ROWS + 3;
  const grid: string[][] = Array.from({ length: height }, () => Array<string>(width).fill("."));
  const ink = (cx: number, cy: number) => grid[cy]?.[cx] !== undefined && grid[cy][cx] !== "." && grid[cy][cx] !== "s" && grid[cy][cx] !== "k";

  for (const { rows, x: px } of pieces) {
    rows.forEach((row, ry) => {
      [...row].forEach((c, rx) => {
        if (c === ".") return;
        grid[ry + 1][px + rx + 1] = ry < 6 ? "g" : "G";
      });
    });
  }
  // Light top edge on the letters.
  for (let cy = 1; cy < height; cy++) for (let cx = 0; cx < width; cx++) if ((grid[cy][cx] === "g" || grid[cy][cx] === "G") && !ink(cx, cy - 1)) grid[cy][cx] = "h";
  // The drop: one pixel down and right of the ink.
  const inked = grid.map((row, cy) => row.map((_, cx) => ink(cx, cy)));
  for (let cy = 0; cy < height; cy++) for (let cx = 0; cx < width; cx++) if (!inked[cy][cx] && inked[cy - 1]?.[cx - 1]) grid[cy][cx] = "s";
  // The outline: every empty pixel next to ink or drop, corners included.
  const solid = grid.map((row) => row.map((c) => c !== "."));
  for (let cy = 0; cy < height; cy++) {
    for (let cx = 0; cx < width; cx++) {
      if (solid[cy][cx]) continue;
      let near = false;
      for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1 && !near; dx++) if (solid[cy + dy]?.[cx + dx]) near = true;
      if (near) grid[cy][cx] = "k";
    }
  }
  return grid.map((row) => row.join(""));
}

const LOGO_ROWS = buildLogo();
export const LOGO_SIZE = { width: LOGO_ROWS[0].length, height: LOGO_ROWS.length } as const;

/** The logo at `pixel` CSS pixels per logo pixel; decorative (the page's heading carries the name). */
export function LogoSprite({ pixel }: { pixel: number }) {
  return (
    <svg viewBox={`0 0 ${LOGO_SIZE.width} ${LOGO_SIZE.height}`} width={LOGO_SIZE.width * pixel} height={LOGO_SIZE.height * pixel} shapeRendering="crispEdges" aria-hidden className="block">
      <Sprite rows={LOGO_ROWS} palette={PALETTE} />
    </svg>
  );
}
