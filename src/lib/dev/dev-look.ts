"use client";

import { LOOK_IDS, type LookId } from "@/lib/character/looks";

import { devChoice } from "./forced-reveal";

/**
 * Dev option (`npm run dev` only, kept for the tab's session): draw any character instead of the
 * player's own, in the home, the rooms, the boss fight and the result screen (`useCharacter`, `useRunCharacter`). It
 * only changes the drawing: runs still record the player's saved choice. Choosing on the home clears it.
 */
const look = devChoice<LookId>("loot-drop:dev-look", LOOK_IDS);
export const setDevLook = look.set;
export const useDevLookId = look.useValue;
