import type { Tier } from "@/lib/rarity/tiers";

import { FrameSprite, mirrorBox } from "./adventurer";
import { ADVENTURER_FRAMES, ADVENTURER_PALETTE, ADVENTURER_SIZE, GEAR, GEAR_AT, SLOT_LETTERS, type FramePose, type SlotLetter, type WornSlot } from "./adventurer-frames";
import type { Loadout } from "./boss-fight";
import { ROOM_COLORS, TIER_COLORS } from "./colors";
import { FLOOR_Y } from "./room-background";
import { Sprite, type Palette } from "./sprite";

/**
 * The adventurer wearing the loot found (PLAN.md steps 16–17, DECISIONS L4): the helm, armour, gloves, boots and
 * amulet recolour their letters in their tier (`SLOT_LETTERS`), the sword and shield are drawn in theirs; an empty
 * slot leaves the plain colours, bare hands, no sword or shield. Every pose of `adventurer-frames.ts`, on the same
 * 13 × 21 box as `adventurer.tsx`, facing right.
 */

export type FighterPose = FramePose;
/** The poses that hold the sword (the reach has no gear). */
export type ArmedPose = Exclude<FighterPose, "reach">;

/** The sword's and shield's colours in a tier. */
export const gearPalette = (tier: Tier): Palette => {
  const c = TIER_COLORS[tier];
  return { l: c.light, m: c.base, d: c.dark, g: c.gem, r: "#6b3f1d", o: ROOM_COLORS.ink };
};

/** The adventurer's colours with the loot worn: each slot letter takes its tier colour, or its default when the slot is empty. */
export function wornPalette(loadout: Loadout): Palette {
  const p: Record<string, string> = { ...ADVENTURER_PALETTE };
  for (const [slot, letters] of Object.entries(SLOT_LETTERS) as [WornSlot, Record<string, SlotLetter>][]) {
    const tier = loadout[slot];
    for (const [letter, { default: from, tier: shade }] of Object.entries(letters)) p[letter] = tier ? TIER_COLORS[tier][shade] : ADVENTURER_PALETTE[from];
  }
  return p;
}

/** Every letter of a palette in one colour (silhouettes, flashes, afterimages). */
export const flat = (palette: Palette, color: string): Palette => Object.fromEntries(Object.keys(palette).map((k) => [k, color]));

export const FIGHTER_Y = FLOOR_Y - ADVENTURER_SIZE.height;

/** The adventurer with its 13 × 21 box's top-left at (x, y), wearing `loadout`. Frames and gear may reach outside the box. */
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
  /** A walk alternates its two frames (idle and walk). */
  animated?: boolean;
}) {
  const at = GEAR_AT[pose];
  const worn = wornPalette(loadout);
  const body = shadow ? flat(worn, shadow) : worn;
  const gear = (tier: Tier) => (shadow ? flat(gearPalette(tier), shadow) : gearPalette(tier));
  const rx = Math.round(x);
  const ry = Math.round(y);
  const flip = facing === "left" ? mirrorBox(rx) : undefined;
  const frames =
    pose === "walk" && animated ? (
      <>
        <FrameSprite frame={ADVENTURER_FRAMES.idle} palette={body} x={rx} y={ry} className="scene-frame-a" />
        <FrameSprite frame={ADVENTURER_FRAMES.walk} palette={body} x={rx} y={ry} className="scene-frame-b" />
      </>
    ) : (
      <FrameSprite frame={ADVENTURER_FRAMES[pose]} palette={body} x={rx} y={ry} />
    );
  // Back to front: body, shield (held in front of him), sword.
  return (
    <g transform={flip} opacity={opacity} filter={filter}>
      {frames}
      {loadout.offHand && at.shield && <Sprite rows={GEAR.shield} palette={gear(loadout.offHand)} x={rx + at.shield[0]} y={ry + at.shield[1]} />}
      {loadout.weapon && at.sword && (
        <Sprite rows={at.sword[2] === "up" ? GEAR.swordUp : GEAR.swordRight} palette={gear(loadout.weapon)} x={rx + at.sword[0]} y={ry + at.sword[1]} />
      )}
    </g>
  );
}

/** The sword's tip for a pose (where a beam or a glint starts), in scene pixels, for a box at (x, y). */
export function swordTip(pose: ArmedPose, x: number, y = FIGHTER_Y): [number, number] {
  const [sx, sy, dir] = GEAR_AT[pose].sword!;
  const [bx, by] = [Math.round(x), Math.round(y)];
  return dir === "up" ? [bx + sx + 3, by + sy] : [bx + sx + 11, by + sy + 3];
}
