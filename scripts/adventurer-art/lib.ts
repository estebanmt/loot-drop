/**
 * Shared helpers for the adventurer-look tools: loading a look, the worn palette, composing a pose with gear and
 * writing PNGs (no dependencies: zlib + a CRC table).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

import {
  ADVENTURER_FRAMES,
  GEAR,
  GEAR_AT,
  SLOT_LETTERS,
  type FramePose,
  type WornSlot,
} from "../../src/components/scene/adventurer-frames";
import { ROOM_COLORS, TIER_COLORS } from "../../src/components/scene/colors";

export type Tier = keyof typeof TIER_COLORS;
export type Shade = "base" | "light" | "dark" | "gem";
export type Palette = Record<string, string>;
export type Loadout = Partial<Record<WornSlot | "weapon" | "offHand", Tier>>;

export const POSES: readonly FramePose[] = ["idle", "walk", "reach", "strike", "crouch", "victory", "kneel", "fallen"];
export const TIERS = Object.keys(TIER_COLORS) as Tier[];
export const SLOTS = Object.keys(SLOT_LETTERS) as WornSlot[];
export { ADVENTURER_FRAMES, GEAR, GEAR_AT, ROOM_COLORS, SLOT_LETTERS, TIER_COLORS };

export interface LookFrame {
  dx: number;
  dy: number;
  rows: string[];
}

export interface Look {
  id: string;
  name: string;
  description?: string;
  palette: Palette;
  slotLetters: Record<string, Record<string, { default: string; tier: Shade }>>;
  frames: Record<string, LookFrame>;
}

/** Reads a look JSON, or `docs/adventurer-sprites.json` (the current adventurer: extra keys are ignored). */
export function loadLook(path: string): Look {
  const raw = JSON.parse(readFileSync(path, "utf8").replace(/^﻿/, ""));
  const slotLetters: Look["slotLetters"] = {};
  for (const [slot, letters] of Object.entries(raw.slotLetters ?? {})) {
    if (slot === "note") continue;
    slotLetters[slot] = letters as Look["slotLetters"][string];
  }
  const frames: Look["frames"] = {};
  for (const [pose, f] of Object.entries(raw.frames ?? {}) as [string, LookFrame][]) {
    frames[pose] = { dx: f.dx, dy: f.dy, rows: f.rows };
  }
  return {
    id: raw.id ?? "adventurer",
    name: raw.name ?? "Aventurero",
    description: raw.description,
    palette: raw.palette ?? {},
    slotLetters,
    frames,
  };
}

/** The look's colours for a loadout: each slot letter at its tier colour, or its default's colour when empty. */
export function wornPalette(look: Look, loadout: Loadout = {}): Palette {
  const p: Palette = { ...look.palette };
  for (const [slot, letters] of Object.entries(look.slotLetters)) {
    const tier = loadout[slot as WornSlot];
    for (const [letter, { default: from, tier: shade }] of Object.entries(letters)) {
      p[letter] = tier ? TIER_COLORS[tier][shade] : look.palette[from];
    }
  }
  return p;
}

export const gearPalette = (tier: Tier): Palette => {
  const c = TIER_COLORS[tier];
  return { l: c.light, m: c.base, d: c.dark, g: c.gem, r: "#6b3f1d", o: ROOM_COLORS.ink };
};

export const fullLoadout = (tier: Tier): Loadout => ({
  helm: tier,
  chestArmour: tier,
  gloves: tier,
  boots: tier,
  trinket: tier,
  weapon: tier,
  offHand: tier,
});

/** Mixed tiers, as in row 4 of docs/adventurer-sprites-preview.png. */
export const MIXED_LOADOUT: Loadout = {
  helm: "epic",
  chestArmour: "rare",
  gloves: "legendary",
  boots: "uncommon",
  trinket: "epic",
  weapon: "rare",
  offHand: "uncommon",
};

// ---------- Raster ----------

export class Canvas {
  readonly data: Uint8Array;
  constructor(
    readonly width: number,
    readonly height: number,
    bg = "#000000",
  ) {
    this.data = new Uint8Array(width * height * 4);
    this.fill(0, 0, width, height, bg);
  }

  fill(x: number, y: number, w: number, h: number, color: string) {
    const [r, g, b] = hex(color);
    for (let yy = Math.max(0, y); yy < Math.min(this.height, y + h); yy++) {
      for (let xx = Math.max(0, x); xx < Math.min(this.width, x + w); xx++) {
        const i = (yy * this.width + xx) * 4;
        this.data[i] = r;
        this.data[i + 1] = g;
        this.data[i + 2] = b;
        this.data[i + 3] = 255;
      }
    }
  }

  /** Draws sprite rows with their top-left at (x, y) in sprite pixels, each `scale` canvas pixels wide. */
  sprite(rows: readonly string[], palette: Palette, x: number, y: number, scale: number) {
    rows.forEach((row, ry) => {
      for (let rx = 0; rx < row.length; rx++) {
        const color = palette[row[rx]];
        if (color) this.fill((x + rx) * scale, (y + ry) * scale, scale, scale, color);
      }
    });
  }

  png(): Buffer {
    return encodePng(this.width, this.height, this.data);
  }
}

export function hex(color: string): [number, number, number] {
  const m = /^#([0-9a-f]{6})$/i.exec(color);
  if (!m) throw new Error(`bad colour ${color}`);
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export const rgbDistance = (a: string, b: string) => {
  const [r1, g1, b1] = hex(a);
  const [r2, g2, b2] = hex(b);
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2);
};

/** Draws one pose of a look for a box whose top-left is at (bx, by), body → shield → sword. */
export function drawPose(c: Canvas, look: Look, pose: FramePose, loadout: Loadout, bx: number, by: number, scale: number) {
  const f = look.frames[pose];
  c.sprite(f.rows, wornPalette(look, loadout), bx + f.dx, by + f.dy, scale);
  const at = GEAR_AT[pose];
  if (loadout.offHand && at.shield) c.sprite(GEAR.shield, gearPalette(loadout.offHand), bx + at.shield[0], by + at.shield[1], scale);
  if (loadout.weapon && at.sword) {
    const rows = at.sword[2] === "up" ? GEAR.swordUp : GEAR.swordRight;
    c.sprite(rows, gearPalette(loadout.weapon), bx + at.sword[0], by + at.sword[1], scale);
  }
}

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf: Buffer) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

export function encodePng(width: number, height: number, rgba: Uint8Array): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    Buffer.from(rgba.buffer, rgba.byteOffset + y * width * 4, width * 4).copy(raw, y * (width * 4 + 1) + 1);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

export const writePng = (path: string, c: Canvas) => writeFileSync(path, c.png());
