"use client";

import { EXTRA_LOOK_IDS, type ExtraLookId, type Look } from "@/components/scene/looks";
import { useLook } from "@/components/scene/use-look";

import { devChoice } from "./forced-reveal";

/**
 * Dev option (`npm run dev` only, kept for the tab's session): play as one of the new adventurer looks
 * (docs/adventurers/, PLAN.md step 28) instead of the regular adventurer. Rooms, the boss fight, the result screen
 * and the home draw the chosen look; nothing else changes. The art loads on demand (`useLook`).
 */
const look = devChoice<ExtraLookId>("loot-drop:dev-look", EXTRA_LOOK_IDS);
export const setDevLook = look.set;
export const useDevLookId = look.useValue;

/** The look to draw: the dev choice once its art has loaded, otherwise (and always outside dev) the regular adventurer. */
export function useDevLook(): Look {
  return useLook(useDevLookId());
}
