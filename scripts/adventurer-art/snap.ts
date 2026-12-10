/**
 * Snaps an image-generation concept onto the adventurer's frame grids.
 *
 *   npx tsx scripts/adventurer-art/snap.ts <concept> <out.json> [--kind poses|idle]
 *
 * The concept must be a redraw of a reference made by `render.ts --ref`: `poses` = ref-adventurer-poses.png (8 poses,
 * 24 sprite px apart, box at (6, 3), 16×), `idle` = ref-adventurer-idle.png (box at (3, 2), 32×). Image models
 * return the reference stretched to their own size, so each frame cell maps to a rectangle of the concept. For each
 * pose the tool searches a small offset that makes the cells flattest (the model drifts a little), then takes the
 * median colour of each cell's centre. Pixels close to the flat background become ".".
 *
 * Output: { pose: { dx, dy, rows: [["#rrggbb" | ".", ...], ...] } } plus a colour summary, for `quantize.ts`.
 * Decodes the image with Playwright's Chromium (already a dev dependency), so JPEG and PNG both work.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { extname } from "node:path";

import { chromium } from "@playwright/test";

import { ADVENTURER_FRAMES, POSES } from "./lib";

const REF_W = { poses: 3072, idle: 608 };
const REF_H = { poses: 416, idle: 800 };
const LAYOUT = {
  poses: { scale: 16, box: (i: number) => [i * 24 + 6, 3] as const },
  idle: { scale: 32, box: () => [3, 2] as const },
};
const BG = [0xe8, 0xe6, 0xef];

async function decode(path: string) {
  const mime = extname(path).toLowerCase() === ".png" ? "image/png" : "image/jpeg";
  const url = `data:${mime};base64,${readFileSync(path).toString("base64")}`;
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const out = await page.evaluate(async (src) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      const c = document.createElement("canvas");
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const ctx = c.getContext("2d")!;
      ctx.drawImage(img, 0, 0);
      const d = ctx.getImageData(0, 0, c.width, c.height).data;
      let s = "";
      const chunk = 0x8000;
      for (let i = 0; i < d.length; i += chunk) s += String.fromCharCode(...d.subarray(i, i + chunk));
      return { w: c.width, h: c.height, b64: btoa(s) };
    }, url);
    return { width: out.w, height: out.h, data: Buffer.from(out.b64, "base64") };
  } finally {
    await browser.close();
  }
}

type Img = Awaited<ReturnType<typeof decode>>;
const rgbAt = (im: Img, x: number, y: number) => {
  const i = (Math.min(im.height - 1, Math.max(0, y)) * im.width + Math.min(im.width - 1, Math.max(0, x))) * 4;
  return [im.data[i], im.data[i + 1], im.data[i + 2]];
};
const median = (v: number[]) => v.sort((a, b) => a - b)[v.length >> 1];
const toHex = (c: number[]) => "#" + c.map((n) => n.toString(16).padStart(2, "0")).join("");
const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Samples the centre of one cell; returns the median colour and the spread (low = flat). */
function sampleCell(im: Img, x0: number, y0: number, cw: number, ch: number) {
  const rs: number[] = [];
  const gs: number[] = [];
  const bs: number[] = [];
  const mx = cw * 0.25;
  const my = ch * 0.25;
  for (let y = Math.round(y0 + my); y < y0 + ch - my; y += 2)
    for (let x = Math.round(x0 + mx); x < x0 + cw - mx; x += 2) {
      const [r, g, b] = rgbAt(im, x, y);
      rs.push(r);
      gs.push(g);
      bs.push(b);
    }
  const m = [median([...rs]), median([...gs]), median([...bs])];
  let spread = 0;
  for (let i = 0; i < rs.length; i++) spread += dist([rs[i], gs[i], bs[i]], m);
  return { color: m, spread: spread / rs.length };
}

function snapPose(im: Img, kind: "poses" | "idle", index: number, pose: string) {
  const ref = ADVENTURER_FRAMES[pose as keyof typeof ADVENTURER_FRAMES];
  const w = ref.rows[0].length;
  const h = ref.rows.length;
  const L = LAYOUT[kind];
  const sx = (im.width / REF_W[kind]) * L.scale;
  const sy = (im.height / REF_H[kind]) * L.scale;
  const [bx, by] = L.box(index);
  const left = (bx + ref.dx) * sx;
  const top = (by + ref.dy) * sy;
  // Search a small offset (in concept pixels) that minimises the cells' spread.
  let best = { ox: 0, oy: 0, cost: Infinity };
  const step = Math.max(1, Math.round(sx / 8));
  for (let oy = -Math.round(sy / 2); oy <= Math.round(sy / 2); oy += step)
    for (let ox = -Math.round(sx / 2); ox <= Math.round(sx / 2); ox += step) {
      let cost = 0;
      for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) cost += sampleCell(im, left + ox + x * sx, top + oy + y * sy, sx, sy).spread;
      if (cost < best.cost) best = { ox, oy, cost };
    }
  const grid = (cx: number, cy: number) => {
    const rows: string[][] = [];
    for (let y = 0; y < h; y++) {
      const row: string[] = [];
      for (let x = 0; x < w; x++) {
        const { color } = sampleCell(im, left + best.ox + (x + cx) * sx, top + best.oy + (y + cy) * sy, sx, sy);
        row.push(dist(color, BG) < 28 ? "." : toHex(color));
      }
      rows.push(row);
    }
    return rows;
  };
  // Whole-cell shift: the one whose silhouette overlaps the reference's best (intersection over union).
  let pick = { cx: 0, cy: 0, iou: -1, rows: [] as string[][] };
  for (let cy = -1; cy <= 1; cy++)
    for (let cx = -2; cx <= 2; cx++) {
      const rows = grid(cx, cy);
      let inter = 0;
      let union = 0;
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const a = rows[y][x] !== ".";
          const b = ref.rows[y][x] !== ".";
          if (a && b) inter++;
          if (a || b) union++;
        }
      const iou = inter / union - (Math.abs(cx) + Math.abs(cy)) * 0.005;
      if (iou > pick.iou) pick = { cx, cy, iou, rows };
    }
  return { dx: ref.dx, dy: ref.dy, offset: [best.ox, best.oy], cells: [pick.cx, pick.cy], iou: +pick.iou.toFixed(3), rows: pick.rows };
}

const [input, output] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const kindArg = process.argv.indexOf("--kind");
const kind = (kindArg >= 0 ? process.argv[kindArg + 1] : input?.includes("idle") ? "idle" : "poses") as "poses" | "idle";
if (!input || !output) {
  console.error("usage: snap.ts <concept> <out.json> [--kind poses|idle]");
  process.exit(2);
}
void (async () => {
const im = await decode(input);
const poses = kind === "idle" ? ["idle"] : POSES;
const frames: Record<string, ReturnType<typeof snapPose>> = {};
poses.forEach((p, i) => (frames[p] = snapPose(im, kind, i, p)));
writeFileSync(output, JSON.stringify({ source: input, kind, size: [im.width, im.height], frames }, null, 1));
console.log(`${input} (${im.width}×${im.height}, ${kind}) → ${output}`);
for (const [p, f] of Object.entries(frames)) console.log(`  ${p.padEnd(8)} offset ${f.offset.join(",")} px, shift ${f.cells.join(",")} cells, overlap ${f.iou}`);
})();
