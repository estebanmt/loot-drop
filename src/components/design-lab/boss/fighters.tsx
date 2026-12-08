import type { ReactNode } from "react";

import { ADVENTURER_PALETTE, ADVENTURER_SIZE } from "@/components/scene/adventurer";
import { BOSS_PALETTE, BOSS_ROWS, BOSS_SIZE } from "@/components/scene/boss-placeholder";
import { ROOM_COLORS, TIER_COLORS } from "@/components/scene/colors";
import { FLOOR_Y, RoomBackgroundSprite, SCENE } from "@/components/scene/room-background";
import { Sprite, type Palette } from "@/components/scene/sprite";
import type { Tier } from "@/lib/rarity/tiers";

import { easeOut, noise, type Loadout } from "./fight";

/**
 * The boss room's cast (PLAN.md step 16): the adventurer wearing the loot found (each slot recolours or adds a
 * piece: helm, armour, gloves, boots, amulet, sword, shield), the fighting poses, the boss with its hit, laugh,
 * crumble and split, and the room. Drawn in code like the rest of the kit (L1); step 17 moves what's chosen into
 * `src/components/scene/`.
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

const FRAMES: Record<FighterPose, readonly string[]> = {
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

/** Where the sword's and shield's top-left corners go for each pose (null: not drawn). */
const GEAR_AT: Record<FighterPose, { sword: [number, number, "up" | "right"]; shield: [number, number] }> = {
  idle: { sword: [8, 1, "up"], shield: [-1, 6] },
  walk: { sword: [8, 1, "up"], shield: [-1, 6] },
  kneel: { sword: [8, 2, "up"], shield: [-1, 7] },
  strike: { sword: [10, 5, "right"], shield: [0, 6] },
  crouch: { sword: [11, 6, "right"], shield: [0, 7] },
  victory: { sword: [8, -4, "up"], shield: [-1, 6] },
  fallen: { sword: [15, 11, "right"], shield: [-5, 9] },
};

const tierPalette = (tier: Tier): Palette => {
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

const silhouette = (palette: Palette, color: string): Palette => Object.fromEntries(Object.keys(palette).map((k) => [k, color]));

export const SILHOUETTE = "#07050b";

/** The adventurer at (x, y) (its 12 × 14 box's top-left), wearing `loadout`. */
export function Fighter({
  pose,
  x,
  y = FLOOR_Y - ADVENTURER_SIZE.height,
  loadout,
  facing = "right",
  shadow,
  filter,
  opacity = 1,
}: {
  pose: FighterPose;
  x: number;
  y?: number;
  loadout: Loadout;
  facing?: "left" | "right";
  /** Drawn as one flat colour (the duel's silhouettes, the charge's afterimages). */
  shadow?: string;
  filter?: string;
  opacity?: number;
}) {
  const at = GEAR_AT[pose];
  const worn = wornPalette(loadout);
  const body = shadow ? silhouette(worn, shadow) : worn;
  const gear = (tier: Tier) => (shadow ? silhouette(tierPalette(tier), shadow) : tierPalette(tier));
  const rx = Math.round(x);
  const ry = Math.round(y);
  const flip = facing === "left" ? `translate(${rx * 2 + ADVENTURER_SIZE.width} 0) scale(-1 1)` : undefined;
  return (
    <g transform={flip} opacity={opacity} filter={filter}>
      {loadout.offHand && <Sprite rows={SHIELD} palette={gear(loadout.offHand)} x={rx + at.shield[0]} y={ry + at.shield[1]} />}
      <Sprite rows={FRAMES[pose]} palette={body} x={rx} y={ry} />
      {loadout.weapon && (
        <Sprite rows={at.sword[2] === "up" ? SWORD_UP : SWORD_RIGHT} palette={gear(loadout.weapon)} x={rx + at.sword[0]} y={ry + at.sword[1]} />
      )}
    </g>
  );
}

/** The sword's tip for a pose (where a beam or a glint starts), in scene pixels. */
export function swordTip(pose: FighterPose, x: number, y = FLOOR_Y - ADVENTURER_SIZE.height): [number, number] {
  const [sx, sy, dir] = GEAR_AT[pose].sword;
  return dir === "up" ? [Math.round(x) + sx + 1, Math.round(y) + sy] : [Math.round(x) + sx + 6, Math.round(y) + sy + 1];
}

/** The boss stands on a dais on the right. */
export const DAIS = { x: 76, y: FLOOR_Y - 4, width: 36, height: 4 };
export const BOSS_AT = { x: 82, y: DAIS.y - BOSS_SIZE.height + 1 };

export type BossLook = "idle" | "hit" | "laugh";

/** The boss: `look` flashes it white on a hit or flares its eyes when it wins; `crumble` and `split` (0…1) end it. */
export function Boss({
  x = BOSS_AT.x,
  y = BOSS_AT.y,
  look = "idle",
  crumble = 0,
  split = 0,
  shadow,
  facing = "left",
  splitId,
  bob = 0,
}: {
  x?: number;
  y?: number;
  look?: BossLook;
  crumble?: number;
  split?: number;
  shadow?: string;
  facing?: "left" | "right";
  /** Unique id prefix for the split's clip paths. */
  splitId?: string;
  bob?: number;
}) {
  const rx = Math.round(x);
  const ry = Math.round(y + bob);
  let palette: Palette = BOSS_PALETTE;
  if (look === "hit") palette = silhouette(BOSS_PALETTE, "#ffffff");
  if (look === "laugh") palette = { ...BOSS_PALETTE, e: "#ffe08a", E: "#ffffff", b: "#3a1f3d" };
  if (shadow) palette = silhouette(BOSS_PALETTE, shadow);
  const flip = facing === "right" ? `translate(${rx * 2 + BOSS_SIZE.width} 0) scale(-1 1)` : undefined;

  let body: ReactNode;
  if (crumble > 0) {
    body = <Crumble rows={BOSS_ROWS} palette={palette} x={rx} y={ry} p={crumble} />;
  } else if (split > 0 && splitId) {
    // Cut along the slash (a shallow diagonal); the top half slides down it and both halves fade.
    const top = `${splitId}-top`;
    const bottom = `${splitId}-bottom`;
    const cutY = (cx: number) => ry + 13 - (cx - rx) * 0.25;
    const slide = Math.round(easeOut(split) * 14);
    return (
      <g transform={flip} opacity={1 - Math.max(0, split - 0.6) * 2.5}>
        <clipPath id={top}>
          <polygon points={`${rx - 4},${ry - 8} ${rx + 30},${ry - 8} ${rx + 30},${cutY(rx + 30)} ${rx - 4},${cutY(rx - 4)}`} />
        </clipPath>
        <clipPath id={bottom}>
          <polygon points={`${rx - 4},${cutY(rx - 4)} ${rx + 30},${cutY(rx + 30)} ${rx + 30},${ry + 30} ${rx - 4},${ry + 30}`} />
        </clipPath>
        <g clipPath={`url(#${bottom})`}>
          <Sprite rows={BOSS_ROWS} palette={palette} x={rx} y={ry} />
        </g>
        <g clipPath={`url(#${top})`} transform={`translate(${-slide} ${Math.round(slide * 0.25)})`}>
          <Sprite rows={BOSS_ROWS} palette={palette} x={rx} y={ry} />
        </g>
        {split < 0.35 && <line x1={rx - 4} y1={cutY(rx - 4)} x2={rx + 30} y2={cutY(rx + 30)} stroke="#ffffff" strokeWidth={1} opacity={1 - split / 0.35} />}
      </g>
    );
  } else {
    body = <Sprite rows={BOSS_ROWS} palette={palette} x={rx} y={ry} />;
  }
  return <g transform={flip}>{body}</g>;
}

/** A sprite falling apart pixel by pixel: each pixel drops and drifts on its own, then fades. */
export function Crumble({ rows, palette, x, y, p }: { rows: readonly string[]; palette: Palette; x: number; y: number; p: number }) {
  const rects: ReactNode[] = [];
  rows.forEach((row, ry) => {
    for (let rx = 0; rx < row.length; rx++) {
      const color = palette[row[rx]];
      if (!color) continue;
      const i = ry * 31 + rx;
      const start = noise(i) * 0.45;
      const q = Math.max(0, (p - start) / (1 - start));
      if (q >= 1) continue;
      const dx = Math.round((noise(i, 1) - 0.5) * 10 * q);
      const dy = Math.round(q * q * (FLOOR_Y - (y + ry)) * (0.6 + noise(i, 2) * 0.4));
      rects.push(<rect key={i} x={x + rx + dx} y={Math.min(FLOOR_Y - 1, y + ry + dy)} width={1} height={1} fill={color} opacity={1 - q * 0.8} />);
    }
  });
  return <g>{rects}</g>;
}

/** The boss room: the dungeon in a red light, with the boss's dais. `dark` (0…1) sinks it into black. */
export function BossRoom({ ambientId, dark = 0 }: { ambientId: string; dark?: number }) {
  return (
    <g>
      <RoomBackgroundSprite ambient="#ff3b3b" ambientId={ambientId} />
      <rect x={DAIS.x} y={DAIS.y} width={DAIS.width} height={DAIS.height} fill="#2b2238" />
      <rect x={DAIS.x} y={DAIS.y} width={DAIS.width} height={1} fill="#4a3d5e" />
      {dark > 0 && <rect width={SCENE.width} height={SCENE.height} fill={SILHOUETTE} opacity={dark} />}
    </g>
  );
}
