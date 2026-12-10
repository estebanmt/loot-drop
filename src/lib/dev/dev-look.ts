"use client";

import { useEffect, useState } from "react";

import type { LOOK_DATA } from "@/components/scene/look-data";
import { EXTRA_LOOK_IDS, REGULAR_LOOK, type ExtraLookId, type Look } from "@/components/scene/looks";

import { devChoice } from "./forced-reveal";

/**
 * Dev option (`npm run dev` only, kept for the tab's session): play as one of the new adventurer looks
 * (docs/adventurers/, PLAN.md step 28) instead of the regular adventurer. Rooms, the boss fight and the result
 * screen draw the chosen look; nothing else changes. The art loads on demand, so it never ships to players.
 */
const look = devChoice<ExtraLookId>("loot-drop:dev-look", EXTRA_LOOK_IDS);
export const setDevLook = look.set;
export const useDevLookId = look.useValue;

/** The look to draw: the dev choice once its art has loaded, otherwise (and always outside dev) the regular adventurer. */
export function useDevLook(): Look {
  const id = useDevLookId();
  const [data, setData] = useState<typeof LOOK_DATA | null>(null);
  useEffect(() => {
    if (id && !data) void import("@/components/scene/look-data").then((m) => setData(m.LOOK_DATA));
  }, [id, data]);
  return (id && data?.[id]) || REGULAR_LOOK;
}
