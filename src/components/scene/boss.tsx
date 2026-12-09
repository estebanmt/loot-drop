import type { ReactNode } from "react";

import { BOSS_DESIGNS, DEFAULT_BOSS, bossSize, type BossDesignId } from "./bosses";
import { flat } from "./fighter";
import { FLOOR_Y, RoomBackgroundSprite, SCENE } from "./room-background";
import { PixelSvg, Sprite, type Palette } from "./sprite";

/**
 * The boss and its room (PLAN.md step 17): any design from `bosses.ts`, standing on a dais on the right, with the
 * looks the fight needs (a white flash when hit, flaring eyes when it wins) and its end (it crumbles pixel by
 * pixel, or is split along a slash).
 */

export const DAIS = { x: 76, y: FLOOR_Y - 4, width: 36, height: 4 };
/** The dais's centre: every boss stands on it. */
const DAIS_CENTRE = DAIS.x + DAIS.width / 2;

/** Where a boss of `design` stands, in scene pixels (its box's top-left and size): centred on the dais, inside the room. */
export function bossBox(design: BossDesignId = DEFAULT_BOSS) {
  const { width, height } = bossSize(design);
  return { x: Math.min(Math.round(DAIS_CENTRE - width / 2), SCENE.width - width - 1), y: DAIS.y - height + 1, width, height };
}

export type BossLook = "idle" | "hit" | "laugh";

const looks = (palette: Palette, look: BossLook): Palette =>
  look === "hit" ? flat(palette, "#ffffff") : look === "laugh" ? { ...palette, e: "#ffe08a", E: "#ffffff" } : palette;

export function Boss({
  design = DEFAULT_BOSS,
  x,
  y,
  look = "idle",
  crumble = 0,
  split = 0,
  shadow,
  facing = "left",
  splitId,
  bob = 0,
}: {
  design?: BossDesignId;
  /** Defaults to standing on the dais. */
  x?: number;
  y?: number;
  look?: BossLook;
  /** 0…1: falling apart. */
  crumble?: number;
  /** 0…1: cut along a slash, the top half sliding off (needs `splitId`). */
  split?: number;
  shadow?: string;
  facing?: "left" | "right";
  splitId?: string;
  bob?: number;
}) {
  const box = bossBox(design);
  const rows = BOSS_DESIGNS[design].rows;
  const rx = Math.round(x ?? box.x);
  const ry = Math.round((y ?? box.y) + bob);
  const palette = shadow ? flat(BOSS_DESIGNS[design].palette, shadow) : looks(BOSS_DESIGNS[design].palette, look);
  const flip = facing === "right" ? `translate(${rx * 2 + box.width} 0) scale(-1 1)` : undefined;

  let body: ReactNode;
  if (crumble > 0) {
    body = <Crumble rows={rows} palette={palette} x={rx} y={ry} p={crumble} />;
  } else if (split > 0 && splitId) {
    const top = `${splitId}-top`;
    const bottom = `${splitId}-bottom`;
    const w = box.width;
    const cutY = (cx: number) => ry + Math.round(box.height * 0.55) - (cx - rx) * 0.25;
    const slide = Math.round((1 - (1 - split) ** 2) * 14);
    return (
      <g transform={flip} opacity={1 - Math.max(0, split - 0.6) * 2.5}>
        <clipPath id={top}>
          <polygon points={`${rx - 4},${ry - 8} ${rx + w + 6},${ry - 8} ${rx + w + 6},${cutY(rx + w + 6)} ${rx - 4},${cutY(rx - 4)}`} />
        </clipPath>
        <clipPath id={bottom}>
          <polygon points={`${rx - 4},${cutY(rx - 4)} ${rx + w + 6},${cutY(rx + w + 6)} ${rx + w + 6},${ry + box.height + 8} ${rx - 4},${ry + box.height + 8}`} />
        </clipPath>
        <g clipPath={`url(#${bottom})`}>
          <Sprite rows={rows} palette={palette} x={rx} y={ry} />
        </g>
        <g clipPath={`url(#${top})`} transform={`translate(${-slide} ${Math.round(slide * 0.25)})`}>
          <Sprite rows={rows} palette={palette} x={rx} y={ry} />
        </g>
        {split < 0.35 && <line x1={rx - 4} y1={cutY(rx - 4)} x2={rx + w + 6} y2={cutY(rx + w + 6)} stroke="#ffffff" strokeWidth={1} opacity={1 - split / 0.35} />}
      </g>
    );
  } else {
    body = <Sprite rows={rows} palette={palette} x={rx} y={ry} />;
  }
  return <g transform={flip}>{body}</g>;
}

/** A small deterministic pseudo-random number in 0…1 for particle i. */
export const noise = (i: number, salt = 0) => {
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** A sprite falling apart pixel by pixel: each pixel drops and drifts on its own, then fades. */
export function Crumble({ rows, palette, x, y, p }: { rows: readonly string[]; palette: Palette; x: number; y: number; p: number }) {
  const rects: ReactNode[] = [];
  rows.forEach((row, ry) => {
    for (let rx = 0; rx < row.length; rx++) {
      const color = palette[row[rx]];
      if (!color) continue;
      // A unique index per pixel (sprites are narrower than 64): the React key and the seed of its fall.
      const i = ry * 64 + rx;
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
      {dark > 0 && <rect width={SCENE.width} height={SCENE.height} fill="#07050b" opacity={dark} />}
    </g>
  );
}

/** A boss on its own (the art kit, the lab's gallery). */
export function BossPortrait({ design = DEFAULT_BOSS, look = "idle", pixel = 4, label, className }: { design?: BossDesignId; look?: BossLook; pixel?: number; label: string; className?: string }) {
  const { width, height } = bossSize(design);
  return (
    <PixelSvg width={width} height={height} pixel={pixel} label={label} className={className}>
      <Boss design={design} x={0} y={0} look={look} />
    </PixelSvg>
  );
}
