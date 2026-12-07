import { FLOOR_Y } from "./room-background";

/** Where things stand in a room, in scene pixels (PLAN.md step 13). */

export const SCENE_X = {
  /** Just outside the left edge. */
  entry: -14,
  /** Waiting beside the chest. */
  idle: 26,
  /** Kneeling at the chest. */
  chest: 35,
  /** In the doorway. */
  door: 96,
} as const;

export const CHEST = { x: 48, y: FLOOR_Y - 10, width: 16 };
export const DOOR = { x: 94, y: FLOOR_Y - 22 };
