/**
 * Renders adventurer looks to PNG.
 *
 *   npx tsx scripts/adventurer-art/render.ts                     # every docs/adventurers/*.json → <id>-preview.png, + lineup.png
 *   npx tsx scripts/adventurer-art/render.ts docs/adventurers/rogue.json [--out dir]
 *   npx tsx scripts/adventurer-art/render.ts --lineup            # docs/adventurers/lineup.png only
 *   npx tsx scripts/adventurer-art/render.ts --ref [look.json]   # pose reference sheets for image generation
 *
 * The preview has the layout of docs/adventurer-sprites-preview.png: 6×, cells of 40 × 36 sprite pixels with the box
 * at (13, 13). Columns: idle, walk, reach, strike, crouch, victory, kneel, fallen. Rows: plain, full Common, full
 * Legendary, mixed tiers. Gear is the shared GEAR sprites at GEAR_AT.
 */
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { basename, dirname, join } from "node:path";

import { Canvas, MIXED_LOADOUT, POSES, drawPose, fullLoadout, loadLook, writePng, type Loadout, type Look } from "./lib";

const DIR = "docs/adventurers";
const BG = "#2a2438";
const SCALE = 6;
const CELL = { w: 40, h: 36 };
const BOX = { x: 13, y: 13 };
const ROWS: Loadout[] = [{}, fullLoadout("common"), fullLoadout("legendary"), MIXED_LOADOUT];

export function preview(look: Look) {
  const c = new Canvas(CELL.w * POSES.length * SCALE, CELL.h * ROWS.length * SCALE, BG);
  ROWS.forEach((loadout, r) =>
    POSES.forEach((pose, i) => {
      if (look.frames[pose]) drawPose(c, look, pose, loadout, i * CELL.w + BOX.x, r * CELL.h + BOX.y, SCALE);
    }),
  );
  return c;
}

/** Every look's plain idle side by side (6×), plus the 1× silhouettes underneath. */
export function lineup(looks: Look[]) {
  const cw = 19;
  const c = new Canvas(cw * looks.length * SCALE, (27 + 4) * SCALE, BG);
  looks.forEach((look, i) => drawPose(c, look, "idle", {}, i * cw + 3, 3, SCALE));
  // 1× row: draw at scale 1 into the bottom strip
  const y1 = 27 * SCALE + 2;
  looks.forEach((look, i) => {
    const f = look.frames.idle;
    const one = new Canvas(13, 21);
    drawPose(one, look, "idle", {}, 0, 0, 1);
    for (let y = 0; y < 21; y++)
      for (let x = 0; x < 13; x++) {
        if (f.rows[y]?.[x] === "." || f.rows[y]?.[x] === undefined) continue;
        const j = (y * 13 + x) * 4;
        const k = ((y1 + y) * c.width + (i * cw + 3) * SCALE + x) * 4;
        c.data.set(one.data.subarray(j, j + 4), k);
      }
  });
  return c;
}

/** Pose reference for the image model: plain look, no gear, big pixels on a flat light background. */
export function referenceSheet(look: Look, scale = 16) {
  const cw = 24;
  const c = new Canvas(cw * POSES.length * scale, 26 * scale, "#e8e6ef");
  POSES.forEach((pose, i) => drawPose(c, look, pose, {}, i * cw + 6, 3, scale));
  return c;
}

export function referenceIdle(look: Look, scale = 32) {
  const c = new Canvas(19 * scale, 25 * scale, "#e8e6ef");
  drawPose(c, look, "idle", {}, 3, 2, scale);
  return c;
}

const allLooks = () =>
  existsSync(DIR)
    ? readdirSync(DIR)
        .filter((f) => f.endsWith(".json"))
        .map((f) => join(DIR, f))
    : [];

const args = process.argv.slice(2);
const outIdx = args.indexOf("--out");
const out = outIdx >= 0 ? args[outIdx + 1] : undefined;
const files = args.filter((a, i) => !a.startsWith("--") && (outIdx < 0 || i !== outIdx + 1));
const done: string[] = [];

if (args.includes("--ref")) {
  const look = loadLook(files[0] ?? "docs/adventurer-sprites.json");
  const dir = out ?? join(DIR, "source");
  mkdirSync(dir, { recursive: true });
  const id = look.id;
  writePng(join(dir, `ref-${id}-poses.png`), referenceSheet(look));
  writePng(join(dir, `ref-${id}-idle.png`), referenceIdle(look));
  done.push(join(dir, `ref-${id}-poses.png`), join(dir, `ref-${id}-idle.png`));
} else {
  const lookFiles = files.length ? files : args.includes("--lineup") ? [] : allLooks();
  for (const file of lookFiles) {
    const look = loadLook(file);
    const dir = out ?? (file.replace(/\\/g, "/").startsWith(DIR) ? dirname(file) : DIR);
    mkdirSync(dir, { recursive: true });
    const path = join(dir, `${look.id === "adventurer" ? basename(file, ".json") : look.id}-preview.png`);
    writePng(path, preview(look));
    done.push(path);
  }
  if (!files.length) {
    const looks = [loadLook("docs/adventurer-sprites.json"), ...allLooks().map(loadLook)];
    mkdirSync(out ?? DIR, { recursive: true });
    const path = join(out ?? DIR, "lineup.png");
    writePng(path, lineup(looks));
    done.push(`${path}  (${looks.map((l) => l.id).join(", ")})`);
  }
}
for (const d of done) console.log(`wrote ${d}`);
