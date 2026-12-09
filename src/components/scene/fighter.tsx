import type { Tier } from "@/lib/rarity/tiers";

import { ADVENTURER_PALETTE, ADVENTURER_SIZE } from "./adventurer";
import type { Loadout } from "./boss-fight";
import { ROOM_COLORS, TIER_COLORS } from "./colors";
import { FLOOR_Y } from "./room-background";
import { Sprite, type Palette } from "./sprite";

/**
 * The adventurer wearing the loot found (PLAN.md steps 16–17, DECISIONS L4): the helm, armour, gloves, boots and
 * amulet recolour in their tier, the sword and shield are drawn in theirs; an empty slot leaves the plain tunic,
 * bare hands, no sword or shield. Plus the fighting poses. Same 12 × 14 box as `adventurer.tsx`, facing right.
 */

export type FighterPose = "idle" | "walk" | "strike" | "crouch" | "victory" | "kneel" | "fallen";

// H helmet-able hair · g glove-able hand · a amulet-able scarf knot (the other letters as in adventurer.tsx).
const HEAD = ["...HHHH.....", "..HHHHHHH...", "..hhsssss...", "..hssesse...", "..hsssss....", "...ccac....."];
const BODY_IDLE = ["..tttttts...", ".sTtttttg...", ".g.tbybt....", "...pppp....."];
const BODY_STRIKE = ["..ttttttsg..", "..Tttttt....", "...tbybt....", "...pppp....."];
const BODY_CROUCH = ["..ttttttsg..", "..Tttttt.sg.", "...tbybt....", "...pppp....."];
const LEGS_STAND = ["...p..p.....", "...p..p.....", "..kk..kk....", "..kk..kk...."];
const LEGS_STRIDE = ["..p....p....", ".p......p...", ".kk.....kk..", "kk.......kk."];
const LEGS_KNEEL = ["...pppp.....", "..pp..pp....", "..kk...kk...", ".kk.....kk.."];
const BLANK = "............";
const FALLEN = [".HH...........", "Hhsscttttttpkk", "hhssctTTbTTpkk", "......g......."];

function paint(rows: readonly string[], pixels: [number, number, string][]): string[] {
  const out = rows.map((r) => r.split(""));
  for (const [x, y, ch] of pixels) out[y][x] = ch;
  return out.map((r) => r.join(""));
}

export const FIGHTER_FRAMES: Record<FighterPose, readonly string[]> = {
  idle: [...HEAD, ...BODY_IDLE, ...LEGS_STAND],
  walk: [...HEAD, ...BODY_IDLE, ...LEGS_STRIDE],
  strike: [...HEAD, ...BODY_STRIKE, ...LEGS_STRIDE],
  crouch: [...HEAD, ...BODY_CROUCH, ...LEGS_KNEEL],
  victory: paint([...HEAD, ...BODY_IDLE, ...LEGS_STAND], [[9, 5, "s"], [9, 4, "s"], [9, 3, "g"], [8, 7, "."]]),
  kneel: [BLANK, ...HEAD, ...BODY_IDLE.slice(0, 3), ...LEGS_KNEEL],
  fallen: [...Array.from({ length: 10 }, () => BLANK), ...FALLEN],
};

const SWORD_UP = [".l.", ".l.", ".m.", ".m.", ".m.", "dgd", ".r."];
const SWORD_RIGHT = [".d.....", "rgmmmml", ".d....."];
const SHIELD = ["oooo", "omdo", "ogdo", "omdo", ".oo."];

/** Where the sword's and shield's top-left corners go for each pose. */
const GEAR_AT: Record<FighterPose, { sword: [number, number, "up" | "right"]; shield: [number, number] }> = {
  idle: { sword: [8, 1, "up"], shield: [-1, 6] },
  walk: { sword: [8, 1, "up"], shield: [-1, 6] },
  kneel: { sword: [8, 2, "up"], shield: [-1, 7] },
  strike: { sword: [10, 5, "right"], shield: [0, 6] },
  crouch: { sword: [11, 6, "right"], shield: [0, 7] },
  victory: { sword: [8, -4, "up"], shield: [-1, 6] },
  fallen: { sword: [15, 11, "right"], shield: [-5, 9] },
};

const gearPalette = (tier: Tier): Palette => {
  const c = TIER_COLORS[tier];
  return { l: c.light, m: c.base, d: c.dark, g: c.gem, r: "#6b3f1d", o: ROOM_COLORS.ink };
};

/** The adventurer's colours with the loot worn. */
export function wornPalette(loadout: Loadout): Palette {
  const p: Record<string, string> = { ...ADVENTURER_PALETTE, H: ADVENTURER_PALETTE.h, g: ADVENTURER_PALETTE.s, a: ADVENTURER_PALETTE.c };
  if (loadout.helm) p.H = TIER_COLORS[loadout.helm].base;
  if (loadout.chestArmour) Object.assign(p, { t: TIER_COLORS[loadout.chestArmour].base, T: TIER_COLORS[loadout.chestArmour].dark });
  if (loadout.gloves) p.g = TIER_COLORS[loadout.gloves].light;
  if (loadout.boots) p.k = TIER_COLORS[loadout.boots].base;
  if (loadout.trinket) p.a = TIER_COLORS[loadout.trinket].gem;
  return p;
}

/** Every letter of a palette in one colour (silhouettes, flashes, afterimages). */
export const flat = (palette: Palette, color: string): Palette => Object.fromEntries(Object.keys(palette).map((k) => [k, color]));

export const FIGHTER_Y = FLOOR_Y - ADVENTURER_SIZE.height;

/** The adventurer at (x, y) (its 12 × 14 box's top-left), wearing `loadout`. */
export function Fighter({
  pose,
  x,
  y = FIGHTER_Y,
  loadout,
  facing = "right",
  shadow,
  filter,
  opacity = 1,
  animated = false,
}: {
  pose: FighterPose;
  x: number;
  y?: number;
  loadout: Loadout;
  facing?: "left" | "right";
  /** Drawn as one flat colour (silhouettes, afterimages). */
  shadow?: string;
  filter?: string;
  opacity?: number;
  /** A walk alternates its two frames. */
  animated?: boolean;
}) {
  const at = GEAR_AT[pose];
  const worn = wornPalette(loadout);
  const body = shadow ? flat(worn, shadow) : worn;
  const gear = (tier: Tier) => (shadow ? flat(gearPalette(tier), shadow) : gearPalette(tier));
  const rx = Math.round(x);
  const ry = Math.round(y);
  const flip = facing === "left" ? `translate(${rx * 2 + ADVENTURER_SIZE.width} 0) scale(-1 1)` : undefined;
  const frames =
    pose === "walk" && animated ? (
      <>
        <Sprite rows={FIGHTER_FRAMES.idle} palette={body} x={rx} y={ry} className="scene-frame-a" />
        <Sprite rows={FIGHTER_FRAMES.walk} palette={body} x={rx} y={ry} className="scene-frame-b" />
      </>
    ) : (
      <Sprite rows={FIGHTER_FRAMES[pose]} palette={body} x={rx} y={ry} />
    );
  return (
    <g transform={flip} opacity={opacity} filter={filter}>
      {loadout.offHand && <Sprite rows={SHIELD} palette={gear(loadout.offHand)} x={rx + at.shield[0]} y={ry + at.shield[1]} />}
      {frames}
      {loadout.weapon && <Sprite rows={at.sword[2] === "up" ? SWORD_UP : SWORD_RIGHT} palette={gear(loadout.weapon)} x={rx + at.sword[0]} y={ry + at.sword[1]} />}
    </g>
  );
}

/** The sword's tip for a pose (where a beam or a glint starts), in scene pixels. */
export function swordTip(pose: FighterPose, x: number, y = FIGHTER_Y): [number, number] {
  const [sx, sy, dir] = GEAR_AT[pose].sword;
  return dir === "up" ? [Math.round(x) + sx + 1, Math.round(y) + sy] : [Math.round(x) + sx + 6, Math.round(y) + sy + 1];
}
