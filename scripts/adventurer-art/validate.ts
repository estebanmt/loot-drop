/**
 * Checks adventurer looks against the hard rules of docs/ADVENTURER_LOOKS_BRIEF.md.
 *
 *   npx tsx scripts/adventurer-art/validate.ts                 # every docs/adventurers/*.json + the current adventurer
 *   npx tsx scripts/adventurer-art/validate.ts docs/adventurers/rogue.json
 *   npx tsx scripts/adventurer-art/validate.ts --quiet ...     # failures and warnings only, no count tables
 *
 * Exits non-zero if any file fails. Warnings never fail.
 */
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

import {
  ADVENTURER_FRAMES,
  POSES,
  SLOT_LETTERS,
  TIER_COLORS,
  TIERS,
  fullLoadout,
  loadLook,
  rgbDistance,
  wornPalette,
  type Look,
} from "./lib";

const INK = "#14101f";
const MIN_SHARE = 0.7;
const TIER_DISTANCE = 60;
const MAX_LETTERS = 24;

/** Rule 1: rightmost opaque box x and top opaque box y per frame ("eq" = exactly, otherwise a bound). */
const EXTENTS: Record<string, { right: [number, "eq" | "le"]; top: [number, "eq" | "ge"] }> = {
  idle: { right: [12, "eq"], top: [0, "eq"] },
  walk: { right: [14, "le"], top: [0, "ge"] },
  reach: { right: [16, "eq"], top: [2, "ge"] },
  strike: { right: [17, "le"], top: [0, "ge"] },
  crouch: { right: [12, "le"], top: [3, "ge"] },
  victory: { right: [15, "le"], top: [0, "ge"] },
  kneel: { right: [12, "le"], top: [4, "ge"] },
  fallen: { right: [14, "le"], top: [12, "ge"] },
};

type Ref = { dx: number; dy: number; rows: readonly string[] };
const REF = ADVENTURER_FRAMES as unknown as Record<string, Ref>;
const SLOT_OF: Record<string, string> = {};
for (const [slot, letters] of Object.entries(SLOT_LETTERS)) for (const l of Object.keys(letters)) SLOT_OF[l] = slot;

const count = (rows: readonly string[], letters: string) => [...rows.join("")].filter((c) => letters.includes(c)).length;

/** Box coordinates "x,y" of every pixel of the given letters. */
function cells(f: Ref, letters: string) {
  const out: string[] = [];
  f.rows.forEach((row, y) => [...row].forEach((c, x) => letters.includes(c) && out.push(`${x + f.dx},${y + f.dy}`)));
  return out;
}

interface Report {
  errors: string[];
  warnings: string[];
  tables: string[];
}

export function validate(look: Look, isReference = false): Report {
  const errors: string[] = [];
  const warnings: string[] = [];
  const tables: string[] = [];
  const err = (m: string) => errors.push(m);

  if (!isReference) {
    if (!look.id || !/^[a-z][a-z0-9-]*$/.test(look.id)) err(`id "${look.id}" missing or not kebab-case`);
    if (!look.name) err("name missing");
  }

  // ---- Palette (rule 5) ----
  const pal = look.palette;
  if (pal.o !== INK) err(`palette "o" is ${pal.o ?? "missing"}, must be ${INK}`);
  if ("." in pal) err(`palette must not define "."`);
  for (const [k, v] of Object.entries(pal)) {
    if ([...k].length !== 1) err(`palette key "${k}" is not a single character`);
    if (!/^#[0-9a-f]{6}$/i.test(v)) err(`palette "${k}" = "${v}" is not #rrggbb`);
  }
  if (Object.keys(pal).length > MAX_LETTERS) warnings.push(`palette has ${Object.keys(pal).length} letters (over ${MAX_LETTERS})`);

  // ---- Slot letters (rule 4) ----
  const wantSlots = Object.keys(SLOT_LETTERS);
  const gotSlots = Object.keys(look.slotLetters);
  for (const s of wantSlots) if (!gotSlots.includes(s)) err(`slotLetters.${s} missing`);
  for (const s of gotSlots) if (!wantSlots.includes(s)) err(`slotLetters.${s} is not a slot`);
  for (const [slot, letters] of Object.entries(SLOT_LETTERS)) {
    const got = look.slotLetters[slot] ?? {};
    const want = letters as Record<string, { tier: string }>;
    for (const l of Object.keys(want)) {
      if (!got[l]) err(`slotLetters.${slot}.${l} missing`);
      else if (got[l].tier !== want[l].tier) err(`slotLetters.${slot}.${l} tier "${got[l].tier}", must be "${want[l].tier}"`);
    }
    for (const [l, { default: d }] of Object.entries(got)) {
      if (!want[l]) err(`slotLetters.${slot}.${l} is not one of ${Object.keys(want).join(" ")}`);
      if (!pal[d]) err(`slotLetters.${slot}.${l} default "${d}" not in palette`);
      else {
        for (const tier of TIERS) {
          for (const [shade, tc] of Object.entries(TIER_COLORS[tier])) {
            const dist = rgbDistance(pal[d], tc);
            if (dist < TIER_DISTANCE)
              warnings.push(`empty ${slot} "${l}" (${pal[d]}) is ${dist.toFixed(0)} from ${tier}.${shade} (${tc})`);
          }
        }
      }
    }
  }

  // ---- Frames (rules 1-3) ----
  const gotPoses = Object.keys(look.frames);
  for (const p of POSES) if (!gotPoses.includes(p)) err(`frame ${p} missing`);
  for (const p of gotPoses) if (!(POSES as readonly string[]).includes(p)) err(`frame "${p}" is not a pose`);

  const palettes = [wornPalette(look), ...TIERS.map((t) => wornPalette(look, fullLoadout(t)))];
  const countRows: string[] = [];

  for (const pose of POSES) {
    const f = look.frames[pose];
    const ref = REF[pose];
    if (!f) continue;
    const w = ref.rows[0].length;
    const h = ref.rows.length;
    const at = `${pose}:`;
    if (f.dx !== ref.dx || f.dy !== ref.dy) err(`${at} dx,dy = ${f.dx},${f.dy}, must be ${ref.dx},${ref.dy}`);
    if (f.rows.length !== h) err(`${at} ${f.rows.length} rows, must be ${h}`);
    f.rows.forEach((r, y) => r.length !== w && err(`${at} row ${y} is ${r.length} wide, must be ${w}`));
    if (f.dy + f.rows.length !== 21) err(`${at} dy + height = ${f.dy + f.rows.length}, must be 21`);
    if (errors.some((e) => e.startsWith(at))) continue; // geometry wrong: the rest would only add noise

    // Rule 1 extents and the floor
    const opaque = (c: string) => c !== ".";
    if (![...f.rows[h - 1]].some(opaque)) err(`${at} bottom row has no opaque pixel (floating)`);
    let right = -Infinity;
    let top = Infinity;
    f.rows.forEach((r, y) =>
      [...r].forEach((c, x) => {
        if (!opaque(c)) return;
        right = Math.max(right, x + f.dx);
        top = Math.min(top, y + f.dy);
      }),
    );
    const ex = EXTENTS[pose];
    const [rv, rk] = ex.right;
    const [tv, tk] = ex.top;
    if (rk === "eq" ? right !== rv : right > rv) err(`${at} rightmost opaque box x = ${right}, must be ${rk === "eq" ? "" : "≤ "}${rv}`);
    if (tk === "eq" ? top !== tv : top < tv) err(`${at} top opaque box y = ${top}, must be ${tk === "eq" ? "" : "≥ "}${tv}`);

    // Rule 3 hands
    const want = new Set(cells(ref, "gG"));
    const got = new Set(cells(f, "gG"));
    const missing = [...want].filter((c) => !got.has(c));
    const extra = [...got].filter((c) => !want.has(c));
    if (missing.length) err(`${at} hand pixels missing at ${missing.join(" ")}`);
    if (extra.length) err(`${at} hand pixels where none belong at ${extra.join(" ")}`);

    // Rule 4 counts
    const a = count(f.rows, "a");
    if (a !== 1) err(`${at} ${a} trinket "a" pixels, must be exactly 1`);
    const parts: string[] = [];
    for (const [slot, letters] of [
      ["helm", "HIJ"],
      ["chestArmour", "tT"],
      ["boots", "kKq"],
    ] as const) {
      const n = count(f.rows, letters);
      const r = count(ref.rows, letters);
      const min = Math.ceil(r * MIN_SHARE);
      const ok = n >= min;
      if (!ok) err(`${at} ${slot} has ${n} pixels, needs ≥ ${min} (70 % of the current ${r})`);
      parts.push(`${slot} ${String(n).padStart(2)}/${String(r).padStart(2)}${ok ? "  " : " ✗"}`);
    }
    parts.push(`trinket ${a}`);
    countRows.push(`  ${pose.padEnd(8)} ${parts.join("  ")}`);

    // Rule 5 colours: every letter coloured with no loot and with each full loadout
    for (const ch of new Set(f.rows.join(""))) {
      if (ch === ".") continue;
      if (palettes.some((p) => !p[ch])) err(`${at} "${ch}" has no colour${pal[ch] ? " with some loadout" : ""}`);
    }

    // Warning: opaque non-outline pixels touching transparency (the floor below the bottom row doesn't count)
    const open: string[] = [];
    const px = (x: number, y: number) => (y >= h ? "o" : x < 0 || x >= w || y < 0 ? "." : f.rows[y][x]);
    f.rows.forEach((r, y) =>
      [...r].forEach((c, x) => {
        if (c === "." || c === "o") return;
        if ([px(x - 1, y), px(x + 1, y), px(x, y - 1), px(x, y + 1)].includes(".")) open.push(`${x + f.dx},${y + f.dy}`);
      }),
    );
    if (open.length) warnings.push(`${at} open outline (box x,y) at ${open.join(" ")}`);
  }
  tables.push("  pixels (this look / current adventurer):", ...countRows);
  return { errors, warnings, tables };
}

// ---------- CLI ----------
const args = process.argv.slice(2);
const quiet = args.includes("--quiet");
let files = args.filter((a) => !a.startsWith("--"));
if (!files.length) {
  const dir = "docs/adventurers";
  files = ["docs/adventurer-sprites.json"];
  if (existsSync(dir)) files.push(...readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => join(dir, f)));
}

let failed = 0;
for (const file of files) {
  const isRef = file.replace(/\\/g, "/").endsWith("docs/adventurer-sprites.json");
  let report: Report;
  try {
    report = validate(loadLook(file), isRef);
  } catch (e) {
    report = { errors: [`could not read: ${(e as Error).message}`], warnings: [], tables: [] };
  }
  const ok = report.errors.length === 0;
  if (!ok) failed++;
  console.log(`\n${ok ? "PASS" : "FAIL"}  ${file}  (${report.errors.length} errors, ${report.warnings.length} warnings)`);
  for (const e of report.errors) console.log(`  ✗ ${e}`);
  for (const w of report.warnings) console.log(`  ! ${w}`);
  if (!quiet) for (const t of report.tables) console.log(t);
}
console.log(`\n${files.length - failed}/${files.length} passed`);
process.exit(failed ? 1 : 0);
