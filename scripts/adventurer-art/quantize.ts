/**
 * Turns snapped concept cells (snap.ts) into a first draft of a look's JSON.
 *
 *   npx tsx scripts/adventurer-art/quantize.ts scripts/adventurer-art/specs/<id>.json [--force]
 *
 * The spec (see specs/*.json) gives the look's palette, the empty-slot defaults, the cells files to read and the
 * colour rules: [conceptColour, letter, parts?]. Each pixel takes the letter of the nearest rule colour among the rules
 * allowed for its body part. The body part comes from the current adventurer's frame at the same position (the
 * nearest non-outline pixel), so the same colour can mean the hood on the head and the cape on the body:
 *
 *   hair (h i j H I J) · face (s S e) · scarf (c C d a) · torso (t T) · belt (b y) · legs (p P) · feet (k K q) ·
 *   hands (g G) · none (outside the current silhouette)
 *
 * Then it forces the rules the game depends on: hand letters exactly at the hand pixels (g, or G where the rule
 * letter is in `handShade`), and one trinket "a" (the rule pixel nearest the current amulet; the others take their
 * next-nearest rule). The result is a draft: clean it by hand, then validate and render. It never overwrites an
 * existing look unless --force.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

import { ADVENTURER_FRAMES, POSES, hex } from "./lib";

interface Spec {
  id: string;
  name: string;
  description: string;
  cells: string | string[]; // later files override earlier ones, pose by pose
  palette: Record<string, string>;
  defaults: Record<string, string>; // slot letter → palette letter
  rules: [string, string, string?][];
  handShade?: string; // rule letters that become "G" (shade) at a hand pixel
  poses?: Record<string, string>; // pose → cells file, to take one pose from another source
}

const SLOT_SHADES: Record<string, [string, string]> = {
  H: ["helm", "base"],
  I: ["helm", "light"],
  J: ["helm", "dark"],
  t: ["chestArmour", "base"],
  T: ["chestArmour", "dark"],
  g: ["gloves", "light"],
  G: ["gloves", "base"],
  k: ["boots", "base"],
  K: ["boots", "dark"],
  q: ["boots", "light"],
  a: ["trinket", "gem"],
};

const PART: Record<string, string> = {};
for (const [part, letters] of Object.entries({
  hair: "hijHIJ",
  face: "sSe",
  scarf: "cCda",
  torso: "tT",
  belt: "by",
  legs: "pP",
  feet: "kKq",
  hands: "gG",
}))
  for (const l of letters) PART[l] = part;

type Ref = { dx: number; dy: number; rows: readonly string[] };
const REF = ADVENTURER_FRAMES as unknown as Record<string, Ref>;

/** The body part at (x, y) of a reference frame: its own letter, or the nearest non-outline pixel's within 3. */
function partAt(ref: Ref, x: number, y: number) {
  for (let r = 0; r <= 3; r++) {
    let best: string | undefined;
    let bestD = Infinity;
    for (let yy = y - r; yy <= y + r; yy++)
      for (let xx = x - r; xx <= x + r; xx++) {
        const p = PART[ref.rows[yy]?.[xx] ?? "."];
        const d = Math.hypot(xx - x, yy - y);
        if (p && d < bestD) {
          best = p;
          bestD = d;
        }
      }
    if (best) return best;
  }
  return "none";
}

const dist = (a: string, b: string) => {
  const [r1, g1, b1] = hex(a);
  const [r2, g2, b2] = hex(b);
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2);
};

const specPath = process.argv[2];
if (!specPath) {
  console.error("usage: quantize.ts <spec.json> [--force]");
  process.exit(2);
}
const spec: Spec = JSON.parse(readFileSync(specPath, "utf8"));
const base = dirname(resolve(specPath));
const out = resolve("docs/adventurers", `${spec.id}.json`);
if (existsSync(out) && !process.argv.includes("--force")) {
  console.error(`${out} exists (hand-cleaned?). Pass --force to overwrite.`);
  process.exit(1);
}

const cellFrames: Record<string, { rows: string[][] }> = {};
for (const f of [spec.cells].flat()) Object.assign(cellFrames, JSON.parse(readFileSync(resolve(base, f), "utf8")).frames);
for (const [pose, f] of Object.entries(spec.poses ?? {})) cellFrames[pose] = JSON.parse(readFileSync(resolve(base, f), "utf8")).frames[pose];

const frames: Record<string, { dx: number; dy: number; rows: string[] }> = {};
const notes: string[] = [];
for (const pose of POSES) {
  const ref = REF[pose];
  const cells = cellFrames[pose];
  if (!cells) {
    notes.push(`${pose}: no cells, kept the current adventurer's frame`);
    frames[pose] = { dx: ref.dx, dy: ref.dy, rows: [...ref.rows] };
    continue;
  }
  const ranked: { letters: string[] }[][] = cells.rows.map((row, y) =>
    row.map((c, x) => {
      if (c === ".") return { letters: ["."] };
      const part = partAt(ref, x, y);
      const allowed = spec.rules.filter(([, , parts]) => !parts || parts.split(/\s+/).includes(part));
      const sorted = (allowed.length ? allowed : spec.rules).map(([col, l]) => [dist(col, c), l] as const).sort((a, b) => a[0] - b[0]);
      return { letters: [...new Set(sorted.map(([, l]) => l))] };
    }),
  );
  const grid = ranked.map((row) => row.map((c) => c.letters[0]));

  // One trinket: keep the "a" nearest the current amulet.
  const refA = ref.rows.flatMap((r, y) => [...r].map((c, x) => (c === "a" ? [x, y] : null)).filter(Boolean)) as number[][];
  const as = grid.flatMap((r, y) => r.map((c, x) => (c === "a" ? [x, y] : null)).filter(Boolean)) as number[][];
  if (as.length) {
    as.sort((p, q) => Math.hypot(p[0] - refA[0][0], p[1] - refA[0][1]) - Math.hypot(q[0] - refA[0][0], q[1] - refA[0][1]));
    for (const [x, y] of as.slice(1)) grid[y][x] = ranked[y][x].letters.find((l) => l !== "a") ?? "o";
  } else {
    // No gem colour matched: put it on the nearest body pixel (not outline, hand or another slot) to the amulet.
    const free = (c: string) => !".oegGHIJkKq".includes(c);
    let pick: number[] | undefined;
    let best = Infinity;
    grid.forEach((r, y) =>
      r.forEach((c, x) => {
        const d = Math.hypot(x - refA[0][0], y - refA[0][1]);
        if (free(c) && d < best) {
          best = d;
          pick = [x, y];
        }
      }),
    );
    if (pick) grid[pick[1]][pick[0]] = "a";
    notes.push(`${pose}: no trinket colour matched; placed "a" at ${pick} (check it)`);
  }

  // Hands exactly at the current adventurer's hand pixels.
  ref.rows.forEach((r, y) =>
    [...r].forEach((c, x) => {
      if (c === "g" || c === "G") grid[y][x] = (spec.handShade ?? "S").includes(grid[y][x]) ? "G" : "g";
    }),
  );
  frames[pose] = { dx: ref.dx, dy: ref.dy, rows: grid.map((r) => r.join("")) };
}

const slotLetters: Record<string, Record<string, { default: string; tier: string }>> = {};
for (const [letter, [slot, tier]] of Object.entries(SLOT_SHADES)) {
  slotLetters[slot] ??= {};
  slotLetters[slot][letter] = { default: spec.defaults[letter], tier };
}
const look = { id: spec.id, name: spec.name, description: spec.description, palette: spec.palette, slotLetters, frames };
writeFileSync(out, JSON.stringify(look, null, 2) + "\n");
console.log(`wrote ${out}`);
for (const n of notes) console.log(`  ${n}`);
