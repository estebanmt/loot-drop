import { ROOM_COLORS as R } from "./colors";
import { PixelSvg, Sprite } from "./sprite";

/** The door to the next room (20 × 26, a 16 × 24 opening the adventurer fits in): closed, or open onto a lit doorway. */

export const DOOR_SIZE = { width: 20, height: 26 } as const;

const CLOSED = [
  "..ffffffffffffffff..",
  ".ffffffffffffffffff.",
  "ffwwwwwwwwwwwwwwwwff",
  "ffwWwwWwwWwwWwwWwwff",
  "ffwWwwWwwWwwWwwWwwff",
  "ffwWwwWwwWwwWwwWwwff",
  "ffwWwwWwwWwwWwwWwwff",
  "ffwWwwWwwWwwWwwWwwff",
  "ffwWwwWwwWwwWwwWwwff",
  "ffwWwwWwwWwwWwwWwwff",
  "ffwWwwWwwWwwWwwWwwff",
  "ffwWwwWwwWwwWwwWwwff",
  "ffwWwwWwwWwwWwwWgwff",
  "ffwWwwWwwWwwWwwWwwff",
  "ffwWwwWwwWwwWwwWwwff",
  "ffwWwwWwwWwwWwwWwwff",
  "ffwWwwWwwWwwWwwWwwff",
  "ffwWwwWwwWwwWwwWwwff",
  "ffwWwwWwwWwwWwwWwwff",
  "ffwWwwWwwWwwWwwWwwff",
  "ffwWwwWwwWwwWwwWwwff",
  "ffwWwwWwwWwwWwwWwwff",
  "ffwWwwWwwWwwWwwWwwff",
  "ffwWwwWwwWwwWwwWwwff",
  "ffwWwwWwwWwwWwwWwwff",
  "ffwwwwwwwwwwwwwwwwff",
];

const OPEN = CLOSED.map((row, i) => {
  if (i < 2) return row;
  const inner = i < 6 ? "LLLLLLLLLLLLLLL" : i < 14 ? "lLLLLLLLLLLLLLL" : "llLLLLLLLLLLLLL";
  return `ff${inner}wff`;
});

export const DOOR_ROWS = { closed: CLOSED, open: OPEN } as const;

const PALETTE = { f: R.doorFrame, w: R.wood, W: R.woodDark, g: R.gold, l: "#f6c453", L: "#fff1a8" };

export function DoorSprite({ open = false, x = 0, y = 0 }: { open?: boolean; x?: number; y?: number }) {
  return <Sprite rows={open ? OPEN : CLOSED} palette={PALETTE} x={x} y={y} />;
}

export function Door({ open = false, pixel = 4, label, className }: { open?: boolean; pixel?: number; label: string; className?: string }) {
  return (
    <PixelSvg width={DOOR_SIZE.width} height={DOOR_SIZE.height} pixel={pixel} label={label} className={className}>
      <DoorSprite open={open} />
    </PixelSvg>
  );
}
