import type { Slot } from "@/lib/items/names";

import type { TIER_COLORS } from "./colors";
import type { Palette } from "./sprite";

/**
 * The adventurer's pixel art (DECISIONS L1), shared by the plain adventurer in rooms (`adventurer.tsx`) and the one
 * wearing loot in the boss room (`fighter.tsx`). Copied exactly from `docs/adventurer-sprites.json`, which is the
 * source of truth: redraw there, then copy the strings here.
 *
 * Every pose is drawn relative to a 13 × 21 box (the idle frame), facing right. Frames have their own sizes: each
 * is drawn with its top-left at (boxX + dx, boxY + dy), and dy + rows.length = 21 so the feet stay on the floor.
 * Facing left mirrors around the box's centre, not the frame's.
 */

export const ADVENTURER_SIZE = { width: 13, height: 21 } as const;

export type FramePose = "idle" | "walk" | "reach" | "strike" | "crouch" | "victory" | "kneel" | "fallen";

/** A pose's pixels and where its top-left sits relative to the box's top-left. */
export interface Frame {
  readonly rows: readonly string[];
  readonly dx: number;
  readonly dy: number;
}

/** The slots that recolour the body; the weapon and off-hand are separate sprites (`GEAR`). */
export type WornSlot = Exclude<Slot, "weapon" | "offHand">;

/** A letter loot recolours: `default` is the palette letter whose colour it takes when the slot is empty, `tier` the tier colour it takes when filled. */
export interface SlotLetter {
  readonly default: string;
  readonly tier: keyof (typeof TIER_COLORS)[keyof typeof TIER_COLORS];
}

/** Top-left of the sword and shield relative to the box's top-left (not the frame's); null = not drawn in that pose. */
export interface GearAnchors {
  readonly sword: readonly [x: number, y: number, sprite: "up" | "right"] | null;
  readonly shield: readonly [x: number, y: number] | null;
}

// Palette: each material has light/base/dark letters; "o" is the outline.
export const ADVENTURER_PALETTE: Palette = {
  o: "#14101f",
  h: "#6b3f1d",
  i: "#96592a",
  j: "#482612",
  s: "#f1c27d",
  S: "#de9655",
  e: "#1b1b2f",
  c: "#b23a48",
  C: "#d64e62",
  d: "#7e1e2e",
  t: "#2f9e8f",
  T: "#22756a",
  b: "#7a4a1e",
  y: "#f6d04d",
  p: "#3d3a5c",
  P: "#25243c",
  k: "#4a2c17",
  K: "#30180c",
  q: "#6b3f1d",
};

export const SLOT_LETTERS = {
  helm: {
    H: { default: "h", tier: "base" },
    I: { default: "i", tier: "light" },
    J: { default: "j", tier: "dark" },
  },
  chestArmour: {
    t: { default: "t", tier: "base" },
    T: { default: "T", tier: "dark" },
  },
  gloves: {
    g: { default: "s", tier: "light" },
    G: { default: "S", tier: "base" },
  },
  boots: {
    k: { default: "k", tier: "base" },
    K: { default: "K", tier: "dark" },
    q: { default: "q", tier: "light" },
  },
  trinket: {
    a: { default: "C", tier: "gem" },
  },
} as const satisfies Record<WornSlot, Record<string, SlotLetter>>;

export const ADVENTURER_FRAMES = {
  idle: {
    dx: 0,
    dy: 0,
    rows: [
      ".....ooooo...",
      "...ooJHHIHo..",
      "..oJHHHHHIHHo",
      "..oHHIHHIHIo.",
      ".ojjhhjjhjhjo",
      ".ojjhjssjsjjo",
      "..osjsesseso.",
      "..ojSsssssso.",
      "...ooSsssso..",
      "..occCoooco..",
      "..oTccCaCdo..",
      ".oTttTdddcto.",
      ".ottTtttccto.",
      "oTtoTttttToto",
      "oggobbbbybogo",
      "oggoTtttPtogo",
      ".oooPPPppPoo.",
      "...oppPoPpo..",
      "..oPppooPpo..",
      "..oKkK.oKkK..",
      "..KkkK.oKkkK.",
    ],
  },
  walk: {
    dx: -1,
    dy: 0,
    rows: [
      "......ooooo.....",
      "....ooJHHIHo....",
      "...oJHHHHHIHHo..",
      "...oHHIHHIHIo...",
      "..ojjhhjjhjhjo..",
      "..ojjhjssjsjjo..",
      "...osjsesseso...",
      "...ojSsssssso...",
      "....ooSsssso....",
      "...occCoooco....",
      "..oTtccCaCdo....",
      ".oTttttdddcTo...",
      ".ottoTtttccoToo.",
      "ogtooTttttToTggo",
      "oggoobbbbybooGgo",
      ".oo.oTtttPoo.oo.",
      "....oooppppo....",
      "...oPPPoPpppo...",
      "..oPPPo..oPkko..",
      "..okko...okkqqo.",
      "..oKkqo..oKkkqo.",
    ],
  },
  reach: {
    dx: -1,
    dy: 2,
    rows: [
      "......ooooo.......",
      "....ooJHHIHo......",
      "...oJHHHHHIHHo....",
      "...oHHIHHIHIo.....",
      "..ojjhhjjhjhjo....",
      "..ojjhjssjsjjo....",
      "...osjsesseso.....",
      "...ojSsssssso.....",
      "....ooSsssso...oo.",
      "...ocaCooooogTTGgo",
      "...oTttttttgggoGGo",
      "...oTTtttttGggooo.",
      "..oTTToooooooo....",
      "..oTTtTTTooo......",
      "..obbbbybPppo.....",
      "..oTTttoPPPpo.....",
      ".oooPPooooPpo.....",
      "okkPppP..okko.....",
      "okooPPo..okqqo....",
    ],
  },
  strike: {
    dx: -3,
    dy: 0,
    rows: [
      "........ooooo........",
      "......ooJHHIHo.......",
      ".....oJHHHHHIHHo.....",
      ".....oHHIHHIHIo......",
      "....ojjhhjjhjhjo.....",
      "....ojjhjssjsjjo.....",
      ".....osjsesseso......",
      ".....ojSsssssso......",
      "......ooSssssooooooo.",
      "...ooTccCooocTTttgggo",
      "..oTTtTccCaCdTTTTGggo",
      "..ottootTdddTooooooo.",
      "..otoggottccTo.......",
      "..oTGggotttTo........",
      "...oooobbybbo........",
      "....oTTttttppo.......",
      "...oPPppPPPpppo......",
      "..oPppppooPPPpo......",
      "..oPPpoo...oPPo......",
      ".okkko.....okko......",
      "okqqo......okqqo.....",
    ],
  },
  crouch: {
    dx: -1,
    dy: 3,
    rows: [
      "......ooo.....",
      "....ooHHIo....",
      "...oJHHHHIHo..",
      "...oHIHHIHo...",
      "..ojjhjjhjho..",
      "..ojjjssjsjo..",
      "...oSsesseo...",
      "...ojssssso...",
      "..oTccssso....",
      ".ottTcaCdTooo.",
      "otTotTddcTTggo",
      "oTggottcooTGgo",
      ".oGGobybo.ooo.",
      "..ooTtttpo....",
      "..oPPooPppo...",
      ".oPpo..oPpo...",
      "oKko...oKko...",
      "okko...oKkko..",
    ],
  },
  victory: {
    dx: 0,
    dy: 0,
    rows: [
      ".....ooooo...oo.",
      "...ooJHHIHo.oggo",
      "..oJHHHHHIHHoGgo",
      "..oHHIHHIHIooTto",
      ".ojjhhjjhjhjoTto",
      ".ojjhjssjsjjoTto",
      "..osjsessesooTto",
      "..ojSssssssoTtto",
      "...ooSssssoTtto.",
      "..occCooocTtto..",
      "..oTccCaCdtTto..",
      ".oTttTdddctto...",
      ".ottTtttccto....",
      "oTtoTttttTo.....",
      "oggobbbbybo.....",
      "oggoTtttPto.....",
      ".oooPPPppPoo....",
      "...oppPoPpo.....",
      "..oPppooPpo.....",
      "..oKkK.oKkK.....",
      "..KkkK.oKkkK....",
    ],
  },
  kneel: {
    dx: 0,
    dy: 4,
    rows: [
      "......oooo...",
      ".....oJHHHo..",
      "....oJHIHHHo.",
      "...oJJHHHHIHo",
      "...ojjhjhiho.",
      "...ojsjsjhjho",
      "....oSseseojo",
      "...odcssssoo.",
      "..oTtcasso...",
      "..oTtTccdTo..",
      "..oTtoTcoTo..",
      "..oTtoTToTo..",
      "..oGgoyPpoGo.",
      ".ooGgoPPPpGo.",
      ".oKoopooPpo..",
      "okKPppooKko..",
      "okoooo.oKkko.",
    ],
  },
  fallen: {
    dx: -3,
    dy: 12,
    rows: [
      "..o...............",
      ".oHojoo.........oo",
      "oHIHsssoooooooooko",
      "oHHJsssSCctytPPPKo",
      "oHHJessSattbtpoook",
      "oHIHjsSCcTTbooppkk",
      "oJHJjSjcTtttggoPKK",
      ".oJJjjooTTTTGgoooo",
      "..oooo..oooooo....",
    ],
  },
} as const satisfies Record<FramePose, Frame>;

export const GEAR = {
  swordUp: [
    "...o...",
    "..olo..",
    ".olmdo.",
    ".olmdo.",
    ".olmdo.",
    "oolmdoo",
    "olmgmmo",
    ".ommmo.",
    "..oro..",
    "..oro..",
    "..omo..",
    "...o...",
  ],
  swordRight: [
    ".....oo.....",
    "....oloooo..",
    ".ooommllllo.",
    "omrrmgmmmmlo",
    ".ooommddddo.",
    "....omoooo..",
    ".....oo.....",
  ],
  shield: [
    "oooooooo",
    "ollmmddo",
    "olmmmmdo",
    "olmggmdo",
    "olmggmdo",
    "olmmmmdo",
    ".olmmdo.",
    "..omdo..",
    "...oo...",
  ],
} as const;

export const GEAR_AT: Record<FramePose, GearAnchors> = {
  idle: { sword: [10, 6, "up"], shield: [-4, 9] },
  walk: { sword: [10, 6, "up"], shield: [-4, 9] },
  reach: { sword: null, shield: null },
  strike: { sword: [13, 6, "right"], shield: [-5, 9] },
  crouch: { sword: [9, 10, "right"], shield: [-4, 11] },
  victory: { sword: [11, -10, "up"], shield: [-4, 9] },
  kneel: { sword: [10, 8, "up"], shield: [-4, 11] },
  fallen: { sword: [15, 14, "right"], shield: [-10, 12] },
};

/** The plain adventurer's colours: every slot letter at its empty-slot default. */
export const PLAIN_PALETTE: Palette = (() => {
  const p: Record<string, string> = { ...ADVENTURER_PALETTE };
  for (const letters of Object.values(SLOT_LETTERS)) {
    for (const [letter, { default: from }] of Object.entries(letters)) p[letter] = ADVENTURER_PALETTE[from];
  }
  return p;
})();

/** A frame's width (all its rows are as wide). */
export const frameWidth = (frame: Frame) => frame.rows[0]?.length ?? 0;

/** The area a set of frames covers, relative to the box's top-left: [x0, y0) to [x1, y1). */
export function frameBounds(frames: readonly Frame[]) {
  return {
    x0: Math.min(0, ...frames.map((f) => f.dx)),
    y0: Math.min(0, ...frames.map((f) => f.dy)),
    x1: Math.max(ADVENTURER_SIZE.width, ...frames.map((f) => f.dx + frameWidth(f))),
    y1: Math.max(ADVENTURER_SIZE.height, ...frames.map((f) => f.dy + f.rows.length)),
  };
}

/** How far right of the box's left edge any frame reaches (the strike: 18). */
export const FRAMES_RIGHT = frameBounds(Object.values(ADVENTURER_FRAMES)).x1;
