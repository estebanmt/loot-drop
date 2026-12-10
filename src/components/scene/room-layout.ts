import { ADVENTURER_FRAMES, ADVENTURER_SIZE, frameBounds, FRAMES_RIGHT } from "./adventurer-frames";
import { DOOR_SIZE } from "./door";
import { FLOOR_Y, SCENE } from "./room-background";

/** Where things stand in a room, in scene pixels (PLAN.md step 13). Adventurer positions are its 13 × 21 box's left edge. */

export const CHEST = { x: 48, y: FLOOR_Y - 10, width: 16 };
/** 4 px from the room's right edge, as before it was widened. */
export const DOOR = { x: SCENE.width - DOOR_SIZE.width - 4, y: FLOOR_Y - DOOR_SIZE.height };

export const SCENE_X = {
  /** Just outside the left edge: even the widest frame (the strike, and the fighter's sword in the boss room) is 2 px off screen. */
  entry: -FRAMES_RIGHT - 2,
  /** Waiting beside the chest: his front (x 12 of the box) 13 px short of the chest, as before the redesign. */
  idle: 22,
  /** Kneeling at the chest: the reach frame's hands stop 1 px short of the chest's left edge. */
  chest: CHEST.x - 1 - frameBounds([ADVENTURER_FRAMES.reach]).x1,
  /** In the doorway, centred on the door (even the walk frame fits in its 16-wide opening). */
  door: DOOR.x + Math.floor((DOOR_SIZE.width - ADVENTURER_SIZE.width) / 2),
} as const;
